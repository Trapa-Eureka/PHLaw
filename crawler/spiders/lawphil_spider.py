"""
LawPhil Spider — Republic Acts (RA) 수집
대상: https://lawphil.net/statutes/repacts/
"""

import asyncio
import logging
import re
from datetime import datetime
from typing import Dict, List, Optional

from bs4 import BeautifulSoup

from utils.http import fetch
from utils.ingest import upsert_law, log_crawl

logger = logging.getLogger(__name__)

BASE_URL = "https://lawphil.net"
INDEX_URL = "https://lawphil.net/statutes/repacts/"


def parse_ra_index(html: str, years: Optional[List[int]] = None) -> List[Dict]:
    """
    RA 목록 페이지에서 링크 추출.
    years: [2024, 2025] 처럼 특정 연도만 필터링. None이면 전체.
    실제 href 형태: ra2024/ra_12036_2024.html
    """
    soup = BeautifulSoup(html, "lxml")
    links = []
    seen = set()
    for a in soup.find_all("a", href=True):
        href = a["href"]
        text = a.get_text(strip=True)
        if re.search(r"ra\d{4}/ra_\d+_\d{4}\.html", href, re.I):
            # 연도 필터
            if years:
                year_match = re.search(r"ra(\d{4})/", href, re.I)
                if not year_match or int(year_match.group(1)) not in years:
                    continue
            full_url = href if href.startswith("http") else f"{INDEX_URL}{href.lstrip('/')}"
            if full_url not in seen:
                seen.add(full_url)
                links.append({"url": full_url, "title": text})
    return links


def parse_ra_page(html: str, url: str) -> Optional[Dict]:
    """RA 개별 페이지 파싱"""
    soup = BeautifulSoup(html, "lxml")

    title_tag = soup.find("h1") or soup.find("h2") or soup.find("title")
    title = title_tag.get_text(strip=True) if title_tag else ""

    ra_match = re.search(r"Republic Act(?:\s+No\.?)?\s*([\d,]+)", title, re.I)
    ra_no = f"RA {ra_match.group(1)}" if ra_match else None

    body = soup.find("body")
    raw_text = body.get_text(separator="\n", strip=True) if body else ""

    date_match = re.search(
        r"(?:approved|enacted|signed)[^\d]*(\w+ \d{1,2},\s*\d{4})",
        raw_text[:500], re.I,
    )
    date_enacted = None
    if date_match:
        try:
            date_enacted = datetime.strptime(date_match.group(1), "%B %d, %Y").strftime("%Y-%m-%d")
        except ValueError:
            pass

    if not title or len(raw_text) < 100:
        return None

    return {
        "category": "republic_act",
        "title": title,
        "republic_act_no": ra_no,
        "source_url": url,
        "document_format": "html",
        "raw_text": raw_text[:50000],
        "date_enacted": date_enacted,
        "language": "en",
        "scraped_at": datetime.utcnow().isoformat(),
    }


async def crawl_ra_list(limit: Optional[int] = None, years: Optional[List[int]] = None) -> None:
    """RA 목록 → 개별 페이지 수집"""
    started_at = datetime.utcnow().isoformat()
    added = updated = failed = 0

    logger.info(f"Fetching RA index (years={years})...")
    try:
        html = await fetch(INDEX_URL)
    except Exception as e:
        logger.error(f"Failed to fetch index: {e}")
        await log_crawl("lawphil_ra", INDEX_URL, "failed", error_message=str(e),
                        started_at=started_at, finished_at=datetime.utcnow().isoformat())
        return

    links = parse_ra_index(html, years=years)
    logger.info(f"Found {len(links)} RA links")

    if limit:
        links = links[:limit]

    for i, link in enumerate(links, 1):
        url = link["url"]
        logger.info(f"[{i}/{len(links)}] {url}")
        try:
            page_html = await fetch(url)
            data = parse_ra_page(page_html, url)
            if data:
                record_id, status = await upsert_law(data)
                if status == "new":
                    added += 1
                elif status == "updated":
                    updated += 1
                elif status == "failed":
                    failed += 1
            else:
                logger.warning(f"Skipping (parse failed): {url}")
                failed += 1
        except Exception as e:
            logger.error(f"Error processing {url}: {e}")
            failed += 1
            continue

    finished_at = datetime.utcnow().isoformat()
    status = "success" if failed == 0 else ("failed" if added + updated == 0 else "success")
    await log_crawl(
        "lawphil_ra", INDEX_URL, status,
        records_added=added, records_updated=updated,
        error_message=f"{failed} failed" if failed > 0 else None,
        started_at=started_at, finished_at=finished_at,
    )
    logger.info(f"Done. New: {added}, Updated: {updated}, Failed: {failed}")


if __name__ == "__main__":
    import sys
    from dotenv import load_dotenv
    load_dotenv()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

    limit = int(sys.argv[1]) if len(sys.argv) > 1 else None
    # 기본: 2024, 2025년도만 수집
    asyncio.run(crawl_ra_list(limit=limit, years=[2024, 2025]))
