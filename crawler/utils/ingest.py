"""Supabase ingest 유틸리티 — Voyage AI 임베딩 + 변경 감지 + 청킹 포함 (Python 3.9 호환)"""

import hashlib
import logging
import os
from typing import Any, Dict, List, Optional, Tuple

from dotenv import load_dotenv
from supabase import create_client, Client
from utils.embeddings import embed_single
from parsers.chunker import chunk_law_markdown
from utils.failures import record_failure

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


_EXISTING_COLUMNS = {
    "laws":            "id, title, raw_text, markdown_content, document_format",
    "jurisprudence":   "id, title, raw_text, markdown_content",
    # admin_issuances, lgu_ordinances에는 raw_text 컬럼이 없다.
    "admin_issuances": "id, title, markdown_content, document_format, embedding",
    "lgu_ordinances":  "id, markdown_content, document_format",
}


def _select_existing(table: str, source_url: str) -> Optional[Dict[str, Any]]:
    """기존 레코드 조회. 조회 실패는 예외로 올린다 (모르는 채로 덮어쓰지 않기 위해)."""
    result = (get_supabase().table(table).select(_EXISTING_COLUMNS[table])
              .eq("source_url", source_url).limit(1).execute())
    return result.data[0] if result.data else None


def _check_existing(table: str, source_url: str) -> Optional[Dict[str, Any]]:
    """기존 레코드 조회. 실패하면 None (다운로드를 건너뛸지 정할 때 쓴다)."""
    try:
        return _select_existing(table, source_url)
    except Exception:
        return None


def _keep_existing_content(
    data: Dict[str, Any], existing: Optional[Dict[str, Any]]
) -> Tuple[Dict[str, Any], Dict[str, Any]]:
    """
    PDF/DOCX 변환 실패가 저장된 본문을 덮어쓰지 않게 한다.
    upsert는 보낸 컬럼만 갱신하므로, 지킬 컬럼은 payload에서 뺀다.
    Returns: (저장할 payload, 저장 뒤의 내용 — 임베딩·청크·변경 감지용)
    """
    payload = {
        k: v for k, v in data.items()
        if not (k in ("markdown_content", "raw_text") and not v)
    }
    old = existing or {}
    # 파일에서 뽑은 본문이 있는데 이번에는 HTML뿐이면 변환(또는 링크 탐지) 실패로 본다.
    if (old.get("markdown_content") and payload.get("document_format") == "html"
            and old.get("document_format") in ("pdf", "docx", "scanned_pdf")):
        payload.pop("markdown_content", None)
        # 빼지 않고 기존 값을 보낸다: NOT NULL 검사는 ON CONFLICT 판정보다 먼저 일어난다.
        payload["document_format"] = old["document_format"]

    view = dict(payload)
    if old.get("markdown_content") and "markdown_content" not in view:
        view["markdown_content"] = old["markdown_content"]
    return payload, view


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
        existing = _select_existing("laws", source_url)
        data, view = _keep_existing_content(data, existing)

        # 임베딩 생성
        embed_text = _build_embed_text_for_law(view)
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
        markdown = view.get("markdown_content") or view.get("raw_text") or ""
        is_new     = not existing
        old_hash   = _text_hash(existing.get("raw_text") or existing.get("markdown_content")) if existing else ""
        new_hash   = _text_hash(view.get("raw_text") or view.get("markdown_content"))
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
        data, view = _keep_existing_content(data, existing)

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
            new_hash = _text_hash(view.get("raw_text") or view.get("markdown_content"))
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

        supabase = get_supabase()
        existing = _select_existing("admin_issuances", source_url)
        data, view = _keep_existing_content(data, existing)

        # 임베딩 생성 (title + markdown_content 앞부분)
        is_new     = not existing
        old_hash   = _text_hash(existing.get("markdown_content")) if existing else ""
        new_hash   = _text_hash(view.get("markdown_content"))
        content_changed = is_new or (old_hash != new_hash)

        # 제목과 본문이 그대로이고 임베딩도 이미 있으면 다시 만들지 않는다 (매일 API 비용 방지)
        embedding_current = bool(
            existing and not content_changed
            and existing.get("embedding")
            and data.get("title", "") == (existing.get("title") or "")
        )
        embed_text = " ".join(filter(None, [
            data.get("title", ""),
            (view.get("markdown_content") or "")[:2000],
        ])).strip()
        if embed_text and not embedding_current:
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

        supabase = get_supabase()
        existing = _select_existing("lgu_ordinances", source_url)
        data, view = _keep_existing_content(data, existing)

        embed_text = " ".join(filter(None, [
            data.get("lgu_name", ""),
            data.get("title", ""),
            (view.get("markdown_content") or "")[:2000],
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
        new_hash = _text_hash(view.get("markdown_content"))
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
    if status == "failed":
        record_failure(source_name, error_message or "failed")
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
