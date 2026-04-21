"""
CA Decisions Spider — 항소법원(Court of Appeals) 판결 수집
소스: https://lawphil.net/courts/appeals/appeals.html

커버리지: LawPhil에 게재된 CA 결정 (연도별 목록)
저장: jurisprudence 테이블 (court_type = 'CA')
"""

import asyncio
import logging
import re
from datetime import datetime
from typing import Dict, List, Optional

from bs4 import BeautifulSoup

from utils.http import fetch
from utils.ingest import upsert_jurisprudence, log_crawl
from utils.counsel import extract_counsel

logger = logging.getLogger(__name__)

BASE_URL   = "https://lawphil.net"
INDEX_URL  = "https://lawphil.net/courts/appeals/appeals.html"

# 각주 잔해 정제
_FOOTNOTE_CHAR_RE = re.compile(r'[\u1D00-\u1DFF\u00AA\u00BA\u02B0-\u02FF]+')
_EXCESS_BLANK_RE  = re.compile(r'\n{3,}')


def _clean_text(text: str) -> str:
    text = _FOOTNOTE_CHAR_RE.sub('', text)
    text = _EXCESS_BLANK_RE.sub('\n\n', text)
    return text.strip()


def parse_index_page(html: str) -> Dict[int, List[str]]:
    """
    연도별 CA 결정 링크 목록 반환.
    Returns: { year: [url, ...], ... }
    """
    soup = BeautifulSoup(html, "lxml")
    result: Dict[int, List[str]] = {}

    # LawPhil CA 인덱스: 연도 헤더 아래 링크 목록 구조
    current_year: Optional[int] = None

    for tag in soup.find_all(["h2", "h3", "h4", "strong", "b", "a"]):
        text = tag.get_text(strip=True)

        # 연도 헤더 감지 (2000~2030 범위)
        year_match = re.match(r'^(20\d{2}|19\d{2})$', text)
        if year_match:
            current_year = int(year_match.group(1))
            if current_year not in result:
                result[current_year] = []
            continue

        # 링크 수집
        if tag.name == "a" and current_year and tag.get("href"):
            href = tag["href"]
            if not href or href.startswith("#"):
                continue
            if href.startswith("http"):
                full = href
            elif href.startswith("/"):
                full = BASE_URL + href
            else:
                full = BASE_URL + "/courts/appeals/" + href
            result[current_year].append(full)

    # 연도 헤더 없이 일괄 링크만 있는 경우 폴백
    # 실제 판결문 URL만 수집: 숫자가 포함된 경로 or ca-gr 패턴
    if not result:
        all_links = []
        for a in soup.find_all("a", href=True):
            href = a["href"]
            if not href or href.startswith("#"):
                continue
            # 비결정문 링크 제외: rules, about, contact, judiciary.gov.ph 등
            skip_keywords = ["rules", "about", "contact", "judiciary.gov.ph", "lawphil.net"]
            if any(kw in href.lower() for kw in skip_keywords):
                continue
            # 실제 결정문 패턴: URL에 숫자 5자리 이상 포함 or ca-gr 패턴
            if not (re.search(r'\d{5,}', href) or re.search(r'ca[_\-]g', href, re.I)):
                continue
            if href.startswith("http"):
                full = href
            elif href.startswith("/"):
                full = BASE_URL + href
            else:
                full = BASE_URL + "/" + href.lstrip("/")
            all_links.append(full)
        if all_links:
            result[0] = all_links   # year=0 — 미분류

    return result


