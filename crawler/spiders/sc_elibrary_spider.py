"""
SC E-Library Spider — 판례(Jurisprudence) 수집 (공식 대법원 소스)
대상: https://elibrary.judiciary.gov.ph/thebookshelf/docmonth/{Mon}/{Year}/1
커버리지: 1996년 ~ 현재
"""

import asyncio
import logging
import re
from datetime import datetime
from typing import Dict, List, Optional

from bs4 import BeautifulSoup

from utils.http import fetch
from utils.ingest import upsert_jurisprudence, log_crawl
from utils.failures import record_failure

logger = logging.getLogger(__name__)

BASE_URL  = "https://elibrary.judiciary.gov.ph"
MONTHS_ABBR = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]

# 각주 잔해 문자 정제
_FOOTNOTE_CHAR_RE = re.compile(r'[\u1D00-\u1DFF\u00AA\u00BA\u02B0-\u02FF]+')
_FOOTNOTE_LINE_RE = re.compile(r'^\s*\d{1,3}\s*$', re.MULTILINE)
_EXCESS_BLANK_RE  = re.compile(r'\n{3,}')


def _clean_text(text: str) -> str:
    text = _FOOTNOTE_CHAR_RE.sub('', text)
    text = _FOOTNOTE_LINE_RE.sub('', text)
    text = _EXCESS_BLANK_RE.sub('\n\n', text)
    return text.strip()


def get_month_urls(years: List[int]) -> List[Dict]:
    """연도 목록으로 월별 인덱스 URL 생성"""
    urls = []
    now = datetime.utcnow()
    for year in sorted(years):
        for i, mon in enumerate(MONTHS_ABBR, 1):
            if year > now.year or (year == now.year and i > now.month):
                continue
            url = f"{BASE_URL}/thebookshelf/docmonth/{mon}/{year}/1"
            urls.append({"url": url, "year": year, "month": mon})
    return urls


def parse_month_index(html: str) -> List[str]:
    """월별 인덱스 페이지에서 showdocs 링크 추출"""
    soup = BeautifulSoup(html, "lxml")
    links = []
    seen: set = set()
    for a in soup.find_all("a", href=True):
        href = a["href"]
        if "showdocs" in href:
            full = href if href.startswith("http") else f"{BASE_URL}{href}"
            if full not in seen:
                seen.add(full)
                links.append(full)
    return links


