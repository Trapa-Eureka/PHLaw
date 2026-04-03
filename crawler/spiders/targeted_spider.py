"""
Targeted Spider — By Topic 핵심 법령 직접 크롤
topics.ts에 등록된 LawPhil 작동 URL 27개를 직접 수집.
Civil Code (RA 386), RPC (Act 3815), Immigration Act (CA 613)는
chanrobles_spider.py에서 별도 수집.
"""

import asyncio
import logging
import re
from datetime import datetime
from typing import Dict, List, Optional, Tuple

from bs4 import BeautifulSoup

from utils.http import fetch
from utils.ingest import upsert_law, log_crawl

logger = logging.getLogger(__name__)

# ── URL → category 감지 규칙 ──────────────────────────────
_URL_CATEGORY_MAP = [
    (re.compile(r"/consti/",             re.I), "constitution"),
    (re.compile(r"/statutes/repacts/",   re.I), "republic_act"),
    (re.compile(r"/executive/execord/",  re.I), "executive_order"),
    (re.compile(r"/statutes/presdecs/",  re.I), "presidential_decree"),
    (re.compile(r"/statutes/comacts/",   re.I), "commonwealth_act"),
    (re.compile(r"/statutes/acts/",      re.I), "act"),
]

# ── By Topic 핵심 법령 목록 (LawPhil 작동 URL만, 404 제외) ──
TARGETED_LAWS: List[Dict] = [
    # ── Constitution ──
    {
        "url":   "https://lawphil.net/consti/cons1987.html",
        "label": "1987 Constitution of the Republic of the Philippines",
        "topic": "constitutional",
    },
    # ── Civil Law ──
    {
        "url":   "https://lawphil.net/executive/execord/eo1987/eo_209_1987.html",
        "label": "EO 209 — Family Code of the Philippines",
        "topic": "civil-law",
    },
    {
        "url":   "https://lawphil.net/statutes/repacts/ra2004/ra_9262_2004.html",
        "label": "RA 9262 — Anti-VAWC Act",
        "topic": "civil-law",
    },
    # ── Criminal Law ──
    {
        "url":   "https://lawphil.net/statutes/repacts/ra2017/ra_10951_2017.html",
        "label": "RA 10951 — Adjusting Penalties (RPC Amendment)",
        "topic": "criminal-law",
    },
    {
        "url":   "https://lawphil.net/statutes/repacts/ra2012/ra_10175_2012.html",
        "label": "RA 10175 — Cybercrime Prevention Act",
        "topic": "criminal-law",
    },
    {
        "url":   "https://lawphil.net/statutes/repacts/ra2006/ra_9346_2006.html",
        "label": "RA 9346 — Anti-Death Penalty Law",
        "topic": "criminal-law",
    },
    {
        "url":   "https://lawphil.net/statutes/repacts/ra2002/ra_9165_2002.html",
        "label": "RA 9165 — Comprehensive Dangerous Drugs Act",
        "topic": "criminal-law",
    },
    # ── Real Estate ──
    {
        "url":   "https://lawphil.net/statutes/presdecs/pd1978/pd_1529_1978.html",
        "label": "PD 1529 — Property Registration Decree",
        "topic": "real-estate",
    },
    {
        "url":   "https://lawphil.net/statutes/repacts/ra1966/ra_4726_1966.html",
        "label": "RA 4726 — Condominium Act",
        "topic": "real-estate",
    },
    {
        "url":   "https://lawphil.net/statutes/repacts/ra2009/ra_9653_2009.html",
        "label": "RA 9653 — Rent Control Act",
        "topic": "real-estate",
    },
    {
        "url":   "https://lawphil.net/statutes/repacts/ra1972/ra_6552_1972.html",
        "label": "RA 6552 — Maceda Law",
        "topic": "real-estate",
    },
    {
        "url":   "https://lawphil.net/statutes/repacts/ra1993/ra_7652_1993.html",
        "label": "RA 7652 — Investors' Lease Act",
        "topic": "real-estate",
    },
    {
        "url":   "https://lawphil.net/statutes/presdecs/pd1976/pd_957_1976.html",
        "label": "PD 957 — Subdivision and Condominium Buyers' Protective Decree",
        "topic": "real-estate",
    },
    # ── Immigration / Visa ──
    {
        "url":   "https://lawphil.net/statutes/repacts/ra1989/ra_6768_1989.html",
        "label": "RA 6768 — Balikbayan Program Act",
        "topic": "immigration",
    },
    {
        "url":   "https://lawphil.net/statutes/repacts/ra2003/ra_9225_2003.html",
        "label": "RA 9225 — Citizenship Retention and Re-acquisition Act",
        "topic": "immigration",
    },
    {
        "url":   "https://lawphil.net/statutes/repacts/ra1995/ra_7919_1995.html",
        "label": "RA 7919 — Philippine Retirement Authority Act",
        "topic": "immigration",
    },
    # ── Tax Laws ──
    {
        "url":   "https://lawphil.net/statutes/repacts/ra1997/ra_8424_1997.html",
        "label": "RA 8424 — National Internal Revenue Code (NIRC)",
        "topic": "tax",
    },
    {
        "url":   "https://lawphil.net/statutes/repacts/ra2017/ra_10963_2017.html",
        "label": "RA 10963 — TRAIN Law",
        "topic": "tax",
    },
    {
        "url":   "https://lawphil.net/statutes/repacts/ra2021/ra_11534_2021.html",
        "label": "RA 11534 — CREATE Act",
        "topic": "tax",
    },
    {
        "url":   "https://lawphil.net/statutes/repacts/ra2024/ra_11976_2024.html",
        "label": "RA 11976 — Ease of Paying Taxes Act",
        "topic": "tax",
    },
    {
        "url":   "https://lawphil.net/statutes/repacts/ra2024/ra_12066_2024.html",
        "label": "RA 12066 — CREATE MORE Act",
        "topic": "tax",
    },
    # ── Foreign Business ──
    {
        "url":   "https://lawphil.net/statutes/repacts/ra2022/ra_11647_2022.html",
        "label": "RA 11647 — Foreign Investments Act (FIA, as amended)",
        "topic": "foreign-business",
    },
    {
        "url":   "https://lawphil.net/statutes/repacts/ra2019/ra_11232_2019.html",
        "label": "RA 11232 — Revised Corporation Code",
        "topic": "foreign-business",
    },
    {
        "url":   "https://lawphil.net/statutes/comacts/ca_108_1936.html",
        "label": "CA 108 — Anti-Dummy Law",
        "topic": "foreign-business",
    },
    {
        "url":   "https://lawphil.net/statutes/repacts/ra1995/ra_7916_1995.html",
        "label": "RA 7916 — Special Economic Zone Act (PEZA)",
        "topic": "foreign-business",
    },
    {
        "url":   "https://lawphil.net/statutes/repacts/ra2021/ra_11595_2021.html",
        "label": "RA 11595 — Retail Trade Liberalization Act",
        "topic": "foreign-business",
    },
]


