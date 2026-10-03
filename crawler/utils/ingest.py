"""Supabase ingest 유틸리티 — Voyage AI 임베딩 + 변경 감지 + 청킹 포함 (Python 3.9 호환)"""

import hashlib
import logging
import os
from typing import Any, Dict, List, Optional, Tuple

from dotenv import load_dotenv
from supabase import create_client, Client
from utils.embeddings import embed_single
from parsers.chunker import chunk_law_markdown

load_dotenv()

logger = logging.getLogger(__name__)

SUPABASE_URL = os.getenv("SUPABASE_URL", "")
SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")


# M14: 함수 호출마다 새 클라이언트 생성 → 연결 고갈 방지 — 모듈 수준 싱글톤
_supabase_client: Optional[Client] = None


def get_supabase() -> Client:
    global _supabase_client
    if _supabase_client is None:
        _supabase_client = create_client(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
    return _supabase_client


def _text_hash(text: Optional[str]) -> str:
    if not text:
        return ""
    # MD5 → SHA-256: 충돌 저항성 강화 (변경 감지 오탐 방지)
    return hashlib.sha256(text[:5000].encode()).hexdigest()


def _build_embed_text_for_law(data: Dict[str, Any]) -> str:
    parts = [data.get("title", ""), data.get("short_title", "") or ""]
    content = data.get("markdown_content") or data.get("raw_text") or ""
    parts.append(content[:2000])
    return " ".join(p for p in parts if p).strip()


def _build_embed_text_for_case(data: Dict[str, Any]) -> str:
    parts = [
        data.get("title", ""),
        data.get("ruling", "") or "",
        data.get("ratio", "") or "",
    ]
    return " ".join(p for p in parts if p)[:3000].strip()


def _check_existing(table: str, source_url: str) -> Optional[Dict[str, Any]]:
    """기존 레코드 조회 (변경 감지용)"""
    try:
        supabase = get_supabase()
        # admin_issuances has markdown_content but no raw_text column.
        columns = (
            "id, markdown_content"
            if table == "admin_issuances"
            else "id, title, raw_text, markdown_content"
        )
        result = supabase.table(table).select(columns).eq("source_url", source_url).limit(1).execute()
        return result.data[0] if result.data else None
    except Exception:
        return None


def _record_update(
    supabase: Client,
    record_type: str,
    record_id: str,
    title: str,
    ref_no: Optional[str],
    source_url: Optional[str],
    update_type: str,
    change_summary: Optional[str] = None,
) -> None:
    """law_updates 테이블에 신규/변경 기록"""
    try:
        supabase.table("law_updates").insert({
            "record_type": record_type,
            "record_id": record_id,
            "update_type": update_type,
            "title": title,
            "ref_no": ref_no,
            "source_url": source_url,
            "change_summary": change_summary,
        }).execute()
    except Exception as e:
        logger.warning(f"law_updates insert failed: {e}")


async def upsert_law(data: Dict[str, Any]) -> Tuple[Optional[str], str]:
    """
    laws 테이블에 upsert. 변경 감지 포함.
    Returns: (record_id, 'new' | 'updated' | 'unchanged' | 'failed')
    """
    try:
        source_url = data.get("source_url", "")
        existing = _check_existing("laws", source_url)

        # 임베딩 생성
        embed_text = _build_embed_text_for_law(data)
        if embed_text:
            embedding = embed_single(embed_text, input_type="document")
            if embedding:
                data = {**data, "embedding": embedding}

        supabase = get_supabase()
        result = (
            supabase.table("laws")
            .upsert(data, on_conflict="source_url")
            .execute()
        )
        record_id = result.data[0]["id"] if result.data else None
        if not record_id:
            return None, "failed"

        title  = data.get("title", "")
        ref_no = data.get("republic_act_no") or data.get("executive_order_no")

        # markdown_content 우선, 없으면 raw_text로 law_chunks 생성
        markdown = data.get("markdown_content") or data.get("raw_text") or ""
        is_new     = not existing
        old_hash   = _text_hash(existing.get("raw_text") or existing.get("markdown_content")) if existing else ""
        new_hash   = _text_hash(data.get("raw_text") or data.get("markdown_content"))
        content_changed = is_new or (old_hash != new_hash)

        if markdown and content_changed:
            await upsert_chunks(record_id, markdown)

        if is_new:
            _record_update(supabase, "law", record_id, title, ref_no, source_url, "new")
            logger.info(f"[NEW] {title}")
            return record_id, "new"
        elif content_changed:
            _record_update(supabase, "law", record_id, title, ref_no, source_url, "updated",
                           change_summary="Content updated")
            logger.info(f"[UPDATED] {title}")
            return record_id, "updated"
        else:
            logger.info(f"[UNCHANGED] {title}")
            return record_id, "unchanged"

    except Exception as e:
        logger.error(f"upsert_law failed for {data.get('source_url')}: {e}")
        return None, "failed"


async def upsert_chunks(law_id: str, markdown: str) -> int:
    """
    law_chunks 테이블에 청크 저장.
    기존 청크를 모두 삭제한 뒤 재삽입 (내용 변경 시 완전 갱신).
    Returns: 저장된 청크 수
    """
    chunks = chunk_law_markdown(markdown)
    if not chunks:
        logger.warning(f"upsert_chunks: no chunks generated for law_id={law_id}")
        return 0

    try:
        supabase = get_supabase()

        # M13: 삭제 전 구 row ID 수집 → Insert-then-delete 패턴
        # 기존: DELETE 후 INSERT 중 실패 → 청크 데이터 영구 손실
        # 개선: INSERT 성공 확인 후 구 청크 삭제 → 중간 실패 시 기존 데이터 보존
        old_resp = supabase.table("law_chunks").select("id").eq("law_id", law_id).execute()
        old_ids: List[str] = [r["id"] for r in (old_resp.data or [])]

        inserted = 0
        for chunk in chunks:
            content = chunk.get("content", "").strip()
            if not content:
                continue

            # 청크별 임베딩 생성
            embedding = embed_single(content[:3000], input_type="document")

            row: Dict[str, Any] = {
                "law_id":     law_id,
                "chunk_type": chunk.get("chunk_type", "section"),
                "article_no": chunk.get("article_no"),
                "section_no": chunk.get("section_no"),
                "title":      chunk.get("title"),
                "content":    content,
                "token_count": len(content.split()),
            }
            if embedding:
                row["embedding"] = embedding

            supabase.table("law_chunks").insert(row).execute()
            inserted += 1

        # 모든 신규 청크 삽입 성공 후에만 구 청크 삭제
        if old_ids:
            supabase.table("law_chunks").delete().in_("id", old_ids).execute()

        logger.info(f"law_chunks: {inserted} chunks saved for law_id={law_id}")
        return inserted

    except Exception as e:
        logger.error(f"upsert_chunks failed for law_id={law_id}: {e}")
        return 0


async def upsert_jurisprudence(data: Dict[str, Any]) -> Tuple[Optional[str], str]:
    """
    jurisprudence 테이블에 upsert. 변경 감지 포함.
    Returns: (record_id, 'new' | 'updated' | 'unchanged' | 'failed')
    """
    try:
        source_url = data.get("source_url", "")
        existing = _check_existing("jurisprudence", source_url)

        embed_text = _build_embed_text_for_case(data)
        if embed_text:
            embedding = embed_single(embed_text, input_type="document")
            if embedding:
                data = {**data, "embedding": embedding}

        supabase = get_supabase()
        result = (
            supabase.table("jurisprudence")
            .upsert(data, on_conflict="source_url")
            .execute()
        )
        record_id = result.data[0]["id"] if result.data else None
        if not record_id:
            return None, "failed"

        title = data.get("title", "")
        ref_no = data.get("gr_no")

        if not existing:
            _record_update(supabase, "jurisprudence", record_id, title, ref_no, source_url, "new")
            logger.info(f"[NEW] {title}")
            return record_id, "new"
        else:
            old_hash = _text_hash(existing.get("raw_text") or existing.get("markdown_content"))
            new_hash = _text_hash(data.get("markdown_content"))
            if old_hash != new_hash:
                _record_update(supabase, "jurisprudence", record_id, title, ref_no, source_url, "updated",
                               change_summary="Content updated")
                logger.info(f"[UPDATED] {title}")
                return record_id, "updated"
            else:
                logger.info(f"[UNCHANGED] {title}")
                return record_id, "unchanged"

    except Exception as e:
        logger.error(f"upsert_jurisprudence failed for {data.get('source_url')}: {e}")
        return None, "failed"


async def upsert_admin_issuance(data: Dict[str, Any]) -> Tuple[Optional[str], str]:
    """
    admin_issuances 테이블에 upsert. 변경 감지 포함.
    Returns: (record_id, 'new' | 'updated' | 'unchanged' | 'failed')
    """
    try:
        source_url = data.get("source_url", "")

        # 기존 레코드 조회
        try:
            supabase = get_supabase()
            res = supabase.table("admin_issuances").select("id, markdown_content").eq("source_url", source_url).limit(1).execute()
            existing = res.data[0] if res.data else None
        except Exception:
            existing = None

        # 임베딩 생성 (title + markdown_content 앞부분)
        embed_text = " ".join(filter(None, [
            data.get("title", ""),
            (data.get("markdown_content") or "")[:2000],
        ])).strip()
        if embed_text:
            embedding = embed_single(embed_text, input_type="document")
            if embedding:
                data = {**data, "embedding": embedding}

        result = (
            supabase.table("admin_issuances")
            .upsert(data, on_conflict="source_url")
            .execute()
        )
        record_id = result.data[0]["id"] if result.data else None
        if not record_id:
            return None, "failed"

        title      = data.get("title", "")
        ref_no     = data.get("issuance_no")
        is_new     = not existing
        old_hash   = _text_hash(existing.get("markdown_content")) if existing else ""
        new_hash   = _text_hash(data.get("markdown_content"))
        content_changed = is_new or (old_hash != new_hash)

        if is_new:
            _record_update(supabase, "admin_issuance", record_id, title, ref_no, source_url, "new")
            logger.info(f"[NEW] {title}")
            return record_id, "new"
        elif content_changed:
            _record_update(supabase, "admin_issuance", record_id, title, ref_no, source_url, "updated",
                           change_summary="Content updated")
            logger.info(f"[UPDATED] {title}")
            return record_id, "updated"
        else:
            logger.info(f"[UNCHANGED] {title}")
            return record_id, "unchanged"

    except Exception as e:
        logger.error(f"upsert_admin_issuance failed for {data.get('source_url')}: {e}")
        return None, "failed"


async def upsert_lgu_ordinance(data: Dict[str, Any]) -> Tuple[Optional[str], str]:
    """
    lgu_ordinances 테이블에 upsert. 변경 감지 포함.
    Returns: (record_id, 'new' | 'updated' | 'unchanged' | 'failed')
    """
    try:
        source_url = data.get("source_url", "")

        try:
            supabase = get_supabase()
            res = supabase.table("lgu_ordinances").select("id, markdown_content").eq("source_url", source_url).limit(1).execute()
            existing = res.data[0] if res.data else None
        except Exception:
            existing = None

        embed_text = " ".join(filter(None, [
            data.get("lgu_name", ""),
            data.get("title", ""),
            (data.get("markdown_content") or "")[:2000],
        ])).strip()
        if embed_text:
            embedding = embed_single(embed_text, input_type="document")
            if embedding:
                data = {**data, "embedding": embedding}

        result = (
            supabase.table("lgu_ordinances")
            .upsert(data, on_conflict="source_url")
            .execute()
        )
        record_id = result.data[0]["id"] if result.data else None
        if not record_id:
            return None, "failed"

        title  = data.get("title", "")
        ref_no = data.get("ordinance_no")
        is_new = not existing
        old_hash = _text_hash(existing.get("markdown_content")) if existing else ""
        new_hash = _text_hash(data.get("markdown_content"))
        content_changed = is_new or (old_hash != new_hash)

        if is_new:
            _record_update(supabase, "lgu_ordinance", record_id, title, ref_no, source_url, "new")
            logger.info(f"[NEW] {title}")
            return record_id, "new"
        elif content_changed:
            _record_update(supabase, "lgu_ordinance", record_id, title, ref_no, source_url, "updated",
                           change_summary="Content updated")
            logger.info(f"[UPDATED] {title}")
            return record_id, "updated"
        else:
            logger.info(f"[UNCHANGED] {title}")
            return record_id, "unchanged"

    except Exception as e:
        logger.error(f"upsert_lgu_ordinance failed for {data.get('source_url')}: {e}")
        return None, "failed"


async def log_crawl(
    source_name: str,
    source_url: Optional[str],
    status: str,
    records_added: int = 0,
    records_updated: int = 0,
    error_message: Optional[str] = None,
    started_at: Optional[str] = None,
    finished_at: Optional[str] = None,
) -> None:
    try:
        supabase = get_supabase()
        supabase.table("crawl_logs").insert({
            "source_name": source_name,
            "source_url": source_url,
            "status": status,
            "records_added": records_added,
            "records_updated": records_updated,
            "error_message": error_message,
            "started_at": started_at,
            "finished_at": finished_at,
        }).execute()
    except Exception as e:
        logger.warning(f"crawl log failed: {e}")