def parse_case_page(html: str, url: str) -> Optional[Dict]:
    """판례 개별 페이지 파싱"""
    soup = BeautifulSoup(html, "lxml")
    full_text = soup.get_text(separator="\n")

    # G.R. No. / A.M. No. / A.C. No. 추출
    gr_match = re.search(
        r"(G\.R\.?\s*No[s]?\.?\s*[\d\-,\s]+|A\.M\.?\s*No\.?\s*[\w\-]+|A\.C\.?\s*No\.?\s*[\w\-]+|"
        r"Bar Matter No\.?\s*[\d]+)",
        full_text[:2000], re.I,
    )
    gr_no = gr_match.group(0).strip() if gr_match else None
    if not gr_no:
        return None

    # 제목: VS 패턴 우선
    lines = [l.strip() for l in full_text[:4000].split("\n") if l.strip()]
    title = gr_no
    for line in lines[:80]:
        if re.search(r'\bVS?\.\s+', line, re.I) and 15 < len(line) < 400:
            clean = re.sub(
                r',?\s*(PLAINTIFF|DEFENDANT|APPELLEE|APPELLANT|PETITIONER|RESPONDENT)[\w\-]*',
                '', line, flags=re.I,
            )
            clean = re.sub(r'\s+', ' ', clean).strip().rstrip(',')
            if len(clean) > 10:
                title = clean[:300]
                break

    # 날짜
    date_match = re.search(
        r"(?:promulgated|decided|dated|resolved)[^\d]*(\w+ \d{1,2},\s*\d{4})",
        full_text[:4000], re.I,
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
    ponente_match = re.search(r"([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*),\s*J\b", full_text[:4000])
    ponente = ponente_match.group(0) if ponente_match else None

    # 법원 구분
    division = "En Banc" if "en banc" in full_text[:4000].lower() else None

    # 인용 법령
    cited = list(set(re.findall(
        r"(?:Republic Act|R\.A\.|RA)\s*(?:No\.?\s*)?(\d[\d,]*)",
        full_text, re.I,
    )))

    body = soup.find("body")
    raw_text = body.get_text(separator="\n", strip=True) if body else ""

    # Ruling
    ruling: Optional[str] = None
    ruling_match = re.search(
        r'(WHEREFORE|ACCORDINGLY)[,\s].*?SO ORDERED\.',
        raw_text, re.IGNORECASE | re.DOTALL,
    )
    if ruling_match:
        ruling = re.sub(r'\s+', ' ', ruling_match.group(0)).strip()[:3000]

    return {
        "gr_no":             gr_no,
        "title":             title,
        "date_promulgated":  date_promulgated,
        "ponente":           ponente,
        "court_division":    division,
        "ruling":            ruling,
        "cited_laws":        cited[:20],
        "source_url":        url,
        "markdown_content":  _clean_text(raw_text)[:80000],
        "scraped_at":        datetime.utcnow().isoformat(),
    }


def _fmt_duration(seconds: float) -> str:
    """초를 'Xh Ym' 또는 'Ym Zs' 형식으로 변환"""
    seconds = int(seconds)
    h, rem = divmod(seconds, 3600)
    m, s   = divmod(rem, 60)
    if h > 0:
        return f"{h}h {m}m"
    if m > 0:
        return f"{m}m {s}s"
    return f"{s}s"


async def crawl_sc_elibrary(
    years: Optional[List[int]] = None,
    limit_per_month: Optional[int] = None,
) -> None:
    """
    SC E-Library 판례 수집.

    Args:
        years: 수집 연도 목록. None이면 1996~현재 전체.
        limit_per_month: 월별 최대 수집 건수. None이면 전체.
    """
    if years is None:
        now = datetime.utcnow()
        years = list(range(1996, now.year + 1))

    started_at  = datetime.utcnow().isoformat()
    start_dt    = datetime.utcnow()
    added = updated = failed = 0
    cases_done  = 0
    months_done = 0

    month_urls  = get_month_urls(years)
    total_months = len(month_urls)
    logger.info(f"SC E-Library: {total_months}개 월 인덱스 처리 (years={years[0]}~{years[-1]})")

    for month_idx, month_info in enumerate(month_urls, 1):
        index_url = month_info["url"]
        logger.info(f"[월 {month_idx}/{total_months}] Fetching: {index_url}")
        try:
            html = await fetch(index_url)
        except Exception as e:
            logger.warning(f"Index fetch failed [{index_url}]: {e}")
            record_failure("sc_elibrary", f"index {index_url}: {e}")
            months_done += 1
            continue

        case_urls = parse_month_index(html)
        logger.info(f"  {len(case_urls)}건 발견")

        if limit_per_month:
            case_urls = case_urls[:limit_per_month]

        for i, url in enumerate(case_urls, 1):
            logger.info(f"  [{i}/{len(case_urls)}] {url}")
            try:
                page_html = await fetch(url)
                data = parse_case_page(page_html, url)
                if data:
                    _, status = await upsert_jurisprudence(data)
                    if status == "new":
                        added += 1
                    elif status == "updated":
                        updated += 1
                    elif status == "failed":
                        failed += 1
                else:
                    logger.warning(f"Parse failed: {url}")
                    failed += 1
            except Exception as e:
                logger.error(f"Error [{url}]: {e}")
                failed += 1
            cases_done += 1

        months_done += 1

        # ── 월 완료 시 ETA 출력 ──────────────────────────────────────
        elapsed   = (datetime.utcnow() - start_dt).total_seconds()
        avg_sec   = elapsed / cases_done if cases_done > 0 else 5.0
        avg_cases = cases_done / months_done
        remaining = avg_sec * avg_cases * (total_months - months_done)
        pct       = months_done / total_months * 100
        logger.info(
            f"  ✔ 월 {months_done}/{total_months} 완료 ({pct:.1f}%) | "
            f"처리: {cases_done}건 | 건당: {avg_sec:.1f}s | "
            f"경과: {_fmt_duration(elapsed)} | ETA: {_fmt_duration(remaining)}"
        )

    finished_at = datetime.utcnow().isoformat()
    status = "success" if added + updated > 0 else ("failed" if failed > 0 else "success")
    await log_crawl(
        "sc_elibrary", BASE_URL, status,
        records_added=added, records_updated=updated,
        error_message=f"{failed} failed" if failed > 0 else None,
        started_at=started_at, finished_at=finished_at,
    )
    logger.info(f"SC E-Library 완료. 신규: {added}, 업데이트: {updated}, 실패: {failed}")


if __name__ == "__main__":
    import sys
    from dotenv import load_dotenv
    load_dotenv()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

    # 예: python sc_elibrary_spider.py 2024 2025   → 특정 연도
    #     python sc_elibrary_spider.py              → 최근 2년
    if len(sys.argv) > 1:
        target_years = [int(y) for y in sys.argv[1:]]
    else:
        now = datetime.utcnow()
        target_years = [now.year - 1, now.year]

    asyncio.run(crawl_sc_elibrary(years=target_years, limit_per_month=10))