def _detect_category(url: str) -> str:
    for pattern, category in _URL_CATEGORY_MAP:
        if pattern.search(url):
            return category
    return "republic_act"


def _parse_law_page(html: str, url: str, label: str) -> Optional[Tuple[Dict, Optional[str]]]:
    """LawPhil 법령 페이지 파싱 (RA / PD / EO / CA 공통)"""
    soup = BeautifulSoup(html, "lxml")
    category = _detect_category(url)

    title_tag = soup.find("h1") or soup.find("h2") or soup.find("title")
    title = title_tag.get_text(strip=True) if title_tag else label

    body = soup.find("body")
    raw_text = body.get_text(separator="\n", strip=True) if body else ""
    if len(raw_text) < 100:
        return None

    # 날짜 추출
    date_match = re.search(
        r"(?:approved|enacted|signed|promulgated)[^\d]*(\w+ \d{1,2},\s*\d{4})",
        raw_text[:1000], re.I,
    )
    date_enacted = None
    if date_match:
        try:
            date_enacted = datetime.strptime(
                date_match.group(1).strip(), "%B %d, %Y"
            ).strftime("%Y-%m-%d")
        except ValueError:
            pass

    # 법령 번호 추출 (카테고리별)
    ref_field: Dict = {}
    if category == "republic_act":
        m = re.search(r"Republic Act(?:\s+No\.?)?\s*([\d,]+)", title, re.I)
        if m:
            ref_field["republic_act_no"] = f"RA {m.group(1)}"
    elif category == "presidential_decree":
        m = re.search(r"Presidential Decree(?:\s+No\.?)?\s*([\d,]+)", title, re.I)
        if m:
            ref_field["republic_act_no"] = f"PD {m.group(1)}"
    elif category == "executive_order":
        m = re.search(r"Executive Order(?:\s+No\.?)?\s*([\d,]+)", title, re.I)
        if m:
            ref_field["republic_act_no"] = f"EO {m.group(1)}"
    elif category == "commonwealth_act":
        m = re.search(r"Commonwealth Act(?:\s+No\.?)?\s*([\d,]+)", title, re.I)
        if m:
            ref_field["republic_act_no"] = f"CA {m.group(1)}"

    # DOCX/PDF 링크 감지
    doc_url: Optional[str] = None
    base_dir = url.rsplit("/", 1)[0]
    for a in soup.find_all("a", href=True):
        href = a["href"].strip()
        if re.search(r"\.(docx|pdf)$", href, re.I):
            doc_url = href if href.startswith("http") else f"{base_dir}/{href.lstrip('/')}"
            break

    data: Dict = {
        "category":        category,
        "title":           title,
        "source_url":      url,
        "document_format": "html",
        "raw_text":        raw_text[:50000],
        "date_enacted":    date_enacted,
        "language":        "en",
        "scraped_at":      datetime.utcnow().isoformat(),
        **ref_field,
    }
    return data, doc_url


async def crawl_targeted_laws() -> None:
    """By Topic 핵심 법령 27개 직접 크롤"""
    started_at = datetime.utcnow().isoformat()
    added = updated = failed = 0
    total = len(TARGETED_LAWS)

    logger.info(f"=== Targeted crawl 시작: {total}개 법령 ===")

    for i, law in enumerate(TARGETED_LAWS, 1):
        url   = law["url"]
        label = law["label"]
        logger.info(f"[{i}/{total}] {label}")
        try:
            html = await fetch(url)
            parsed = _parse_law_page(html, url, label)
            if not parsed:
                logger.warning(f"  Parse failed: {url}")
                failed += 1
                continue

            data, _doc_url = parsed
            _, status = await upsert_law(data)
            if status == "new":
                added += 1
            elif status == "updated":
                updated += 1
            elif status == "failed":
                failed += 1

        except Exception as e:
            logger.error(f"  Error [{url}]: {e}")
            failed += 1

    finished_at = datetime.utcnow().isoformat()
    status = "success" if added + updated > 0 else ("failed" if failed > 0 else "success")
    await log_crawl(
        "targeted_laws", None, status,
        records_added=added, records_updated=updated,
        error_message=f"{failed} failed" if failed > 0 else None,
        started_at=started_at, finished_at=finished_at,
    )
    logger.info(f"Targeted crawl 완료. 신규: {added}, 업데이트: {updated}, 실패: {failed}")


if __name__ == "__main__":
    from dotenv import load_dotenv
    load_dotenv()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    asyncio.run(crawl_targeted_laws())
