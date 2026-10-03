"""
Admin Issuances Spider — 부처별 행정규칙 수집

수집 대상:
  1. Official Gazette (officialgazette.gov.ph) — Administrative Orders (AO)
  2. BIR (bir.gov.ph)  — Revenue Regulations (RR), Revenue Memorandum Circulars (RMC)
  3. DOLE (dole.gov.ph) — Department Orders (DO)
  4. SEC (sec.gov.ph)  — Memorandum Circulars (MC)
  5. LTO (lto.gov.ph)  — Citizen's Charters and licensing memoranda (foreign DL conversion)

issuance_type ENUM: 'DAO', 'MC', 'JMC', 'CO', 'DO', 'SO', 'other'
"""

import asyncio
import logging
import os
import re
import tempfile
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple

from bs4 import BeautifulSoup

from parsers.docx_parser import auto_convert
from utils.http import fetch, download_file
from utils.playwright_http import patchright_download, patchright_fetch
from utils.ingest import upsert_admin_issuance, log_crawl, _check_existing

logger = logging.getLogger(__name__)


# ─────────────────────────────────────────────
# 공통 유틸
# ─────────────────────────────────────────────

async def _download_and_convert(url: str) -> Optional[str]:
    """PDF/DOCX 다운로드 → Markdown 변환. 실패 시 None."""
    ext = ".pdf" if url.lower().endswith(".pdf") else ".docx"
    with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
        tmp_path = tmp.name
    try:
        ok = await download_file(url, tmp_path)
        if not ok:
            return None
        return auto_convert(tmp_path)
    except Exception as e:
        logger.warning(f"_download_and_convert failed ({url}): {e}")
        return None
    finally:
        try:
            os.unlink(tmp_path)
        except OSError:
            pass


async def _download_and_convert_lto(url: str) -> Optional[str]:
    """LTO PDF용 브라우저 다운로드 → Markdown 변환."""
    with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
        tmp_path = tmp.name
    try:
        try:
            ok = await patchright_download(url, tmp_path)
        except Exception as browser_error:
            logger.warning(
                f"[LTO] official download blocked; skipping without proxy fallback: {browser_error}"
            )
            return None
        if not ok:
            return None
        return auto_convert(tmp_path)
    except Exception as e:
        logger.warning(f"_download_and_convert_lto failed ({url}): {e}")
        return None
    finally:
        try:
            os.unlink(tmp_path)
        except OSError:
            pass


def _parse_date(text: str) -> Optional[str]:
    """다양한 날짜 형식 → YYYY-MM-DD"""
    formats = ["%B %d, %Y", "%b %d, %Y", "%B %Y", "%Y-%m-%d", "%m/%d/%Y"]
    clean = text.strip()
    for fmt in formats:
        try:
            return datetime.strptime(clean, fmt).strftime("%Y-%m-%d")
        except ValueError:
            continue
    # 연도만 있는 경우
    m = re.search(r"\b(\d{4})\b", clean)
    if m:
        return f"{m.group(1)}-01-01"
    return None


# ─────────────────────────────────────────────
# 1. Official Gazette — Administrative Orders
# ─────────────────────────────────────────────

OG_AO_BASE = "https://www.officialgazette.gov.ph"
OG_AO_INDEX = "https://www.officialgazette.gov.ph/section/laws/administrative-orders/"


