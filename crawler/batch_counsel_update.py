"""
batch_counsel_update.py
기존 SC 판례 ~30,000건에서 counsel_petitioner / counsel_respondent 추출 후 DB 업데이트.

사용법:
  python batch_counsel_update.py              # 전체 처리
  python batch_counsel_update.py --test       # 100건만 (동작 확인용)
  python batch_counsel_update.py --resume 5000  # offset 5000부터 재개

소요시간 예상: 30,000건 × ~0.05s ≈ 25분 (네트워크 없이 로컬 처리)
"""

import logging
import os
import sys
import time
from typing import Optional

import requests
from dotenv import load_dotenv

load_dotenv()

from utils.counsel import extract_counsel

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(message)s",
    handlers=[
        logging.StreamHandler(),
        logging.FileHandler("batch_counsel.log", encoding="utf-8"),
    ],
)
logger = logging.getLogger("batch_counsel")

SUPABASE_URL = os.getenv("SUPABASE_URL", "")
SERVICE_KEY  = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")

HEADERS = {
    "apikey":        SERVICE_KEY,
    "Authorization": f"Bearer {SERVICE_KEY}",
    "Content-Type":  "application/json",
    "Prefer":        "return=representation",
}

PAGE_SIZE = 500


def fetch_page(offset: int, limit: int = PAGE_SIZE) -> list:
    """counsel이 아직 없는 SC 판례 페이지 가져오기"""
    url = (
        f"{SUPABASE_URL}/rest/v1/jurisprudence"
        f"?select=id,title,markdown_content,facts,ruling,ratio"
        f"&court_type=eq.SC"
        f"&counsel_petitioner=is.null"          # 아직 미처리 행만
        f"&order=date_promulgated.desc.nullslast"
        f"&limit={limit}&offset={offset}"
    )
    for attempt in range(1, 4):
        try:
            r = requests.get(url, headers=HEADERS, timeout=60)
            r.raise_for_status()
            return r.json()
        except requests.exceptions.Timeout:
            logger.warning(f"fetch_page timeout (시도 {attempt}/3) — 재시도")
            time.sleep(attempt * 5)
    return []


def total_pending() -> int:
    """미처리 행 수 확인"""
    url = (
        f"{SUPABASE_URL}/rest/v1/jurisprudence"
        f"?select=id&court_type=eq.SC&counsel_petitioner=is.null"
    )
    r = requests.get(url, headers={**HEADERS, "Prefer": "count=exact", "Range-Unit": "items", "Range": "0-0"}, timeout=30)
    cr = r.headers.get("Content-Range", "")
    if "/" in cr:
        return int(cr.split("/")[1])
    return 0


def patch_counsel(record_id: str, petitioner: list, respondent: list, retries: int = 3) -> bool:
    """단일 레코드 counsel 필드 업데이트 (타임아웃 재시도 포함)"""
    url = f"{SUPABASE_URL}/rest/v1/jurisprudence?id=eq.{record_id}"
    payload = {
        "counsel_petitioner": petitioner if petitioner else None,
        "counsel_respondent": respondent if respondent else None,
    }
    for attempt in range(1, retries + 1):
        try:
            r = requests.patch(url, json=payload, headers=HEADERS, timeout=30)
            return r.status_code in (200, 204)
        except requests.exceptions.Timeout:
            wait = attempt * 5
            logger.warning(f"  TIMEOUT (시도 {attempt}/{retries}) — {wait}s 후 재시도")
            time.sleep(wait)
        except requests.exceptions.RequestException as e:
            logger.warning(f"  REQUEST ERROR (시도 {attempt}/{retries}): {e}")
            time.sleep(attempt * 3)
    logger.error(f"  PATCH 최종 실패: {record_id}")
    return False


def main():
    args = sys.argv[1:]
    test_mode = "--test" in args

    resume_offset = 0
    for arg in args:
        if arg.startswith("--resume"):
            parts = arg.split()
            if len(parts) == 2:
                resume_offset = int(parts[1])
            elif "=" in arg:
                resume_offset = int(arg.split("=")[1])

    logger.info("=== 배치 counsel 업데이트 시작 ===")
    pending = total_pending()
    logger.info(f"미처리 행: {pending:,}건")

    if test_mode:
        logger.info("TEST 모드: 최대 100건만 처리")

    total_ok = 0
    total_fail = 0
    total_skip = 0
    offset = resume_offset
    start_t = time.time()

    while True:
        rows = fetch_page(offset)
        if not rows:
            break

        for row in rows:
            rid   = row["id"]
            title = (row.get("title") or "")[:80]

            # 텍스트 합산 — counsel 탐색 최적화: 앞 8000자 우선
            text = "\n".join(filter(None, [
                row.get("markdown_content") or "",
                row.get("facts") or "",
                row.get("ruling") or "",
                row.get("ratio") or "",
            ]))

            if not text.strip():
                logger.debug(f"  SKIP (빈 텍스트): {title}")
                total_skip += 1
                # 빈 텍스트도 null이 아닌 빈 배열로 마크해서 재처리 방지
                patch_counsel(rid, [], [])
                continue

            petitioner, respondent = extract_counsel(text)

            ok = patch_counsel(rid, petitioner, respondent)
            if ok:
                total_ok += 1
                if petitioner or respondent:
                    logger.info(
                        f"  OK | {title} | "
                        f"pet={len(petitioner)} res={len(respondent)}"
                    )
            else:
                total_fail += 1
                logger.warning(f"  FAIL | {rid} | {title}")

        offset += PAGE_SIZE
        elapsed = time.time() - start_t
        rate    = total_ok / elapsed if elapsed > 0 else 0
        logger.info(
            f"[진행] offset={offset} | OK={total_ok} | "
            f"FAIL={total_fail} | SKIP={total_skip} | "
            f"속도={rate:.1f}건/s"
        )

        if test_mode and (total_ok + total_fail + total_skip) >= 100:
            logger.info("TEST 모드 100건 완료 — 중단")
            break

    elapsed = time.time() - start_t
    logger.info(
        f"=== 완료 === OK={total_ok} | FAIL={total_fail} | SKIP={total_skip} | "
        f"소요={elapsed:.0f}s"
    )


if __name__ == "__main__":
    main()
