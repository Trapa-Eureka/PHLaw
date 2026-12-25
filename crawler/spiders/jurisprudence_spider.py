"""
Jurisprudence Spider — 판례 수집 (LawPhil 2024/2025)
대상: https://lawphil.net/judjuris/juri{year}/{mon}{year}/{mon}{year}.html
"""

import asyncio
import logging
import re
import unicodedata
from datetime import datetime
from typing import Dict, List, Optional

from bs4 import BeautifulSoup

from utils.http import fetch
from utils.ingest import upsert_jurisprudence, log_crawl
from utils.failures import record_failure
from utils.years import recent_years


# 각주 잔해 문자 정제 (U+1D00–U+1DFF: Latin Extended Phonetic 범위)
_FOOTNOTE_CHAR_RE  = re.compile(r'[\u1D00-\u1DFF\u00AA\u00BA\u02B0-\u02FF]+')
_FOOTNOTE_LINE_RE  = re.compile(r'^\s*\d{1,3}\s*$', re.MULTILINE)
_EXCESS_BLANK_RE   = re.compile(r'\n{3,}')

def _clean_text(text: str) -> str:
    """HTML 추출 텍스트에서 각주 잔해 문자 제거"""
    text = _FOOTNOTE_CHAR_RE.sub('', text)
    text = _FOOTNOTE_LINE_RE.sub('', text)
    text = _EXCESS_BLANK_RE.sub('\n\n', text)
    return text.strip()

logger = logging.getLogger(__name__)

BASE_URL = "https://lawphil.net"
MONTHS = ["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"]


def get_month_index_urls(years: List[int]) -> List[Dict]:
    """월별 인덱스 URL 목록 생성"""
    urls = []
    now = datetime.utcnow()
    for year in years:
        for mon in MONTHS:
            # 미래 월은 건너뜀
            mon_num = MONTHS.index(mon) + 1
            if year > now.year or (year == now.year and mon_num > now.month):
                continue
            url = f"{BASE_URL}/judjuris/juri{year}/{mon}{year}/{mon}{year}.html"
            urls.append({"url": url, "year": year, "month": mon})
    return urls


def parse_month_index(html: str, base_url: str) -> List[str]:
    """월별 인덱스에서 개별 판례 링크 추출"""
    soup = BeautifulSoup(html, "lxml")
    links = []
    seen = set()
    # base: https://lawphil.net/judjuris/juri2024/jan2024/
    base_dir = base_url.rsplit("/", 1)[0] + "/"
    for a in soup.find_all("a", href=True):
        href = a["href"]
        # .html 파일로 끝나고 gr_ 또는 숫자 패턴
        if href.endswith(".html") and href != base_url.split("/")[-1]:
            full_url = href if href.startswith("http") else base_dir + href.lstrip("/")
            if full_url not in seen and full_url != base_url:
                seen.add(full_url)
                links.append(full_url)
    return links


def parse_case_page(html: str, url: str) -> Optional[Dict]:
    """판례 개별 페이지 파싱"""
    soup = BeautifulSoup(html, "lxml")
    full_text = soup.get_text(separator="\n")

    # G.R. No. 추출
    gr_match = re.search(r"G\.R\.?\s*No[s]?\.?\s*([\d\-,\s]+)", full_text[:2000], re.I)
    gr_no = f"G.R. No. {gr_match.group(1).strip()}" if gr_match else None

    if not gr_no:
        return None

    # 제목: "PARTY-A VS. PARTY-B" 패턴 우선 추출 (LawPhil에는 h1/h2 없음)
    lines = [l.strip() for l in full_text[:3000].split("\n") if l.strip()]
    title = gr_no  # 기본값
    for line in lines[:60]:
        if re.search(r'\bVS?\.\s+', line, re.I) and len(line) > 15:
            # 실제 당사자명 포함 라인
            clean = re.sub(r',?\s*(PLAINTIFF|DEFENDANT|APPELLEE|APPELLANT|PETITIONER|RESPONDENT)[\w\-]*', '', line, flags=re.I)
            clean = re.sub(r'\s+', ' ', clean).strip().rstrip(',')
            if len(clean) > 10:
                title = clean[:300]
                break

    # 날짜
    date_match = re.search(
        r"(?:promulgated|decided|dated)[^\d]*(\w+ \d{1,2},\s*\d{4})",
        full_text[:3000], re.I,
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
    ponente_match = re.search(r"([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*),\s*J\b", full_text[:3000])
    ponente = ponente_match.group(0) if ponente_match else None

    # 법원 구분
    division = "En Banc" if "en banc" in full_text[:3000].lower() else None

    # 인용 법령
    cited = list(set(re.findall(r"(?:Republic Act|R\.A\.|RA)\s*(?:No\.?\s*)?(\d[\d,]*)", full_text, re.I)))

    body = soup.find("body")
    raw_text = body.get_text(separator="\n", strip=True) if body else ""

    # Ruling: WHEREFORE / ACCORDINGLY 이후 단락 추출
    ruling: Optional[str] = None
    ruling_match = re.search(
        r'(WHEREFORE|ACCORDINGLY)[,\s].*?SO ORDERED\.',
        raw_text, re.IGNORECASE | re.DOTALL
    )
    if ruling_match:
        ruling = re.sub(r'\s+', ' ', ruling_match.group(0)).strip()[:3000]

    return {
        "gr_no": gr_no,
        "title": title,
        "date_promulgated": date_promulgated,
        "ponente": ponente,
        "court_division": division,
        "ruling": ruling,
        "cited_laws": cited[:20],
        "source_url": url,
        "markdown_content": _clean_text(raw_text)[:80000],
        "scraped_at": datetime.utcnow().isoformat(),
    }


async def crawl_jurisprudence(limit_per_month: Optional[int] = None, years: Optional[List[int]] = None) -> None:
    target_years = years or recent_years()
    started_at = datetime.utcnow().isoformat()
    added = updated = failed = 0

    month_urls = get_month_index_urls(target_years)
    logger.info(f"Processing {len(month_urls)} month indexes")

    for month_info in month_urls:
        index_url = month_info["url"]
        logger.info(f"Fetching index: {index_url}")
        try:
            html = await fetch(index_url)
        except Exception as e:
            logger.warning(f"Failed to fetch {index_url}: {e}")
            record_failure("lawphil_jurisprudence", f"index {index_url}: {e}")
            continue

        case_urls = parse_month_index(html, index_url)
        logger.info(f"  Found {len(case_urls)} cases")

        if limit_per_month:
            case_urls = case_urls[:limit_per_month]

        for i, url in enumerate(case_urls, 1):
            logger.info(f"  [{i}/{len(case_urls)}] {url}")
            try:
                page_html = await fetch(url)
                data = parse_case_page(page_html, url)
                if data:
                    record_id, status = await upsert_jurisprudence(data)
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
        "lawphil_jurisprudence", None, status,
        records_added=added, records_updated=updated,
        error_message=f"{failed} failed" if failed > 0 else None,
        started_at=started_at, finished_at=finished_at,
    )
    logger.info(f"Done Jurisprudence. New: {added}, Updated: {updated}, Failed: {failed}")


if __name__ == "__main__":
    import sys
    from dotenv import load_dotenv
    load_dotenv()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

    limit = int(sys.argv[1]) if len(sys.argv) > 1 else None
    asyncio.run(crawl_jurisprudence(limit_per_month=limit))