async def crawl_og_administrative_orders(limit: Optional[int] = None) -> Tuple[int, int, int]:
    """Official Gazette에서 Administrative Orders 수집"""
    added = updated = failed = 0
    page = 1

    while True:
        url = f"{OG_AO_INDEX}page/{page}/" if page > 1 else OG_AO_INDEX
        logger.info(f"[OG-AO] page {page}: {url}")
        try:
            html = await patchright_fetch(url)
        except Exception as e:
            logger.error(f"[OG-AO] fetch failed page {page}: {e}")
            break

        soup = BeautifulSoup(html, "lxml")
        articles = soup.select("article, .entry-summary, .type-post")
        if not articles:
            # 목록 없음 = 마지막 페이지
            break

        for art in articles:
            a_tag = art.find("a", href=True)
            if not a_tag:
                continue
            post_url = a_tag["href"]
            title    = a_tag.get_text(strip=True)

            # AO 번호 추출
            ao_match = re.search(r"Administrative Order(?:\s+No\.?)?\s*([\d\-]+)", title, re.I)
            ao_no    = f"AO {ao_match.group(1)}" if ao_match else None

            # 날짜 추출 (목록 메타)
            date_tag = art.find("time") or art.find(class_=re.compile(r"date|time"))
            date_str = date_tag.get("datetime") or (date_tag.get_text(strip=True) if date_tag else "")
            date_issued = _parse_date(date_str) if date_str else None

            try:
                # 개별 페이지 방문 → 본문 수집 (OG-AO 상세 페이지도 Cloudflare 차단)
                detail_html = await patchright_fetch(post_url)
                detail_soup = BeautifulSoup(detail_html, "lxml")
                content_div = (
                    detail_soup.find("div", class_=re.compile(r"entry-content|post-content|content"))
                    or detail_soup.find("article")
                )
                raw_text = content_div.get_text(separator="\n", strip=True) if content_div else ""

                # PDF 링크 있으면 변환
                markdown_content: Optional[str] = None
                for a in (content_div or detail_soup).find_all("a", href=True):
                    if re.search(r"\.pdf$", a["href"], re.I):
                        pdf_url = a["href"]
                        if not pdf_url.startswith("http"):
                            pdf_url = OG_AO_BASE + pdf_url
                        markdown_content = await _download_and_convert(pdf_url)
                        break

                data: Dict[str, Any] = {
                    "issuing_agency":   "Office of the President",
                    "issuance_type":    "DAO",
                    "issuance_no":      ao_no,
                    "title":            title or f"Administrative Order {ao_no}",
                    "date_issued":      date_issued,
                    "source_url":       post_url,
                    "document_format":  "pdf" if markdown_content else "html",
                    "markdown_content": markdown_content or raw_text[:20000] or None,
                    "scraped_at":       datetime.utcnow().isoformat(),
                }

                _, status = await upsert_admin_issuance(data)
                if status == "new":
                    added += 1
                elif status == "updated":
                    updated += 1
                elif status == "failed":
                    failed += 1

                if limit and (added + updated) >= limit:
                    return added, updated, failed

            except Exception as e:
                logger.error(f"[OG-AO] {post_url}: {e}")
                failed += 1
                continue

        page += 1
        if limit and (added + updated) >= limit:
            break

    return added, updated, failed


# ─────────────────────────────────────────────
# 2. BIR — Revenue Regulations & RMC (CMS API 방식)
# ─────────────────────────────────────────────
#
# BIR 웹사이트는 Next.js SPA로 HTML에 실제 데이터가 없음.
# 내부 CMS API를 직접 호출해야 한다:
#   GET https://bir-cms-ws.bir.gov.ph/api/pub/templates/{code}/datasets?per_page=3000
#   Headers: client-website-id: 2, origin: https://www.bir.gov.ph
#
# 응답: data[0].content.Content (또는 Contents) = HTML 테이블 문자열
# PDF: https://bir-cdn.bir.gov.ph/BIR/pdf/{파일명}

BIR_CMS_API   = "https://bir-cms-ws.bir.gov.ph/api/pub/templates/{code}/datasets?per_page=3000"
BIR_CMS_HDRS  = {
    "client-website-id": "2",
    "origin":            "https://www.bir.gov.ph",
    "referer":           "https://www.bir.gov.ph/",
    "user-agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    ),
}

# 연구로 확인된 데이터셋 코드 (브라우저 Network 탭에서 bir-cms-ws 요청으로 확인)
_BIR_KNOWN_CODES: Dict[Tuple[str, int], str] = {
    # RR (Revenue Regulations) — 2020~2025 전부 확인됨
    ("RR",  2020): "3631",
    ("RR",  2021): "3627",
    ("RR",  2022): "3626",
    ("RR",  2023): "3625",
    ("RR",  2024): "3624",
    ("RR",  2025): "3623",
    # RMC (Revenue Memorandum Circulars) — 2020~2025 전부 확인됨
    ("RMC", 2020): "3688",
    ("RMC", 2021): "3687",
    ("RMC", 2022): "3686",
    ("RMC", 2023): "3685",
    ("RMC", 2024): "3684",
    ("RMC", 2025): "3683",
}

