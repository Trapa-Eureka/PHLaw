"""
LawPhil Spider — Republic Acts (RA) 수집
대상: https://lawphil.net/statutes/repacts/
"""

import asyncio
import logging
import os
import re
import tempfile
from datetime import datetime
from typing import Dict, List, Optional, Tuple

from bs4 import BeautifulSoup

from parsers.docx_parser import auto_convert
from utils.http import fetch, download_file
from utils.ingest import upsert_law, log_crawl
from utils.years import recent_years

logger = logging.getLogger(__name__)

BASE_URL  = "https://lawphil.net"
INDEX_URL = "https://lawphil.net/statutes/repacts/"


# ─────────────────────────────────────────────
# 파싱
# ─────────────────────────────────────────────

def parse_ra_index(html: str, years: Optional[List[int]] = None) -> List[Dict]:
    """
    RA 목록 페이지에서 링크 추출.
    years: [2024, 2025] 처럼 특정 연도만 필터링. None이면 전체.
    실제 href 형태: ra2024/ra_12036_2024.html
    """
    soup = BeautifulSoup(html, "lxml")
    links = []
    seen: set = set()
    for a in soup.find_all("a", href=True):
        href = a["href"]
        text = a.get_text(strip=True)
        if re.search(r"ra\d{4}/ra_\d+_\d{4}\.html", href, re.I):
            if years:
                year_match = re.search(r"ra(\d{4})/", href, re.I)
                if not year_match or int(year_match.group(1)) not in years:
                    continue
            full_url = href if href.startswith("http") else f"{INDEX_URL}{href.lstrip('/')}"
            if full_url not in seen:
                seen.add(full_url)
                links.append({"url": full_url, "title": text})
    return links


def _ra_number(link: Dict) -> int:
    m = re.search(r"ra_(\d+)_", link["url"], re.I)
    return int(m.group(1)) if m else 0


def parse_ra_page(html: str, url: str) -> Optional[Tuple[Dict, Optional[str]]]:
    """
    RA 개별 페이지 파싱.
    Returns:
        (data_dict, doc_url) — doc_url은 DOCX/PDF 링크 (없으면 None)
    """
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

    # AMENDED BY / REPEALED BY 파싱
    # LawPhil 패턴: "AMENDED BY: Republic Act No. XXXX" 또는 인라인 텍스트
    amended_by: Optional[str] = None
    repealed_by: Optional[str] = None

    amended_match = re.search(
        r"amended\s+by[:\s]+([^\n\r]{5,120})",
        raw_text[:3000], re.I,
    )
    if amended_match:
        amended_by = amended_match.group(1).strip().rstrip(".")

    repealed_match = re.search(
        r"repealed\s+by[:\s]+([^\n\r]{5,120})",
        raw_text[:3000], re.I,
    )
    if repealed_match:
        repealed_by = repealed_match.group(1).strip().rstrip(".")

    # DOCX / PDF 다운로드 링크 탐지
    doc_url: Optional[str] = None
    base = url.rsplit("/", 1)[0]
    for a in soup.find_all("a", href=True):
        href = a["href"].strip()
        if re.search(r"\.(docx|pdf)$", href, re.I):
            doc_url = href if href.startswith("http") else f"{base}/{href.lstrip('/')}"
            break

    data: Dict = {
        "category":        "republic_act",
        "title":           title,
        "republic_act_no": ra_no,
        "source_url":      url,
        "document_format": "html",
        "raw_text":        raw_text[:50000],
        "date_enacted":    date_enacted,
        "language":        "en",
        "scraped_at":      datetime.utcnow().isoformat(),
    }
    # 못 찾은 값은 보내지 않는다 (저장된 값을 null로 덮지 않게). amended_by는 배열 컬럼.
    if amended_by:
        data["amended_by"] = [amended_by]
    if repealed_by:
        data["repealed_by"] = repealed_by
    return data, doc_url


async def _fetch_markdown(doc_url: str) -> Optional[str]:
    """DOCX/PDF 다운로드 → Markdown 변환. 실패 시 None 반환."""
    ext = ".docx" if doc_url.lower().endswith(".docx") else ".pdf"
    with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
        tmp_path = tmp.name

    try:
        ok = await download_file(doc_url, tmp_path)
        if not ok:
            return None
        return auto_convert(tmp_path)
    except Exception as e:
        logger.warning(f"_fetch_markdown failed ({doc_url}): {e}")
        return None
    finally:
        try:
            os.unlink(tmp_path)
        except OSError:
            pass


# ─────────────────────────────────────────────
# 크롤 진입점
# ─────────────────────────────────────────────

async def crawl_ra_list(limit: Optional[int] = None, years: Optional[List[int]] = None) -> None:
    """RA 목록 → 개별 페이지 수집 (DOCX/PDF 변환 포함)"""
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
        # 목록 순서와 상관없이 번호가 큰(최신) 것부터 남긴다.
        links = sorted(links, key=_ra_number, reverse=True)[:limit]

    for i, link in enumerate(links, 1):
        url = link["url"]
        logger.info(f"[{i}/{len(links)}] {url}")
        try:
            page_html = await fetch(url)
            parsed = parse_ra_page(page_html, url)
            if not parsed:
                logger.warning(f"Skipping (parse failed): {url}")
                failed += 1
                continue

            data, doc_url = parsed

            # DOCX/PDF가 있으면 변환하여 markdown_content에 저장
            if doc_url:
                logger.info(f"  Downloading doc: {doc_url}")
                markdown = await _fetch_markdown(doc_url)
                if markdown:
                    data["markdown_content"] = markdown
                    data["document_format"] = "docx" if doc_url.lower().endswith(".docx") else "pdf"
                    logger.info(f"  Converted to markdown ({len(markdown)} chars)")

            record_id, status = await upsert_law(data)
            if status == "new":
                added += 1
            elif status == "updated":
                updated += 1
            elif status == "failed":
                failed += 1

        except Exception as e:
            logger.error(f"Error processing {url}: {e}")
            failed += 1
            continue

    finished_at = datetime.utcnow().isoformat()
    status = "success" if added + updated > 0 else ("failed" if failed > 0 else "success")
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
    asyncio.run(crawl_ra_list(limit=limit, years=recent_years()))
