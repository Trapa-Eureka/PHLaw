"""
배치 수정 스크립트

- fix_jurisprudence_titles : 기존 509건 제목/ruling 재파싱
- fix_law_chunks           : 기존 112건 law_chunks 생성 (raw_text 기반)
- fix_embeddings           : embedding 없는 레코드 배치 생성
"""

import asyncio
import logging
import re
import sys
import os
from typing import Optional
sys.path.insert(0, os.path.dirname(__file__))

from utils.ingest import get_supabase, upsert_chunks
from utils.embeddings import embed_single
from parsers.chunker import chunk_law_markdown

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(message)s",
)
logger = logging.getLogger(__name__)


# ─── 공통 ──────────────────────────────────────────────

def _clean_text(text: str) -> str:
    import unicodedata
    text = re.sub(r'[\u1D00-\u1DFF\u00AA\u00BA\u02B0-\u02FF]+', '', text)
    text = re.sub(r'^\s*\d{1,3}\s*$', '', text, flags=re.MULTILINE)
    text = re.sub(r'\n{3,}', '\n\n', text)
    return text.strip()


# ─── 1. jurisprudence 제목 + ruling 재파싱 ──────────────

def _extract_title_from_text(text: str, gr_no: str) -> str:
    """markdown_content에서 실제 당사자명 제목 추출"""
    lines = [l.strip() for l in text[:3000].split("\n") if l.strip()]
    for line in lines[:60]:
        if re.search(r'\bVS?\.\s+', line, re.I) and len(line) > 15:
            clean = re.sub(
                r',?\s*(PLAINTIFF|DEFENDANT|APPELLEE|APPELLANT|PETITIONER|RESPONDENT)[\w\-]*',
                '', line, flags=re.I
            )
            clean = re.sub(r'\s+', ' ', clean).strip().rstrip(',')
            if len(clean) > 10:
                return clean[:300]
    return gr_no


def _extract_ruling(text: str) -> Optional[str]:
    """WHEREFORE ... SO ORDERED. 단락 추출"""
    m = re.search(
        r'(WHEREFORE|ACCORDINGLY)[,\s].*?SO ORDERED\.',
        text, re.IGNORECASE | re.DOTALL
    )
    if m:
        return re.sub(r'\s+', ' ', m.group(0)).strip()[:3000]
    return None


async def fix_jurisprudence_titles(dry_run: bool = False) -> None:
    """기존 jurisprudence 레코드의 title/ruling을 재파싱하여 업데이트"""
    sb = get_supabase()

    # title이 GR번호 형태인 레코드만 처리 (실제 제목이 없는 것)
    r = sb.table("jurisprudence").select("id,gr_no,title,markdown_content,ruling").execute()
    records = r.data
    logger.info(f"총 {len(records)}건 jurisprudence 처리 시작")

    fixed = skipped = 0
    for rec in records:
        text = rec.get("markdown_content") or ""
        if not text:
            skipped += 1
            continue

        gr_no = rec.get("gr_no") or ""
        old_title = rec.get("title") or ""

        # 이미 실제 제목이 있으면 스킵 (GR번호와 다른 경우)
        is_default_title = (
            old_title.strip() == gr_no.strip() or
            re.fullmatch(r'G\.R\.?\s*No[s]?\.\s*[\d\-,\s]+', old_title.strip(), re.I) is not None
        )

        new_title = _extract_title_from_text(text, gr_no)
        new_ruling = _extract_ruling(text)

        updates: dict = {}
        if is_default_title and new_title != gr_no:
            updates["title"] = new_title
        if not rec.get("ruling") and new_ruling:
            updates["ruling"] = new_ruling

        if not updates:
            skipped += 1
            continue

        if not dry_run:
            sb.table("jurisprudence").update(updates).eq("id", rec["id"]).execute()

        logger.info(f"  {'[DRY]' if dry_run else '[FIX]'} {gr_no[:30]} → title={updates.get('title','')[:50]} ruling={'yes' if updates.get('ruling') else 'no'}")
        fixed += 1

    logger.info(f"완료: fixed={fixed}, skipped={skipped}")


# ─── 2. law_chunks 생성 (raw_text 기반) ──────────────────

