"""
Executive Orders Spider — 대통령령(EO) 수집
대상: https://lawphil.net/executive/execord/eo{year}/
"""

import asyncio
import logging
import re
from datetime import datetime
from typing import Dict, List, Optional

from bs4 import BeautifulSoup

from utils.http import fetch
from utils.ingest import upsert_law, log_crawl
from utils.failures import record_failure
from utils.years import recent_years

logger = logging.getLogger(__name__)

BASE_URL = "https://lawphil.net"


def get_index_urls(years: List[int]) -> List[str]:
    return [f"{BASE_URL}/executive/execord/eo{y}/eo{y}.html" for y in years]


def parse_eo_index(html: str, year: int) -> List[Dict]:
    """EO 목록에서 링크 추출. 패턴: eo{year}/eo_{no}_{year}.html"""
    soup = BeautifulSoup(html, "lxml")
    links = []
    seen = set()
    base = f"{BASE_URL}/executive/execord/eo{year}/"
    for a in soup.find_all("a", href=True):
        href = a["href"]
        text = a.get_text(strip=True)
        if re.search(r"eo_\d+_\d{4}\.html", href, re.I):
            full_url = href if href.startswith("http") else base + href.lstrip("/")
            if full_url not in seen:
                seen.add(full_url)
                links.append({"url": full_url, "title": text})
    return links


def _eo_number(link: Dict) -> int:
    m = re.search(r"eo_(\d+)", link["url"], re.I)
    return int(m.group(1)) if m else 0


def parse_eo_page(html: str, url: str) -> Optional[Dict]:
    """EO 개별 페이지 파싱"""
    soup = BeautifulSoup(html, "lxml")

    title_tag = soup.find("h1") or soup.find("h2") or soup.find("title")
    title = title_tag.get_text(strip=True) if title_tag else ""

    eo_match = re.search(r"Executive Order(?:\s+No\.?)?\s*([\d\-A]+)", title, re.I)
    eo_no = f"EO {eo_match.group(1)}" if eo_match else None

    body = soup.find("body")
    raw_text = body.get_text(separator="\n", strip=True) if body else ""

    date_match = re.search(
        r"(?:signed|dated|issued)[^\d]*(\w+ \d{1,2},\s*\d{4})",
        raw_text[:500], re.I,
    )
    date_signed = None
    if date_match:
        try:
            date_signed = datetime.strptime(date_match.group(1), "%B %d, %Y").strftime("%Y-%m-%d")
        except ValueError:
            pass

    if not title or len(raw_text) < 100:
        return None

    return {
        "category": "executive_order",
        "title": title,
        "executive_order_no": eo_no,
        "source_url": url,
        "document_format": "html",
        "raw_text": raw_text[:50000],
        "date_signed": date_signed,
        "language": "en",
        "scraped_at": datetime.utcnow().isoformat(),
    }


async def crawl_executive_orders(limit: Optional[int] = None, years: Optional[List[int]] = None) -> None:
    target_years = years or recent_years()
    started_at = datetime.utcnow().isoformat()
    added = updated = failed = 0

    for year in target_years:
        index_url = f"{BASE_URL}/executive/execord/eo{year}/eo{year}.html"
        logger.info(f"Fetching EO index for {year}: {index_url}")
        try:
            html = await fetch(index_url)
        except Exception as e:
            logger.error(f"Failed to fetch EO index {year}: {e}")
            record_failure("lawphil_eo", f"index {year}: {e}")
            continue

        links = parse_eo_index(html, year)
        logger.info(f"Found {len(links)} EO links for {year}")

        if limit:
            # 목록 순서와 상관없이 번호가 큰(최신) 것부터 남긴다.
            links = sorted(links, key=_eo_number, reverse=True)[:limit]

        for i, link in enumerate(links, 1):
            url = link["url"]
            logger.info(f"[{year}][{i}/{len(links)}] {url}")
            try:
                page_html = await fetch(url)
                data = parse_eo_page(page_html, url)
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
        "lawphil_eo", None, status,
        records_added=added, records_updated=updated,
        error_message=f"{failed} failed" if failed > 0 else None,
        started_at=started_at, finished_at=finished_at,
    )
    logger.info(f"Done EO. New: {added}, Updated: {updated}, Failed: {failed}")


if __name__ == "__main__":
    import sys
    from dotenv import load_dotenv
    load_dotenv()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

    limit = int(sys.argv[1]) if len(sys.argv) > 1 else None
    asyncio.run(crawl_executive_orders(limit=limit))