# 연도별 페이지 URL (코드 동적 발견용)
BIR_YEAR_PAGES: Dict[str, Dict[int, str]] = {
    "RR": {
        2020: "https://www.bir.gov.ph/2020-Revenue-Regulations",
        2021: "https://www.bir.gov.ph/2021-Revenue-Regulations",
        2022: "https://www.bir.gov.ph/2022-Revenue-Regulations",
        2023: "https://www.bir.gov.ph/2023-Revenue-Regulations",
        2024: "https://www.bir.gov.ph/2024-Revenue-Regulations",
        2025: "https://www.bir.gov.ph/2025-Revenue-Regulations",
        2026: "https://www.bir.gov.ph/2026-Revenue-Regulations",
    },
    "RMC": {
        2020: "https://www.bir.gov.ph/2020-Revenue-Memorandum-Circulars",
        2021: "https://www.bir.gov.ph/2021-Revenue-Memorandum-Circulars",
        2022: "https://www.bir.gov.ph/2022-Revenue-Memorandum-Circulars",
        2023: "https://www.bir.gov.ph/2023-Revenue-Memorandum-Circulars",
        2024: "https://www.bir.gov.ph/2024-Revenue-Memorandum-Circulars",
        2025: "https://www.bir.gov.ph/2025-Revenue-Memorandum-Circulars",
        2026: "https://www.bir.gov.ph/2026-Revenue-Memorandum-Circulars",
    },
}

BIR_ISSUANCE_META: Dict[str, Dict[str, str]] = {
    "RR":  {"issuance_type": "DAO", "label": "Revenue Regulation"},
    "RMC": {"issuance_type": "MC",  "label": "Revenue Memorandum Circular"},
}


async def _bir_discover_code(year_url: str) -> Optional[str]:
    """BIR Next.js 페이지 소스에서 CMS 데이터셋 코드를 추출."""
    try:
        html = await fetch(year_url, extra_headers={"referer": "https://www.bir.gov.ph/"})
        # RSC payload: self.__next_f.push([...,"code":"XXXX",...])
        m = re.search(r'"code"\s*:\s*"(\d{3,5})"', html or "")
        if m:
            return m.group(1)
    except Exception as e:
        logger.warning(f"[BIR] code discovery failed for {year_url}: {e}")
    return None