async def fix_law_chunks(dry_run: bool = False) -> None:
    """law_chunks가 없는 laws에 대해 raw_text로 chunks 생성"""
    sb = get_supabase()

    # law_chunks가 있는 law_id 목록
    existing_chunks = sb.table("law_chunks").select("law_id").execute()
    chunked_ids = {r["law_id"] for r in existing_chunks.data}
    logger.info(f"이미 chunks 있는 law: {len(chunked_ids)}건")

    # 전체 laws
    laws = sb.table("laws").select("id,title,markdown_content,raw_text").execute()
    to_process = [l for l in laws.data if l["id"] not in chunked_ids]
    logger.info(f"chunks 생성 필요: {len(to_process)}건")

    created = failed = 0
    for law in to_process:
        content = law.get("markdown_content") or law.get("raw_text") or ""
        if not content.strip():
            logger.warning(f"  본문 없음: {law['title'][:60]}")
            failed += 1
            continue

        chunks = chunk_law_markdown(content)
        if not chunks:
            logger.warning(f"  청킹 결과 없음: {law['title'][:60]}")
            failed += 1
            continue

        logger.info(f"  {law['title'][:60]} → {len(chunks)}개 청크")
        if not dry_run:
            try:
                await upsert_chunks(law["id"], content)
                created += 1
            except Exception as e:
                logger.error(f"  upsert_chunks 실패: {e}")
                failed += 1
        else:
            created += 1

    logger.info(f"완료: created={created}, failed={failed}")


# ─── 3. embedding 배치 생성 ──────────────────────────────

async def fix_embeddings(table: str, dry_run: bool = False, delay: float = 1.5) -> None:
    """embedding 없는 레코드에 배치로 embedding 생성"""
    sb = get_supabase()

    # embedding이 없는 레코드 조회
    TEXT_FIELDS = {
        "laws":           ("title", "markdown_content", "raw_text"),
        "jurisprudence":  ("title", "ruling", "markdown_content"),
        "lgu_ordinances": ("title", "lgu_name", "markdown_content"),
        "admin_issuances":("title", "markdown_content"),
    }
    if table not in TEXT_FIELDS:
        logger.error(f"지원하지 않는 테이블: {table}")
        return

    fields = list(TEXT_FIELDS[table])
    select_cols = "id," + ",".join(fields)
    r = sb.table(table).select(select_cols).is_("embedding", "null").execute()
    records = r.data
    logger.info(f"[{table}] embedding 없는 레코드: {len(records)}건")

    success = failed = 0
    for i, rec in enumerate(records, 1):
        # 임베딩용 텍스트 조합
        parts = []
        for f in fields:
            val = rec.get(f) or ""
            if val:
                parts.append(val[:1000] if f.endswith("content") or f.endswith("text") else val)
        embed_text = " ".join(parts).strip()[:3000]

        if not embed_text:
            logger.warning(f"  [{i}] 텍스트 없음, 스킵")
            failed += 1
            continue

        if dry_run:
            logger.info(f"  [{i}/{len(records)}] [DRY] {rec['id'][:8]}... text_len={len(embed_text)}")
            success += 1
            continue

        try:
            embedding = embed_single(embed_text, input_type="document")
            if embedding:
                sb.table(table).update({"embedding": embedding}).eq("id", rec["id"]).execute()
                logger.info(f"  [{i}/{len(records)}] ✓ {rec['id'][:8]}...")
                success += 1
            else:
                logger.warning(f"  [{i}] embedding 반환값 없음")
                failed += 1
        except Exception as e:
            logger.error(f"  [{i}] 실패: {e}")
            failed += 1

        # Rate limit 방지 딜레이
        await asyncio.sleep(delay)

    logger.info(f"[{table}] 완료: success={success}, failed={failed}")


# ─── CLI ──────────────────────────────────────────────────

async def main():
    import argparse
    from dotenv import load_dotenv
    load_dotenv()

    parser = argparse.ArgumentParser(description="배치 수정 스크립트")
    parser.add_argument("--fix",     choices=["titles", "chunks", "embeddings", "all"], default="all")
    parser.add_argument("--table",   default="laws", help="embeddings 대상 테이블")
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--delay",   type=float, default=1.5, help="embedding 요청 간 딜레이(초)")
    args = parser.parse_args()

    dry = args.dry_run
    if dry:
        logger.info("=== DRY RUN 모드 (실제 DB 변경 없음) ===")

    if args.fix in ("titles", "all"):
        logger.info("=== [1/3] jurisprudence 제목 + ruling 재파싱 ===")
        await fix_jurisprudence_titles(dry_run=dry)

    if args.fix in ("chunks", "all"):
        logger.info("=== [2/3] law_chunks 생성 ===")
        await fix_law_chunks(dry_run=dry)

    if args.fix in ("embeddings", "all"):
        for tbl in (["laws", "jurisprudence", "lgu_ordinances"] if args.fix == "all" else [args.table]):
            logger.info(f"=== [3/3] embedding 배치: {tbl} ===")
            await fix_embeddings(tbl, dry_run=dry, delay=args.delay)

    logger.info("=== 모든 배치 작업 완료 ===")


if __name__ == "__main__":
    asyncio.run(main())