def parse_ca_page(html: str, url: str) -> Optional[Dict]:
    """CA 결정 개별 페이지 파싱"""
    soup = BeautifulSoup(html, "lxml")
    body = soup.find("body")
    if not body:
        return None

    raw_text  = body.get_text(separator="\n", strip=True)
    full_text = _clean_text(raw_text)
    if len(full_text) < 200:
        return None

    # ── CA 사건번호 추출 ──────────────────────────────────────
    # 형식: CA-G.R. CV No. 12345 / CA-G.R. CR No. 12345 / CA-G.R. SP No. 12345
    ca_match = re.search(
        r'(CA[- ]G\.?R\.?\s*(?:CV|CR|SP|SB|EP|AC)?\s*No\.?\s*[\d\-]+)',
        full_text[:3000], re.IGNORECASE,
    )
    # 폴백: 단순 CA No.
    if not ca_match:
        ca_match = re.search(
            r'(C\.?A\.?\s*(?:G\.?R\.?\s*)?(?:No\.?\s*)?[\d\-]+)',
            full_text[:3000], re.IGNORECASE,
        )
    gr_no = ca_match.group(0).strip() if ca_match else None

    # CA 번호가 없으면 URL에서 추출 시도
    if not gr_no:
        url_match = re.search(r'[\-_](\d{5,})', url)
        if url_match:
            gr_no = f"CA No. {url_match.group(1)}"
        else:
            logger.debug(f"CA 사건번호 추출 실패: {url}")
            return None

    # ── 제목 ────────────────────────────────────────────────
    lines = [l.strip() for l in full_text[:5000].split("\n") if l.strip()]
    title = gr_no
    for line in lines[:100]:
        if re.search(r'\bV[Ss]\.?\s+', line) and 15 < len(line) < 400:
            clean = re.sub(
                r',?\s*(PLAINTIFF|DEFENDANT|APPELLEE|APPELLANT|PETITIONER|RESPONDENT)[\w\-]*',
                '', line, flags=re.I,
            )
            clean = re.sub(r'\s+', ' ', clean).strip().rstrip(',')
            if len(clean) > 10:
                title = clean[:300]
                break

    # ── 날짜 ────────────────────────────────────────────────
    date_promulgated = None
    date_match = re.search(
        r'(?:promulgated|decided|dated|resolved|rendered)[^\d]*(\w+ \d{1,2},\s*\d{4})',
        full_text[:5000], re.IGNORECASE,
    )
    if not date_match:
        # 페이지 상단에 날짜만 단독 출현 패턴 (e.g. "March 15, 2022")
        date_match = re.search(
            r'\b(January|February|March|April|May|June|July|August|September|October|November|December)'
            r'\s+\d{1,2},\s*(20\d{2}|19\d{2})\b',
            full_text[:3000],
        )
    if date_match:
        try:
            raw_date = date_match.group(0) if not date_match.lastindex else date_match.group(1) + " " + date_match.group(0).split(date_match.group(1))[-1]
            # 날짜 문자열 정규화
            raw_date = re.search(
                r'(\w+ \d{1,2},\s*\d{4})', date_match.group(0)
            )
            if raw_date:
                date_promulgated = datetime.strptime(
                    raw_date.group(1).strip(), "%B %d, %Y"
                ).strftime("%Y-%m-%d")
        except (ValueError, AttributeError):
            pass

    # ── 담당 판사 (Ponente) ──────────────────────────────────
    ponente_match = re.search(
        r'([A-Z][A-Za-z\-]+(?:\s+[A-Z][A-Za-z\-]+)*),\s*(?:J\.|Associate Justice|Presiding Justice)',
        full_text[:4000],
    )
    ponente = ponente_match.group(0) if ponente_match else None

    # ── 법원부 (Division) ────────────────────────────────────
    div_match = re.search(
        r'((?:First|Second|Third|Fourth|Fifth|Sixth|Seventh|Eighth|Ninth|Tenth|'
        r'Eleventh|Twelfth|Thirteenth|Fourteenth|Fifteenth|Special)\s+Division)',
        full_text[:3000], re.IGNORECASE,
    )
    court_division = div_match.group(1) if div_match else None

    # ── Ruling (WHEREFORE...SO ORDERED) ─────────────────────
    ruling: Optional[str] = None
    ruling_match = re.search(
        r'(WHEREFORE|ACCORDINGLY)[,\s].*?SO ORDERED\.',
        raw_text, re.IGNORECASE | re.DOTALL,
    )
    if ruling_match:
        ruling = re.sub(r'\s+', ' ', ruling_match.group(0)).strip()[:3000]

    # ── 인용 법령 ────────────────────────────────────────────
    cited = list(set(re.findall(
        r'(?:Republic Act|R\.A\.|RA)\s*(?:No\.?\s*)?(\d[\d,]*)',
        full_text, re.IGNORECASE,
    )))

    # ── 변호사/검사 이름 추출 ─────────────────────────────────
    counsel_pet, counsel_res = extract_counsel(full_text)

    return {
        "gr_no":               gr_no,
        "title":               title,
        "date_promulgated":    date_promulgated,
        "ponente":             ponente,
        "court_division":      court_division,
        "court_type":          "CA",
        "ruling":              ruling,
        "cited_laws":          cited[:20],
        "counsel_petitioner":  counsel_pet if counsel_pet else None,
        "counsel_respondent":  counsel_res if counsel_res else None,
        "source_url":          url,
        "markdown_content":    full_text[:80000],
        "scraped_at":          datetime.utcnow().isoformat(),
    }