async def _bir_fetch_year(
    code: str,
    prefix: str,
    issuance_type: str,
    year: int,
    limit: Optional[int],
) -> Tuple[int, int, int]:
    """CMS API 호출 → 테이블 파싱 → upsert"""
    import httpx as _httpx

    added = updated = failed = 0
    api_url = BIR_CMS_API.format(code=code)

    try:
        async with _httpx.AsyncClient(timeout=30) as client:
            resp = await client.get(api_url, headers=BIR_CMS_HDRS)
            resp.raise_for_status()
            payload = resp.json()
    except Exception as e:
        logger.error(f"[BIR] CMS API failed (code={code}): {e}")
        return 0, 0, 1

    items = payload.get("data", [])
    if not items:
        logger.warning(f"[BIR] No data from CMS API (code={code})")
        return 0, 0, 0

    # Content HTML 추출 (첫 번째 item)
    content_html = ""
    for item in items:
        content = item.get("content", {})
        content_html = content.get("Content") or content.get("Contents") or ""
        if content_html:
            break

    if not content_html:
        logger.warning(f"[BIR] Empty content HTML (code={code})")
        return 0, 0, 0

    soup = BeautifulSoup(content_html, "lxml")
    rows = soup.find_all("tr")[1:]   # 헤더 행 제외

    for row in rows:
        cells = row.find_all("td")
        if len(cells) < 2:
            continue

        no_text      = cells[0].get_text(strip=True)
        subject_cell = cells[1]
        date_text    = cells[2].get_text(strip=True) if len(cells) > 2 else ""

        # "(Date Posted: ...)" 제거 후 subject 정리
        subject_text = subject_cell.get_text(separator=" ", strip=True)
        subject_text = re.sub(r"\(Date Posted:.*?\)", "", subject_text).strip()

        # PDF 링크 — Full Text 우선, 없으면 첫 번째 PDF
        pdf_url: Optional[str] = None
        for a in subject_cell.find_all("a", href=True):
            href      = a["href"]
            link_text = a.get_text(strip=True).lower()
            if "full text" in link_text and re.search(r"\.pdf", href, re.I):
                pdf_url = href
                break
        if not pdf_url:
            for a in subject_cell.find_all("a", href=True):
                if re.search(r"\.pdf", a["href"], re.I):
                    pdf_url = a["href"]
                    break

        issuance_no = no_text or None
        title       = f"{issuance_no}: {subject_text}" if issuance_no else subject_text
        date_issued = _parse_date(date_text) if date_text else None
        source_url  = pdf_url or f"https://www.bir.gov.ph/{year}-{prefix.replace('RR', 'Revenue-Regulations').replace('RMC', 'Revenue-Memorandum-Circulars')}"

        try:
            # DB에 이미 존재하면 PDF 다운로드 skip
            existing = _check_existing("admin_issuances", source_url)
            if existing and existing.get("markdown_content"):
                logger.debug(f"[BIR] skip (already in DB): {issuance_no}")
                continue

            markdown_content: Optional[str] = None
            if pdf_url:
                markdown_content = await _download_and_convert(pdf_url)

            record: Dict[str, Any] = {
                "issuing_agency":   "BIR",
                "issuance_type":    issuance_type,
                "issuance_no":      issuance_no,
                "title":            title[:500],
                "date_issued":      date_issued,
                "source_url":       source_url,
                "document_format":  "pdf" if pdf_url else "html",
                "markdown_content": markdown_content,
                "scraped_at":       datetime.utcnow().isoformat(),
            }

            _, status = await upsert_admin_issuance(record)
            if status == "new":
                added += 1
            elif status == "updated":
                updated += 1
            elif status == "failed":
                failed += 1

            if limit and (added + updated) >= limit:
                break

        except Exception as e:
            logger.error(f"[BIR] {issuance_no}: {e}")
            failed += 1

    return added, updated, failed


async def crawl_bir(limit: Optional[int] = None, years: Optional[List[int]] = None) -> Tuple[int, int, int]:
    """BIR 행정규칙 수집 (Revenue Regulations + RMC) — CMS API 방식"""
    added = updated = failed = 0
    now = datetime.utcnow().year
    target_years: List[int] = years or [now - 1, now]

    for prefix, year_pages in BIR_YEAR_PAGES.items():
        meta = BIR_ISSUANCE_META[prefix]
        for year, page_url in year_pages.items():
            if year not in target_years:
                continue

            # 알려진 코드 → 없으면 동적 발견
            code = _BIR_KNOWN_CODES.get((prefix, year))
            if not code:
                logger.info(f"[BIR] {prefix} {year}: discovering dataset code...")
                code = await _bir_discover_code(page_url)
            if not code:
                logger.warning(f"[BIR] {prefix} {year}: dataset code not found, skipping")
                failed += 1
                continue

            logger.info(f"[BIR] {prefix} {year}: code={code}")
            a, u, f = await _bir_fetch_year(code, prefix, meta["issuance_type"], year, limit)
            added   += a
            updated += u
            failed  += f

    return added, updated, failed


# ─────────────────────────────────────────────
# 3. DOLE — Department Orders
# ─────────────────────────────────────────────

DOLE_BASE  = "https://www.dole.gov.ph"
DOLE_INDEX = "https://www.dole.gov.ph/category/issuances/"


