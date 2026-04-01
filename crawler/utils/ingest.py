"""Supabase ingest 유틸리티 — Voyage AI 임베딩 + 변경 감지 포함 (Python 3.9 호환)"""

import hashlib
import logging
import os
from typing import Any, Dict, Optional, Tuple

from dotenv import load_dotenv
from supabase import create_client, Client
from utils.embeddings import embed_single

load_dotenv()

logger = logging.getLogger(__name__)

SUPABASE_URL = os.getenv("SUPABASE_URL", "")
SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")


def get_supabase() -> Client:
    return create_client(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)


def _text_hash(text: Optional[str]) -> str:
    if not text:
        return ""
    return hashlib.md5(text[:5000].encode()).hexdigest()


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
        result = supabase.table(table).select("id, title, raw_text, markdown_content").eq("source_url", source_url).limit(1).execute()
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

        title = data.get("title", "")
        ref_no = data.get("republic_act_no") or data.get("executive_order_no")

        if not existing:
            # 신규
            _record_update(supabase, "law", record_id, title, ref_no, source_url, "new")
            logger.info(f"[NEW] {title}")
            return record_id, "new"
        else:
            # 변경 여부 확인 (본문 해시 비교)
            old_hash = _text_hash(existing.get("raw_text") or existing.get("markdown_content"))
            new_hash = _text_hash(data.get("raw_text") or data.get("markdown_content"))
            if old_hash != new_hash:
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