async def crawl_ca_decisions(
    year_from: Optional[int] = None,
    year_to:   Optional[int] = None,
    limit:     Optional[int] = None,
) -> None:
    """
    LawPhil CA 결정 수집.

    Args:
        year_from: 수집 시작 연도 (None이면 전체)
        year_to:   수집 종료 연도 (None이면 전체)
        limit:     총 최대 수집 건수
    """
    started_at = datetime.utcnow().isoformat()
    start_dt   = datetime.utcnow()
    added = updated = failed = skipped = 0
    total_done = 0

    logger.info(f"CA Decisions Spider 시작 — 소스: {INDEX_URL}")

    try:
        index_html = await fetch(INDEX_URL)
    except Exception as e:
        logger.error(f"CA 인덱스 페이지 fetch 실패: {e}")
        await log_crawl("ca_decisions", INDEX_URL, "failed",
                        error_message=str(e), started_at=started_at,
                        finished_at=datetime.utcnow().isoformat())
        return

    year_map = parse_index_page(index_html)
    if not year_map:
        logger.warning("CA 인덱스에서 링크를 찾지 못했습니다.")
        return

    # 연도 필터
    years = sorted(year_map.keys(), reverse=True)   # 최신 연도 우선
    if year_from:
        years = [y for y in years if y >= year_from]
    if year_to:
        years = [y for y in years if y <= year_to]

    total_urls = sum(len(year_map[y]) for y in years)
    logger.info(f"수집 대상: {len(years)}개 연도, 총 {total_urls}건")

    for year in years:
        urls = year_map[year]
        logger.info(f"[{year}] {len(urls)}건 처리 시작")

        for i, url in enumerate(urls, 1):
            if limit and total_done >= limit:
                logger.info(f"limit={limit} 도달 — 중단")
                break

            logger.info(f"  [{year}][{i}/{len(urls)}] {url}")
            try:
                page_html = await fetch(url)
                data = parse_ca_page(page_html, url)
                if data:
                    _, status = await upsert_jurisprudence(data)
                    if status == "new":
                        added += 1
                    elif status == "updated":
                        updated += 1
                    elif status == "unchanged":
                        skipped += 1
                    else:
                        failed += 1
                else:
                    logger.warning(f"  파싱 실패 (내용 부족): {url}")
                    failed += 1
            except Exception as e:
                logger.error(f"  오류 [{url}]: {e}")
                failed += 1

            total_done += 1

        if limit and total_done >= limit:
            break

    finished_at = datetime.utcnow().isoformat()
    elapsed     = (datetime.utcnow() - start_dt).total_seconds()
    status      = "success" if added + updated > 0 else ("failed" if failed > 0 else "success")

    await log_crawl(
        "ca_decisions", INDEX_URL, status,
        records_added=added, records_updated=updated,
        error_message=f"{failed} failed" if failed > 0 else None,
        started_at=started_at, finished_at=finished_at,
    )
    logger.info(
        f"CA Decisions 완료 | 신규: {added} | 업데이트: {updated} | "
        f"미변경: {skipped} | 실패: {failed} | 소요: {elapsed:.0f}s"
    )


if __name__ == "__main__":
    import sys
    from dotenv import load_dotenv
    load_dotenv()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

    # 예: python ca_decisions_spider.py          → 전체
    #     python ca_decisions_spider.py 2020 2024 → 2020~2024
    #     python ca_decisions_spider.py --test    → 20건만
    args = sys.argv[1:]
    if "--test" in args:
        asyncio.run(crawl_ca_decisions(limit=20))
    elif len(args) == 2:
        asyncio.run(crawl_ca_decisions(year_from=int(args[0]), year_to=int(args[1])))
    else:
        asyncio.run(crawl_ca_decisions())