async def crawl_dole(limit: Optional[int] = None) -> Tuple[int, int, int]:
    """DOLE 행정규칙 수집 (Department Orders)"""
    added = updated = failed = 0
    page = 1

    while True:
        url = f"{DOLE_INDEX}page/{page}/" if page > 1 else DOLE_INDEX
        logger.info(f"[DOLE] page {page}: {url}")
        try:
            html = await patchright_fetch(url)
        except Exception as e:
            logger.error(f"[DOLE] fetch failed page {page}: {e}")
            break

        soup = BeautifulSoup(html, "lxml")
        posts = soup.select("article, .post, h2.entry-title, h3.entry-title")
        if not posts:
            break

        for post in posts:
            a_tag = post.find("a", href=True) if post.name != "a" else post
            if not a_tag:
                continue
            post_url = a_tag["href"]
            title    = a_tag.get_text(strip=True)

            if not title or not post_url.startswith("http"):
                continue

            # DO 번호 추출
            do_match = re.search(r"(?:Department Order|D\.?O\.?)\s*(?:No\.?)?\s*([\d\-]+)", title, re.I)
            issuance_no = f"DO {do_match.group(1)}" if do_match else None

            date_tag = post.find("time")
            date_str = date_tag.get("datetime", "") if date_tag else ""
            date_issued = _parse_date(date_str) if date_str else None

            try:
                detail_html = await patchright_fetch(post_url)
                detail_soup = BeautifulSoup(detail_html, "lxml")
                content_div = detail_soup.find("div", class_=re.compile(r"entry-content|post-content"))
                raw_text = content_div.get_text(separator="\n", strip=True) if content_div else ""

                markdown_content: Optional[str] = None
                for a in (content_div or detail_soup).find_all("a", href=True):
                    if re.search(r"\.(pdf|docx)$", a["href"], re.I):
                        doc_url = a["href"]
                        if not doc_url.startswith("http"):
                            doc_url = DOLE_BASE + doc_url
                        markdown_content = await _download_and_convert(doc_url)
                        break

                data: Dict[str, Any] = {
                    "issuing_agency":   "DOLE",
                    "issuance_type":    "DO",
                    "issuance_no":      issuance_no,
                    "title":            title,
                    "date_issued":      date_issued,
                    "source_url":       post_url,
                    "document_format":  "pdf" if markdown_content else "html",
                    "markdown_content": markdown_content or raw_text[:20000] or None,
                    "scraped_at":       datetime.utcnow().isoformat(),
                }

                _, status = await upsert_admin_issuance(data)
                if status == "new":
                    added += 1
                elif status == "updated":
                    updated += 1
                elif status == "failed":
                    failed += 1

                if limit and (added + updated) >= limit:
                    return added, updated, failed

            except Exception as e:
                logger.error(f"[DOLE] {post_url}: {e}")
                failed += 1
                continue

        page += 1
        if limit and (added + updated) >= limit:
            break

    return added, updated, failed


# ─────────────────────────────────────────────
# 4. SEC — Memorandum Circulars
# ─────────────────────────────────────────────

SEC_BASE  = "https://www.sec.gov.ph"
SEC_INDEX = "https://www.sec.gov.ph/sec-issuances/memorandum-circulars/by-year/"


