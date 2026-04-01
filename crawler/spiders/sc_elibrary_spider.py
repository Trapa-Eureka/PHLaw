"""
SC E-Library Spider — 판례(Jurisprudence) 수집
대상: https://elibrary.judiciary.gov.ph/
"""

import asyncio
import logging
import re
from datetime import datetime
from typing import Dict, List, Optional

from bs4 import BeautifulSoup

from utils.http import fetch
from utils.ingest import upsert_jurisprudence, log_crawl

logger = logging.getLogger(__name__)

BASE_URL = "https://elibrary.judiciary.gov.ph"
JURIS_INDEX_URL = "https://elibrary.judiciary.gov.ph/thebookshelf/showdecisions"


def parse_case_list(html: str) -> List[Dict]:
    """판례 목록에서 링크 추출"""
    soup = BeautifulSoup(html, "lxml")
    cases = []
    for a in soup.find_all("a", href=True):
        href = a["href"]
        if "showdocs" in href or "decisions" in href.lower():
            full_url = href if href.startswith("http") else f"{BASE_URL}{href}"
            text = a.get_text(strip=True)
            cases.append({"url": full_url, "title": text})
    return cases


def parse_case_page(html: str, url: str) -> Optional[dict]:
    """판례 개별 페이지 파싱"""
    soup = BeautifulSoup(html, "lxml")

    # G.R. No. 추출
    full_text = soup.get_text(separator="\n")
    gr_match = re.search(r"G\.R\.?\s*No[s]?\.?\s*([\d\-,\s]+)", full_text[:1000], re.I)
    gr_no = f"G.R. No. {gr_match.group(1).strip()}" if gr_match else None

    if not gr_no:
        return None

    # 제목
    title_tag = soup.find("h1") or soup.find("h2")
    title = title_tag.get_text(strip=True) if title_tag else gr_no

    # 날짜
    date_match = re.search(
        r"(?:promulgated|decided|dated)[^\d]*(\w+ \d{1,2},\s*\d{4})",
        full_text[:2000],
        re.I,
    )
    date_promulgated = None
    if date_match:
        try:
            date_promulgated = datetime.strptime(
                date_match.group(1).strip(), "%B %d, %Y"
            ).strftime("%Y-%m-%d")
        except ValueError:
            pass

    # Ponente
    ponente_match = re.search(r"([A-Z][a-z]+(?:\s+[A-Z]\.?)?\s+[A-Z][a-z]+),\s*J\.", full_text[:3000])
    ponente = ponente_match.group(0) if ponente_match else None

    # 법원 구분
    division = "En Banc" if "en banc" in full_text[:3000].lower() else None

    # 인용 법령 추출
    cited = list(set(re.findall(r"(?:Republic Act|R\.A\.|RA)\s*(?:No\.?\s*)?(\d[\d,]*)", full_text, re.I)))

    # 본문
    body = soup.find("body")
    raw_text = body.get_text(separator="\n", strip=True) if body else ""

    return {
        "gr_no": gr_no,
        "title": title,
        "date_promulgated": date_promulgated,
        "ponente": ponente,
        "court_division": division,
        "cited_laws": cited[:20],  # 최대 20개
        "source_url": url,
        "markdown_content": raw_text[:80000],
        "scraped_at": datetime.utcnow().isoformat(),
    }


async def crawl_recent_cases(limit: Optional[int] = 50) -> None:
    """최신 판례 수집"""
    started_at = datetime.utcnow().isoformat()
    added = 0
    failed = 0

    logger.info("Fetching SC E-Library case index...")
    try:
        html = await fetch(JURIS_INDEX_URL)
    except Exception as e:
        logger.error(f"Failed to fetch index: {e}")
        await log_crawl("sc_elibrary", JURIS_INDEX_URL, "failed",
                        error_message=str(e), started_at=started_at,
                        finished_at=datetime.utcnow().isoformat())
        return

    cases = parse_case_list(html)
    logger.info(f"Found {len(cases)} case links")

    if limit:
        cases = cases[:limit]

    for i, case in enumerate(cases, 1):
        url = case["url"]
        logger.info(f"[{i}/{len(cases)}] {url}")

        try:
            page_html = await fetch(url)
            data = parse_case_page(page_html, url)

            if data:
                result_id = await upsert_jurisprudence(data)
                if result_id:
                    added += 1
                else:
                    failed += 1
            else:
                logger.warning(f"Skipping (parse failed): {url}")
                failed += 1

        except Exception as e:
            logger.error(f"Error processing {url}: {e}")
            failed += 1
            continue

    finished_at = datetime.utcnow().isoformat()
    status = "success" if added > 0 else "failed"
    await log_crawl(
        "sc_elibrary", JURIS_INDEX_URL, status,
        records_added=added,
        error_message=f"{failed} failed" if failed > 0 else None,
        started_at=started_at,
        finished_at=finished_at,
    )
    logger.info(f"Done. Added: {added}, Failed: {failed}")


if __name__ == "__main__":
    import sys
    from dotenv import load_dotenv
    load_dotenv()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

    limit = int(sys.argv[1]) if len(sys.argv) > 1 else 50
    asyncio.run(crawl_recent_cases(limit=limit))
