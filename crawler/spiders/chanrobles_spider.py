"""
Chan Robles Spider — LawPhil에 없는 구 법령 수집
대상: Civil Code (RA 386), Revised Penal Code (Act 3815), Immigration Act (CA 613)

Chan Robles는 403 차단을 하므로 Windows UA + Referer 헤더로 우회 시도.
실패 시 crawl_chanrobles()가 gracefully skip하고 로그만 남김.

NOTE: URL은 Chan Robles의 실제 페이지 존재 여부를 브라우저로 확인 후 사용할 것.
"""

import asyncio
import logging
import re
from datetime import datetime
from typing import Dict, List, Optional, Tuple

from bs4 import BeautifulSoup

from utils.http import CHANROBLES_HEADERS, fetch
from utils.ingest import upsert_law, log_crawl

logger = logging.getLogger(__name__)

BASE_URL = "https://www.chanrobles.com"

# ── 수집 대상 (LawPhil 404 법령 3개) ──────────────────────
CHANROBLES_TARGETS: List[Dict] = [
    {
        "url":      "https://www.chanrobles.com/civilcodeofthephilippines.htm",
        "label":    "RA 386 — Civil Code of the Philippines",
        "category": "republic_act",
        "ref_no":   "RA 386",
    },
    {
        "url":      "https://www.chanrobles.com/revisedpenalcodeofthephilippines.htm",
        "label":    "Act 3815 — Revised Penal Code",
        "category": "other",   # DB enum에 "act" 없음 → other 사용
        "ref_no":   "Act 3815",
    },
    {
        "url":      "https://www.chanrobles.com/philippineimmigrationact1940.htm",
        "label":    "CA 613 — Philippine Immigration Act of 1940",
        "category": "commonwealth_act",
        "ref_no":   "CA 613",
    },
]


def _parse_chanrobles_page(html: str, url: str, label: str, category: str, ref_no: str) -> Optional[Dict]:
    """Chan Robles 법령 페이지 파싱"""
    soup = BeautifulSoup(html, "lxml")

    # Chan Robles 페이지 h1은 사이트 브랜딩 혼재 → CHANROBLES_TARGETS의 label을 정식 제목으로 고정
    title = label

    body = soup.find("body")
    raw_text = body.get_text(separator="\n", strip=True) if body else ""

    if len(raw_text) < 200:
        logger.warning(f"Too short ({len(raw_text)} chars): {url}")
        return None

    # 날짜 추출
    date_match = re.search(
        r"(?:approved|enacted|signed|promulgated)[^\d]*(\w+ \d{1,2},\s*\d{4})",
        raw_text[:2000], re.I,
    )
    date_enacted = None
    if date_match:
        try:
            date_enacted = datetime.strptime(
                date_match.group(1).strip(), "%B %d, %Y"
            ).strftime("%Y-%m-%d")
        except ValueError:
            pass

    return {
        "category":        category,
        "title":           title,
        "republic_act_no": ref_no,
        "source_url":      url,
        "document_format": "html",
        "raw_text":        raw_text[:50000],
        "date_enacted":    date_enacted,
        "language":        "en",
        "scraped_at":      datetime.utcnow().isoformat(),
    }


async def crawl_chanrobles() -> None:
    """Chan Robles에서 LawPhil 404 법령 3개 수집"""
    started_at = datetime.utcnow().isoformat()
    added = updated = failed = 0
    total = len(CHANROBLES_TARGETS)

    logger.info(f"=== Chan Robles 수집 시작: {total}개 법령 ===")

    for i, target in enumerate(CHANROBLES_TARGETS, 1):
        url      = target["url"]
        label    = target["label"]
        category = target["category"]
        ref_no   = target["ref_no"]
        logger.info(f"[{i}/{total}] {label}")

        try:
            html = await fetch(url, extra_headers=CHANROBLES_HEADERS)
            data = _parse_chanrobles_page(html, url, label, category, ref_no)
            if not data:
                logger.warning(f"  Parse failed (빈 페이지): {url}")
                failed += 1
                continue

            _, status = await upsert_law(data)
            if status == "new":
                added += 1
                logger.info(f"  [NEW] {label}")
            elif status == "updated":
                updated += 1
                logger.info(f"  [UPDATED] {label}")
            elif status == "failed":
                failed += 1

        except Exception as e:
            # 403 등 Chan Robles 접근 거부 — gracefully skip
            logger.warning(f"  Chan Robles fetch failed [{url}]: {e}")
            logger.warning("  → 브라우저에서 URL 확인 후 재시도하거나 헤더를 보강하세요")
            failed += 1

    finished_at = datetime.utcnow().isoformat()
    status = "success" if added + updated > 0 else ("partial" if failed < total else "failed")
    await log_crawl(
        "chanrobles", BASE_URL, status,
        records_added=added, records_updated=updated,
        error_message=f"{failed}/{total} failed" if failed > 0 else None,
        started_at=started_at, finished_at=finished_at,
    )
    logger.info(f"Chan Robles 완료. 신규: {added}, 업데이트: {updated}, 실패: {failed}/{total}")


if __name__ == "__main__":
    from dotenv import load_dotenv
    load_dotenv()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    asyncio.run(crawl_chanrobles())