async def crawl_sec(limit: Optional[int] = None) -> Tuple[int, int, int]:
    """SEC 행정규칙 수집 (Memorandum Circulars)"""
    added = updated = failed = 0

    logger.info(f"[SEC] index: {SEC_INDEX}")
    try:
        html = await patchright_fetch(SEC_INDEX)
    except Exception as e:
        logger.error(f"[SEC] fetch index failed: {e}")
        return added, updated, failed

    soup = BeautifulSoup(html, "lxml")
    # SEC 페이지는 테이블 또는 목록 형태
    links = soup.find_all("a", href=True)
    seen: set = set()

    for a in links:
        href  = a["href"]
        title = a.get_text(strip=True)

        if not title or len(title) < 5:
            continue
        if not re.search(r"(memorandum.circular|MC[\s\-]\d)", href + title, re.I):
            continue

        full_url = href if href.startswith("http") else SEC_BASE + href
        if full_url in seen:
            continue
        seen.add(full_url)

        mc_match    = re.search(r"MC[\s\-]?(?:No\.?)?\s*([\d\-]+)", title, re.I)
        issuance_no = f"MC {mc_match.group(1)}" if mc_match else None

        date_match = re.search(r"(\w+ \d{1,2},\s*\d{4}|\d{4})", title)
        date_issued = _parse_date(date_match.group(1)) if date_match else None

        try:
            markdown_content: Optional[str] = None
            if re.search(r"\.(pdf|docx)$", full_url, re.I):
                markdown_content = await _download_and_convert(full_url)

            data: Dict[str, Any] = {
                "issuing_agency":   "SEC",
                "issuance_type":    "MC",
                "issuance_no":      issuance_no,
                "title":            title,
                "date_issued":      date_issued,
                "source_url":       full_url,
                "document_format":  "pdf" if re.search(r"\.pdf$", full_url, re.I) else "html",
                "markdown_content": markdown_content,
                "scraped_at":       datetime.utcnow().isoformat(),
            }

            _, status = await upsert_admin_issuance(data)
            if status == "new":
                added += 1
            elif status == "updated":
                updated += 1
            elif status == "failed":
                failed += 1

            if limit and (added + updated) >= limit:
                break

        except Exception as e:
            logger.error(f"[SEC] {full_url}: {e}")
            failed += 1

    return added, updated, failed


# ─────────────────────────────────────────────
# 5. LTO — Citizen's Charter and licensing memoranda
# ─────────────────────────────────────────────
#
# LTO publishes the relevant licensing material as official PDF files rather
# than as one stable, paginated issuance index. Keep this curated list small
# and explicit: each URL is an official LTO document, and the upsert layer
# performs source_url-based deduplication plus Voyage document embeddings.
LTO_DOCUMENTS: List[Dict[str, Any]] = [
    {
        "url": "https://lto.gov.ph/wp-content/uploads/2025/09/LTO-CC-2025-External-v2.pdf",
        "issuance_no": "LTO Citizen's Charter 2025",
        "title": "LTO Citizen's Charter 2025 — Foreign Driver's License Conversion",
        "date_issued": "2025-09-01",
    },
    {
        "url": "https://www.lto.gov.ph/wp-content/uploads/2023/09/9-CC2024-DL-CONVERSION.pdf",
        "issuance_no": "LTO Citizen's Charter 2024, Item 9",
        "title": "LTO Citizen's Charter 2024 — Conversion of Foreign Driver's License",
        "date_issued": "2023-09-01",
    },
    {
        "url": "https://www.lto.gov.ph/wp-content/uploads/2023/10/MEMO_11102021_CitizenCharter_Licensing-Transaction.pdf",
        "issuance_no": "LTO Citizen's Charter 2021, Item 9",
        "title": "LTO Citizen's Charter — Conversion of Foreign Driver's License",
        "date_issued": "2021-11-10",
    },
    {
        "url": "https://lto.gov.ph/wp-content/uploads/2023/10/memo_01062021_anomalous-txn.pdf",
        "issuance_no": "LTO Memorandum, 06 January 2021",
        "title": "LTO Memorandum — Anomalous Transactions Involving Conversion of Foreign Driver's License",
        "date_issued": "2021-01-06",
    },
    {
        "url": "https://lto.gov.ph/wp-content/uploads/2024/07/MC-VDM-2024-2564.pdf",
        "issuance_no": "MC-VDM-2024-2564",
        "title": "LTO Memorandum Circular MC-VDM-2024-2564 — Practical Driving Examination Centers",
        "date_issued": "2024-07-01",
    },
    {
        "url": "https://lto.gov.ph/wp-content/uploads/2025/10/MC-VDM-2025-4706.pdf",
        "issuance_no": "MC-VDM-2025-4706",
        "title": "LTO Memorandum Circular MC-VDM-2025-4706 — Driver's License Transactions",
        "date_issued": "2025-10-01",
    },
]


async def crawl_lto(limit: Optional[int] = None) -> Tuple[int, int, int]:
    """LTO 공식 PDF 자료 수집 — 외국 운전면허 전환 관련 문서."""
    added = updated = failed = 0

    for item in LTO_DOCUMENTS:
        source_url = item["url"]
        logger.info(f"[LTO] document: {source_url}")

        try:
            existing = _check_existing("admin_issuances", source_url)
            if existing and existing.get("markdown_content"):
                logger.info(f"[LTO] skip (already in DB): {item['issuance_no']}")
                continue

            markdown_content = await _download_and_convert_lto(source_url)
            if not markdown_content or len(markdown_content.strip()) < 100:
                logger.warning(f"[LTO] empty or too-short PDF content: {source_url}")
                failed += 1
                continue

            record: Dict[str, Any] = {
                "issuing_agency": "LTO",
                "issuance_type": "other",
                "issuance_no": item["issuance_no"],
                "title": item["title"],
                "date_issued": item["date_issued"],
                "source_url": source_url,
                "document_format": "pdf",
                "markdown_content": markdown_content[:20000],
                "scraped_at": datetime.utcnow().isoformat(),
            }

            _, status = await upsert_admin_issuance(record)
            if status == "new":
                added += 1
            elif status == "updated":
                updated += 1
            elif status == "failed":
                failed += 1

            if limit and (added + updated) >= limit:
                break

        except Exception as e:
            logger.error(f"[LTO] {source_url}: {e}")
            failed += 1

    return added, updated, failed


# ─────────────────────────────────────────────
# 통합 진입점
# ─────────────────────────────────────────────

async def crawl_admin_issuances(
    limit_per_source: Optional[int] = None,
    sources: Optional[List[str]] = None,
    years: Optional[List[int]] = None,
) -> None:
    """
    행정규칙 전체 수집.

    Args:
        limit_per_source: 소스별 최대 수집 건수 (None = 무제한)
        sources: ['og', 'bir', 'dole', 'sec', 'lto'] 중 선택. None = 전체
        years: BIR 수집 대상 연도 리스트. None = 현재연도 + 작년
    """
    run_all = sources is None
    started_at = datetime.utcnow().isoformat()
    total_added = total_updated = total_failed = 0

    tasks: List[Tuple[str, Any]] = []
    if run_all or "og"   in (sources or []):
        tasks.append(("OG-AO",  crawl_og_administrative_orders(limit_per_source)))
    if run_all or "bir"  in (sources or []):
        tasks.append(("BIR",    crawl_bir(limit_per_source, years=years)))
    if run_all or "dole" in (sources or []):
        tasks.append(("DOLE",   crawl_dole(limit_per_source)))
    if run_all or "sec"  in (sources or []):
        tasks.append(("SEC",    crawl_sec(limit_per_source)))
    if run_all or "lto"  in (sources or []):
        tasks.append(("LTO",    crawl_lto(limit_per_source)))

    for label, coro in tasks:
        logger.info(f"=== 행정규칙 수집: {label} ===")
        try:
            a, u, f = await coro
            total_added   += a
            total_updated += u
            total_failed  += f
            logger.info(f"[{label}] New: {a}, Updated: {u}, Failed: {f}")
        except Exception as e:
            logger.error(f"[{label}] 전체 실패: {e}")
            total_failed += 1

    finished_at = datetime.utcnow().isoformat()
    await log_crawl(
        "admin_issuances", None,
        "success" if total_added + total_updated > 0 else "failed",
        records_added=total_added,
        records_updated=total_updated,
        error_message=f"{total_failed} failed" if total_failed > 0 else None,
        started_at=started_at,
        finished_at=finished_at,
    )
    logger.info(f"=== 행정규칙 완료 — New: {total_added}, Updated: {total_updated}, Failed: {total_failed} ===")


if __name__ == "__main__":
    import sys
    from dotenv import load_dotenv
    load_dotenv()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

    limit = int(sys.argv[1]) if len(sys.argv) > 1 else None
    asyncio.run(crawl_admin_issuances(limit_per_source=limit))
