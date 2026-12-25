"""
LGU Ordinances Spider — 자치법규 수집

수집 대상 (BeautifulSoup으로 수집 가능한 소스):
  1.  Valenzuela City    — 폼 기반 검색 DB
  2.  Davao City         — HTML data-url 속성 기반 페이지네이션
  3.  Marikina City      — FDPP 포털 (단일 페이지, 연도별 accordion)
  4.  San Juan City      — LegITAS GET 페이지네이션 (?page=N)
  5.  General Santos     — SPLIS model.php GET API (연도 필터)
  6.  Iloilo Province    — Drupal 정적 HTML (1페이지, 연도 anchor)
  7.  Bacolod City       — WordPress 연도별 슬러그 페이지
  8.  Muntinlupa City    — WordPress 연도 범위 슬러그 페이지
  9.  Iligan City        — 정적 HTML 목록 (소량)
  10. Cagayan de Oro     — Joomla Phoca Download (?start=N 페이지네이션)
"""

import asyncio
import hashlib
import logging
import os
import re
import tempfile
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple

import httpx
from bs4 import BeautifulSoup

from parsers.docx_parser import auto_convert
from utils.http import fetch, download_file
from utils.ingest import upsert_lgu_ordinance, log_crawl

logger = logging.getLogger(__name__)


# ─── 공통 유틸 ─────────────────────────────────────────────────

def _parse_date(text: str) -> Optional[str]:
    formats = ["%B %d, %Y", "%b %d, %Y", "%m/%d/%Y", "%Y-%m-%d", "%B %Y"]
    clean = re.sub(r'\s+', ' ', text.strip())
    for fmt in formats:
        try:
            return datetime.strptime(clean, fmt).strftime("%Y-%m-%d")
        except ValueError:
            continue
    m = re.search(r'\b(\d{4})\b', clean)
    return f"{m.group(1)}-01-01" if m else None


def _real_link(href: Optional[str]) -> str:
    """문서를 가리키지 않는 href('#', 'javascript:')는 링크 없음으로 본다."""
    href = (href or "").strip()
    return "" if href.startswith("#") or href.lower().startswith("javascript:") else href


def _item_url(base_url: str, ordinance_no: Optional[str], title: str) -> str:
    """링크 없는 항목의 source_url (upsert 키). 목록 순서나 페이지가 바뀌어도 같아야 한다."""
    key = "|".join(" ".join((part or "").split()) for part in (ordinance_no, title))
    return f"{base_url}#item-{hashlib.sha256(key.encode()).hexdigest()[:16]}"


async def _download_and_convert(url: str) -> Optional[str]:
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


# ─────────────────────────────────────────────
# 1. Valenzuela City
# ─────────────────────────────────────────────
# URL: https://online.valenzuela.gov.ph/cgi-bin/cgiip.exe/WService=ValenzuelaWebBroker/ordsres.html
# 폼 POST로 모든 ordinance 목록 조회 가능

VALENZUELA_URL = (
    "https://online.valenzuela.gov.ph/cgi-bin/cgiip.exe"
    "/WService=ValenzuelaWebBroker/ordsres.html"
)


async def crawl_valenzuela(limit: Optional[int] = None) -> Tuple[int, int, int]:
    added = updated = failed = 0
    logger.info("[Valenzuela] Fetching ordinances list...")

    try:
        async with httpx.AsyncClient(follow_redirects=True, timeout=30) as client:
            # 빈 키워드 POST → 전체 목록 반환
            resp = await client.post(
                VALENZUELA_URL,
                data={"keyword": "", "doctype": "O", "Submit": "Search"},
                headers={
                    "User-Agent": (
                        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                        "AppleWebKit/537.36 (KHTML, like Gecko) "
                        "Chrome/124.0.0.0 Safari/537.36"
                    ),
                    "Content-Type": "application/x-www-form-urlencoded",
                },
            )
            resp.raise_for_status()
            html = resp.text
    except Exception as e:
        logger.error(f"[Valenzuela] fetch failed: {e}")
        return 0, 0, 1

    soup = BeautifulSoup(html, "lxml")

    # 결과는 div#legDiv 안의 테이블에 있음 (폼 제출 후 결과 영역)
    result_div = soup.find(id="legDiv") or soup.find(id="legResultsDiv") or soup
    rows = result_div.find_all("tr")

    for row in rows:
        cells = row.find_all("td")
        if len(cells) < 2:
            continue

        ordinance_no = cells[0].get_text(strip=True)
        title_cell   = cells[1]
        title        = title_cell.get_text(strip=True)
        date_text    = cells[2].get_text(strip=True) if len(cells) > 2 else ""

        if not ordinance_no or not title or len(title) < 5:
            continue
        if not re.search(r'\d', ordinance_no):
            continue

        date_enacted = _parse_date(date_text) if date_text else None

        # 상세 링크 — 없으면 ordinance_no 기반 고유 URL 생성
        detail_link = title_cell.find("a", href=True)
        if detail_link and _real_link(detail_link["href"]):
            source_url = detail_link["href"]
            if not source_url.startswith("http"):
                source_url = "https://online.valenzuela.gov.ph" + source_url
        else:
            # 고유 source_url: 번호 기반 (upsert conflict key)
            source_url = f"{VALENZUELA_URL}?ord={re.sub(r'[^A-Za-z0-9]', '_', ordinance_no)}"

        try:
            record: Dict[str, Any] = {
                "lgu_name":     "Valenzuela City",
                "lgu_type":     "city",
                "region":       "NCR",
                "province":     None,
                "ordinance_no": ordinance_no,
                "title":        title,
                "date_enacted": date_enacted,
                "source_url":   source_url,
                "document_format": "html",
                "scraped_at":   datetime.utcnow().isoformat(),
            }
            _, status = await upsert_lgu_ordinance(record)
            if status == "new":
                added += 1
            elif status == "updated":
                updated += 1
            elif status == "failed":
                failed += 1

            if limit and (added + updated) >= limit:
                break
        except Exception as e:
            logger.error(f"[Valenzuela] {ordinance_no}: {e}")
            failed += 1

    logger.info(f"[Valenzuela] New: {added}, Updated: {updated}, Failed: {failed}")
    return added, updated, failed


# ─────────────────────────────────────────────
# 2. Davao City
# ─────────────────────────────────────────────
# URL: https://ordinances.davaocity.gov.ph/?page=N
# data-url 속성에 PDF 링크 포함

DAVAO_BASE = "https://ordinances.davaocity.gov.ph"


async def crawl_davao(limit: Optional[int] = None) -> Tuple[int, int, int]:
    added = updated = failed = 0
    page = 1

    while True:
        url = f"{DAVAO_BASE}/" if page == 1 else f"{DAVAO_BASE}/?page={page}"
        logger.info(f"[Davao] page {page}: {url}")

        try:
            html = await fetch(url)
        except Exception as e:
            logger.error(f"[Davao] fetch failed page {page}: {e}")
            break

        soup = BeautifulSoup(html, "lxml")

        # data-url 속성을 가진 요소 추출 (PDF 직접 링크)
        items = soup.find_all(attrs={"data-url": True})
        if not items:
            # 테이블 행에서도 시도
            items = soup.find_all("tr")

        if not items:
            break

        batch_count = 0
        for item in items:
            # data-url 속성에서 PDF URL 추출
            pdf_url = _real_link(item.get("data-url"))
            if pdf_url and not pdf_url.startswith("http"):
                pdf_url = DAVAO_BASE + "/" + pdf_url.lstrip("/")

            # 제목/번호 추출
            cells = item.find_all("td") if item.name == "tr" else []
            if cells:
                ordinance_no = cells[0].get_text(strip=True) if len(cells) > 0 else None
                title        = cells[1].get_text(strip=True) if len(cells) > 1 else None
            else:
                text_content = item.get_text(separator=" ", strip=True)
                ord_match    = re.search(r'(\d{4}-\d{2,4}|\d{3,4}-\d{2,4})', text_content)
                ordinance_no = ord_match.group(1) if ord_match else None
                title        = text_content[:300] if text_content else None

            if not title or len(title) < 5:
                continue

            source_url = pdf_url or _item_url(f"{DAVAO_BASE}/", ordinance_no, title)

            try:
                markdown_content: Optional[str] = None
                if pdf_url and pdf_url.endswith(".pdf"):
                    markdown_content = await _download_and_convert(pdf_url)

                record: Dict[str, Any] = {
                    "lgu_name":        "Davao City",
                    "lgu_type":        "city",
                    "region":          "Region XI",
                    "province":        "Davao del Sur",
                    "ordinance_no":    ordinance_no,
                    "title":           title[:500],
                    "source_url":      source_url,
                    "document_format": "pdf" if pdf_url else "html",
                    "markdown_content": markdown_content,
                    "scraped_at":      datetime.utcnow().isoformat(),
                }
                _, status = await upsert_lgu_ordinance(record)
                if status == "new":
                    added += 1
                    batch_count += 1
                elif status == "updated":
                    updated += 1
                    batch_count += 1
                elif status == "failed":
                    failed += 1

                if limit and (added + updated) >= limit:
                    return added, updated, failed

            except Exception as e:
                logger.error(f"[Davao] {ordinance_no}: {e}")
                failed += 1

        if batch_count == 0:
            break  # 새 항목 없으면 종료

        page += 1

    logger.info(f"[Davao] New: {added}, Updated: {updated}, Failed: {failed}")
    return added, updated, failed


# ─────────────────────────────────────────────
# 3. Marikina City (FDPP Portal)
# ─────────────────────────────────────────────
# URL: https://fdpp.marikina.gov.ph/city-ordinance
# 단일 페이지, 연도별 accordion, data-url 속성

MARIKINA_URL = "https://fdpp.marikina.gov.ph/city-ordinance"


async def crawl_marikina(limit: Optional[int] = None) -> Tuple[int, int, int]:
    added = updated = failed = 0
    logger.info(f"[Marikina] Fetching: {MARIKINA_URL}")

    try:
        html = await fetch(MARIKINA_URL)
    except Exception as e:
        logger.error(f"[Marikina] fetch failed: {e}")
        return 0, 0, 1

    soup = BeautifulSoup(html, "lxml")

    # Marikina FDPP: <a class="view-ordinance open-pdf" data-url="..." data-title="...">
    pdf_elements = soup.select("a.view-ordinance")

    # 폴백: data-url 속성이 있는 모든 요소
    if not pdf_elements:
        pdf_elements = soup.find_all(attrs={"data-url": True})

    # 폴백: href에 .pdf 포함
    if not pdf_elements:
        pdf_elements = [a for a in soup.find_all("a", href=True)
                        if re.search(r"\.pdf", a.get("href", ""), re.I)]

    for el in pdf_elements:
        pdf_url = _real_link(el.get("data-url")) or _real_link(el.get("href"))
        if pdf_url and not pdf_url.startswith("http"):
            pdf_url = "https://fdpp.marikina.gov.ph/" + pdf_url.lstrip("/")

        # data-title 속성 우선, 없으면 내부 텍스트에서 추출
        title = el.get("data-title", "")
        if not title:
            parent = el.find_parent("div") or el.find_parent("li") or el
            title  = parent.get_text(separator=" ", strip=True)
        title = re.sub(r'\s+', ' ', title).strip()[:400]

        if not title or len(title) < 5:
            continue

        ord_match    = re.search(r'(?:Ordinance|Ord\.?)\s*(?:No\.?)?\s*([\d\-]+)', title, re.I)
        ordinance_no = f"Ord. {ord_match.group(1)}" if ord_match else None

        date_match   = re.search(r'(\w+ \d{1,2},\s*\d{4}|\d{4})', title)
        date_enacted = _parse_date(date_match.group(1)) if date_match else None

        source_url = pdf_url or _item_url(MARIKINA_URL, ordinance_no, title)

        try:
            markdown_content: Optional[str] = None
            if pdf_url:
                markdown_content = await _download_and_convert(pdf_url)

            record: Dict[str, Any] = {
                "lgu_name":        "Marikina City",
                "lgu_type":        "city",
                "region":          "NCR",
                "province":        None,
                "ordinance_no":    ordinance_no,
                "title":           title,
                "date_enacted":    date_enacted,
                "source_url":      source_url,
                "document_format": "pdf" if pdf_url else "html",
                "markdown_content": markdown_content,
                "scraped_at":      datetime.utcnow().isoformat(),
            }
            _, status = await upsert_lgu_ordinance(record)
            if status == "new":
                added += 1
            elif status == "updated":
                updated += 1
            elif status == "failed":
                failed += 1

            if limit and (added + updated) >= limit:
                break

        except Exception as e:
            logger.error(f"[Marikina] {ordinance_no}: {e}")
            failed += 1

    logger.info(f"[Marikina] New: {added}, Updated: {updated}, Failed: {failed}")
    return added, updated, failed


# ─────────────────────────────────────────────
# 4. San Juan City (LegITAS)
# ─────────────────────────────────────────────
# URL: https://sanjuancity.gov.ph/legitas-web-ordinance?page=N

SAN_JUAN_BASE = "https://sanjuancity.gov.ph/legitas-web-ordinance"


async def crawl_san_juan(limit: Optional[int] = None) -> Tuple[int, int, int]:
    added = updated = failed = 0
    page = 1

    while True:
        url = f"{SAN_JUAN_BASE}?page={page}"
        logger.info(f"[San Juan] page {page}: {url}")

        try:
            html = await fetch(url)
        except Exception as e:
            logger.error(f"[San Juan] fetch failed page {page}: {e}")
            break

        soup = BeautifulSoup(html, "lxml")
        # San Juan: tbody 없이 직접 tr 사용 → select("table tbody tr") 대신 find_all("tr")
        rows = soup.find_all("tr")
        data_rows = [r for r in rows if len(r.find_all("td")) >= 2]
        if not data_rows:
            break

        batch_count = 0
        for row in data_rows:
            cells = row.find_all("td")
            ordinance_no = cells[0].get_text(strip=True).lstrip("#").strip()
            title        = cells[1].get_text(strip=True)
            if not title or len(title) < 5:
                continue

            # PDF: button[value]에 파일명 포함
            btn = row.find("button", value=True)
            pdf_link = row.find("a", href=True)
            if btn and btn.get("value", "").strip():
                fname = btn["value"].strip()
                source_url = (
                    f"https://sanjuancity.gov.ph/SP_public/LegitasWebStorage/CityOrdinances/{fname}"
                    if not fname.startswith("http") else fname
                )
            elif pdf_link and _real_link(pdf_link["href"]):
                href = pdf_link["href"]
                source_url = href if href.startswith("http") else "https://sanjuancity.gov.ph" + href
            elif re.search(r'\d', ordinance_no):
                source_url = f"{SAN_JUAN_BASE}?page={page}&ref={re.sub(r'[^A-Za-z0-9]', '_', ordinance_no)}"
            else:
                source_url = _item_url(SAN_JUAN_BASE, ordinance_no, title)

            try:
                record: Dict[str, Any] = {
                    "lgu_name":        "San Juan City",
                    "lgu_type":        "city",
                    "region":          "NCR",
                    "province":        None,
                    "ordinance_no":    ordinance_no,
                    "title":           title[:500],
                    "source_url":      source_url,
                    "document_format": "html",
                    "scraped_at":      datetime.utcnow().isoformat(),
                }
                _, status = await upsert_lgu_ordinance(record)
                if status == "new":
                    added += 1
                    batch_count += 1
                elif status == "updated":
                    updated += 1
                    batch_count += 1
                elif status == "failed":
                    failed += 1

                if limit and (added + updated) >= limit:
                    logger.info(f"[San Juan] New: {added}, Updated: {updated}, Failed: {failed}")
                    return added, updated, failed
            except Exception as e:
                logger.error(f"[San Juan] {ordinance_no}: {e}")
                failed += 1

        if batch_count == 0:
            break
        page += 1

    logger.info(f"[San Juan] New: {added}, Updated: {updated}, Failed: {failed}")
    return added, updated, failed


# ─────────────────────────────────────────────
# 5. General Santos City (SPLIS API)
# ─────────────────────────────────────────────
# API: http://splis.gensantos.gov.ph/model.php?TranType=Ordinance&Year=YYYY

GENSANTOS_API = "http://splis.gensantos.gov.ph/model.php"
GENSANTOS_PDF_BASE = "http://splis.gensantos.gov.ph/doc/"


async def crawl_gensantos(limit: Optional[int] = None) -> Tuple[int, int, int]:
    added = updated = failed = 0
    years = list(range(2020, datetime.utcnow().year + 1))

    async with httpx.AsyncClient(follow_redirects=True, timeout=30) as client:
        for year in years:
            logger.info(f"[GenSantos] year {year}")
            try:
                resp = await client.get(
                    GENSANTOS_API,
                    params={"TranType": "Ordinance", "Year": str(year), "Title": "", "Num": "", "ControlNo": ""},
                    headers={
                        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
                        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                        "Referer": "http://splis.gensantos.gov.ph/",
                    },
                )
                resp.raise_for_status()
                html = resp.text
                if not html or len(html.strip()) < 50:
                    logger.warning(f"[GenSantos] year {year}: empty response, skipping")
                    continue
            except Exception as e:
                logger.warning(f"[GenSantos] year {year} fetch failed (API may be down): {e}")
                continue

            soup = BeautifulSoup(html, "lxml")
            rows = soup.find_all("tr")

            for row in rows:
                cells = row.find_all("td")
                if len(cells) < 2:
                    continue

                ordinance_no = cells[0].get_text(strip=True)
                title        = cells[1].get_text(strip=True) if len(cells) > 1 else ""
                if not title or len(title) < 5:
                    continue
                if not re.search(r'\d', ordinance_no):
                    continue

                # PDF 링크
                pdf_link = row.find("a", href=True)
                if pdf_link and _real_link(pdf_link["href"]):
                    href = pdf_link["href"]
                    source_url = href if href.startswith("http") else GENSANTOS_PDF_BASE + href.lstrip("/")
                else:
                    source_url = _item_url(f"{GENSANTOS_API}?TranType=Ordinance&Year={year}", ordinance_no, title)

                date_enacted = f"{year}-01-01"

                try:
                    record: Dict[str, Any] = {
                        "lgu_name":        "General Santos City",
                        "lgu_type":        "city",
                        "region":          "Region XII",
                        "province":        "South Cotabato",
                        "ordinance_no":    ordinance_no,
                        "title":           title[:500],
                        "date_enacted":    date_enacted,
                        "source_url":      source_url,
                        "document_format": "pdf" if source_url.endswith(".pdf") else "html",
                        "scraped_at":      datetime.utcnow().isoformat(),
                    }
                    _, status = await upsert_lgu_ordinance(record)
                    if status == "new":
                        added += 1
                    elif status == "updated":
                        updated += 1
                    elif status == "failed":
                        failed += 1

                    if limit and (added + updated) >= limit:
                        logger.info(f"[GenSantos] New: {added}, Updated: {updated}, Failed: {failed}")
                        return added, updated, failed
                except Exception as e:
                    logger.error(f"[GenSantos] {ordinance_no}: {e}")
                    failed += 1

    logger.info(f"[GenSantos] New: {added}, Updated: {updated}, Failed: {failed}")
    return added, updated, failed


# ─────────────────────────────────────────────
# 6. Iloilo Province (Drupal 정적 HTML)
# ─────────────────────────────────────────────
# URL: https://iloilo.gov.ph/en/sangguniang-panlalawigan-ordinances

ILOILO_URL = "https://iloilo.gov.ph/en/sangguniang-panlalawigan-ordinances"


async def crawl_iloilo_province(limit: Optional[int] = None) -> Tuple[int, int, int]:
    added = updated = failed = 0
    logger.info(f"[Iloilo Province] Fetching: {ILOILO_URL}")

    try:
        html = await fetch(ILOILO_URL)
    except Exception as e:
        logger.error(f"[Iloilo Province] fetch failed: {e}")
        return 0, 0, 1

    soup = BeautifulSoup(html, "lxml")
    rows = soup.find_all("tr")

    for row in rows:
        cells = row.find_all("td")
        # Iloilo Drupal: 4컬럼 — [Resolution No.] [Ordinance No.] [Title] [Link]
        if len(cells) < 3:
            continue

        ordinance_no = cells[1].get_text(strip=True) if len(cells) > 1 else None
        title        = cells[2].get_text(strip=True) if len(cells) > 2 else None
        if not title or len(title) < 5:
            continue

        # Google Drive 링크 (cells[3])
        pdf_link = cells[3].find("a", href=True) if len(cells) > 3 else row.find("a", href=True)
        source_url = _real_link(pdf_link["href"]) if pdf_link else ""

        # 고유 source_url 보장: Google Drive 링크 없으면 ordinance_no(없으면 제목) 기반 생성
        if not source_url or source_url == ILOILO_URL:
            if re.search(r'\d', ordinance_no or ""):
                source_url = f"{ILOILO_URL}#{re.sub(r'[^A-Za-z0-9]', '_', ordinance_no)}"
            else:
                source_url = _item_url(ILOILO_URL, ordinance_no, title)

        # 연도 추출
        year_match = re.search(r'\b(20\d{2})\b', ordinance_no or "")
        date_enacted = f"{year_match.group(1)}-01-01" if year_match else None

        try:
            record: Dict[str, Any] = {
                "lgu_name":        "Iloilo Province",
                "lgu_type":        "province",
                "region":          "Region VI",
                "province":        "Iloilo",
                "ordinance_no":    ordinance_no,
                "title":           title[:500],
                "date_enacted":    date_enacted,
                "source_url":      source_url,
                "document_format": "pdf" if source_url and ".pdf" in source_url.lower() else "html",
                "scraped_at":      datetime.utcnow().isoformat(),
            }
            _, status = await upsert_lgu_ordinance(record)
            if status == "new":
                added += 1
            elif status == "updated":
                updated += 1
            elif status == "failed":
                failed += 1

            if limit and (added + updated) >= limit:
                break
        except Exception as e:
            logger.error(f"[Iloilo Province] {ordinance_no}: {e}")
            failed += 1

    logger.info(f"[Iloilo Province] New: {added}, Updated: {updated}, Failed: {failed}")
    return added, updated, failed


# ─────────────────────────────────────────────
# 7. Bacolod City (WordPress 연도별 페이지)
# ─────────────────────────────────────────────

BACOLOD_YEAR_SLUGS = {
    2024: "https://bacolodcity.gov.ph/2024-city-ordinance/",
    2025: "https://bacolodcity.gov.ph/2025-city-ordinance/",
    2023: "https://bacolodcity.gov.ph/2023-city-ordinance/",
    2022: "https://bacolodcity.gov.ph/2022-city-ordinance-981-995/",
    2021: "https://bacolodcity.gov.ph/2021-city-ordinance/",
}


def bacolod_year_urls(today_year: Optional[int] = None) -> Dict[int, str]:
    """고정 목록에 없는 새해는 {year}-city-ordinance/ 규칙으로 추정한다.
    없는 페이지는 fetch 실패로 건너뛴다."""
    current = today_year or datetime.utcnow().year
    urls = dict(BACOLOD_YEAR_SLUGS)
    for year in range(max(BACOLOD_YEAR_SLUGS) + 1, current + 1):
        urls.setdefault(year, f"https://bacolodcity.gov.ph/{year}-city-ordinance/")
    return urls


async def crawl_bacolod(limit: Optional[int] = None) -> Tuple[int, int, int]:
    added = updated = failed = 0

    for year, url in bacolod_year_urls().items():
        logger.info(f"[Bacolod] year {year}: {url}")
        try:
            html = await fetch(url)
        except Exception as e:
            logger.error(f"[Bacolod] fetch failed year {year}: {e}")
            continue

        soup = BeautifulSoup(html, "lxml")

        # Bacolod: div.ordinance-entry > h3 > a (제목), p > a (PDF 링크)
        # 폴백: entry-content 영역에서 CO- 패턴 PDF 링크 직접 추출
        entries = soup.select("div.ordinance-entry, div.entry-ordinance")

        if entries:
            # ordinance-entry 구조
            for entry in entries:
                h3 = entry.find("h3")
                title_link = h3.find("a") if h3 else None
                title = title_link.get_text(strip=True) if title_link else (
                    h3.get_text(strip=True) if h3 else ""
                )
                # PDF 링크: p > a[href$=.pdf] 또는 .download-link
                pdf_link = entry.find("a", href=re.compile(r'\.pdf|CO-\d+', re.I))
                if not pdf_link:
                    pdf_link = entry.find("a", class_="download-link")
                href = pdf_link["href"] if pdf_link else (
                    title_link["href"] if title_link else ""
                )
                if not href or not title or len(title) < 5:
                    continue
                if not _real_link(href):
                    source_url = _item_url(url, None, title)
                else:
                    source_url = href if href.startswith("http") else "https://bacolodcity.gov.ph" + href
                ord_match    = re.search(r'(CO-\d+|\d{4}-\d+)', title + " " + href, re.I)
                ordinance_no = ord_match.group(1) if ord_match else None
                date_enacted = f"{year}-01-01"
                try:
                    record: Dict[str, Any] = {
                        "lgu_name": "Bacolod City", "lgu_type": "city",
                        "region": "Region VI", "province": "Negros Occidental",
                        "ordinance_no": ordinance_no, "title": title[:500],
                        "date_enacted": date_enacted, "source_url": source_url,
                        "document_format": "pdf" if href.lower().endswith(".pdf") else "html",
                        "scraped_at": datetime.utcnow().isoformat(),
                    }
                    _, status = await upsert_lgu_ordinance(record)
                    if status == "new": added += 1
                    elif status == "updated": updated += 1
                    elif status == "failed": failed += 1
                    if limit and (added + updated) >= limit:
                        logger.info(f"[Bacolod] New: {added}, Updated: {updated}, Failed: {failed}")
                        return added, updated, failed
                except Exception as e:
                    logger.error(f"[Bacolod] {title[:50]}: {e}")
                    failed += 1
            continue  # next year

        # ordinance-entry 없을 경우: entry-content 영역에서 PDF/ordinance 링크 추출
        content = soup.find(class_=re.compile(r'entry-content|post-content'))
        if not content:
            content = soup

        items = content.find_all("a", href=True)
        for link in items:
            href  = link["href"]
            title = link.get_text(strip=True)
            # CO-XXXX 패턴 or .pdf href만 통과
            if not (re.search(r'CO-\d+|city.ordinance', href, re.I) or
                    href.lower().endswith(".pdf") or
                    re.search(r'ordinance|CO-\d+', title, re.I)):
                continue
            if not title or len(title) < 5:
                title = re.sub(r'.*/', '', href).replace('.pdf', '').replace('-', ' ')
            if len(title) < 3:
                continue

            if not _real_link(href):
                source_url = _item_url(url, None, title)
            else:
                source_url = href if href.startswith("http") else "https://bacolodcity.gov.ph" + href

            ord_match    = re.search(r'(CO-\d+|\d{4}-\d+)', title + " " + href, re.I)
            ordinance_no = ord_match.group(1) if ord_match else None
            date_enacted = f"{year}-01-01"

            try:
                record: Dict[str, Any] = {
                    "lgu_name":        "Bacolod City",
                    "lgu_type":        "city",
                    "region":          "Region VI",
                    "province":        "Negros Occidental",
                    "ordinance_no":    ordinance_no,
                    "title":           title[:500],
                    "date_enacted":    date_enacted,
                    "source_url":      source_url,
                    "document_format": "pdf" if href.lower().endswith(".pdf") else "html",
                    "scraped_at":      datetime.utcnow().isoformat(),
                }
                _, status = await upsert_lgu_ordinance(record)
                if status == "new":
                    added += 1
                elif status == "updated":
                    updated += 1
                elif status == "failed":
                    failed += 1

                if limit and (added + updated) >= limit:
                    logger.info(f"[Bacolod] New: {added}, Updated: {updated}, Failed: {failed}")
                    return added, updated, failed
            except Exception as e:
                logger.error(f"[Bacolod] {title[:50]}: {e}")
                failed += 1

    logger.info(f"[Bacolod] New: {added}, Updated: {updated}, Failed: {failed}")
    return added, updated, failed


# ─────────────────────────────────────────────
# 8. Muntinlupa City (WordPress 연도 범위 페이지)
# ─────────────────────────────────────────────

MUNTINLUPA_PAGES = [
    "https://muntinlupacity.gov.ph/city-ordinances-2022-001-to-2023-144/",
    "https://muntinlupacity.gov.ph/city-ordinances-03-078-to-06-091/",
    "https://muntinlupacity.gov.ph/city-ordinances-2024/",
    "https://muntinlupacity.gov.ph/city-ordinances-2025/",
    "https://muntinlupacity.gov.ph/city-ordinances/",
]


def muntinlupa_pages(today_year: Optional[int] = None) -> List[str]:
    """고정 목록 뒤에 2026년부터 올해까지 city-ordinances-{year}/ 주소를 더한다."""
    current = today_year or datetime.utcnow().year
    pages = list(MUNTINLUPA_PAGES)
    for year in range(2026, current + 1):
        url = f"https://muntinlupacity.gov.ph/city-ordinances-{year}/"
        if url not in pages:
            pages.append(url)
    return pages


async def crawl_muntinlupa(limit: Optional[int] = None) -> Tuple[int, int, int]:
    added = updated = failed = 0

    for page_url in muntinlupa_pages():
        logger.info(f"[Muntinlupa] Fetching: {page_url}")
        try:
            html = await fetch(page_url)
        except Exception as e:
            logger.warning(f"[Muntinlupa] fetch failed {page_url}: {e}")
            continue

        soup = BeautifulSoup(html, "lxml")
        # Muntinlupa: <p><a href="...pdf"><strong>Ordinance No. XXXX-YYY</strong></a><br>Title:...</p>
        # wp-content/uploads URL을 가진 PDF 링크를 직접 추출
        content = soup.find(class_=re.compile(r'entry-content|post-content'))
        if not content:
            content = soup

        # wp-content/uploads PDF 링크 우선 수집
        pdf_links = [a for a in content.find_all("a", href=True)
                     if "wp-content" in a.get("href", "") and ".pdf" in a.get("href", "").lower()]

        # 폴백: 일반 링크 필터
        if not pdf_links:
            pdf_links = [a for a in content.find_all("a", href=True)
                         if a.get("href", "").lower().endswith(".pdf") or
                            re.search(r'ordinance|ord\.?\s*no', a.get_text(), re.I)]

        for link in pdf_links:
            href  = link["href"]
            # 제목: <strong> 내부 텍스트 우선, 없으면 링크 텍스트
            strong = link.find("strong")
            if strong:
                title = strong.get_text(strip=True)
            else:
                title = link.get_text(strip=True)
            # 제목이 짧으면 부모 <p> 텍스트에서 추출
            if not title or len(title) < 5:
                parent_p = link.find_parent("p")
                if parent_p:
                    full_text = parent_p.get_text(separator=" ", strip=True)
                    title = full_text[:200]
            if not title or len(title) < 5:
                continue

            if not _real_link(href):
                source_url = _item_url(page_url, None, title)
            else:
                source_url = href if href.startswith("http") else "https://muntinlupacity.gov.ph" + href

            ord_match    = re.search(r'(\d{4}-\d{3,4}|\d{2}-\d{3,4})', title + " " + href)
            ordinance_no = ord_match.group(1) if ord_match else None

            year_match   = re.search(r'20(\d{2})', ordinance_no or title or "")
            date_enacted = f"20{year_match.group(1)}-01-01" if year_match else None

            try:
                record: Dict[str, Any] = {
                    "lgu_name":        "Muntinlupa City",
                    "lgu_type":        "city",
                    "region":          "NCR",
                    "province":        None,
                    "ordinance_no":    ordinance_no,
                    "title":           title[:500],
                    "date_enacted":    date_enacted,
                    "source_url":      source_url,
                    "document_format": "pdf" if href.lower().endswith(".pdf") else "html",
                    "scraped_at":      datetime.utcnow().isoformat(),
                }
                _, status = await upsert_lgu_ordinance(record)
                if status == "new":
                    added += 1
                elif status == "updated":
                    updated += 1
                elif status == "failed":
                    failed += 1

                if limit and (added + updated) >= limit:
                    logger.info(f"[Muntinlupa] New: {added}, Updated: {updated}, Failed: {failed}")
                    return added, updated, failed
            except Exception as e:
                logger.error(f"[Muntinlupa] {title[:50]}: {e}")
                failed += 1

    logger.info(f"[Muntinlupa] New: {added}, Updated: {updated}, Failed: {failed}")
    return added, updated, failed


# ─────────────────────────────────────────────
# 9. Iligan City (정적 HTML)
# ─────────────────────────────────────────────

ILIGAN_URL = "https://www.iligan.gov.ph/transparency/cityordinace"


async def crawl_iligan(limit: Optional[int] = None) -> Tuple[int, int, int]:
    added = updated = failed = 0
    logger.info(f"[Iligan] Fetching: {ILIGAN_URL}")

    try:
        html = await fetch(ILIGAN_URL)
    except Exception as e:
        logger.error(f"[Iligan] fetch failed: {e}")
        return 0, 0, 1

    soup = BeautifulSoup(html, "lxml")

    # PDF 링크 및 인접 텍스트 추출
    links = soup.find_all("a", href=True)
    pdf_links = [a for a in links if re.search(r'\.pdf|ordinance', a["href"], re.I)]

    for link in pdf_links:
        href       = link["href"]
        title      = link.get_text(strip=True)
        if not title:
            parent = link.find_parent("li") or link.find_parent("td") or link.find_parent("div")
            title  = parent.get_text(separator=" ", strip=True)[:300] if parent else href

        if len(title) < 5:
            continue

        if not _real_link(href):
            source_url = _item_url(ILIGAN_URL, None, title)
        else:
            source_url = href if href.startswith("http") else "https://www.iligan.gov.ph" + href

        ord_match    = re.search(r'(\d{4}-\d+|\d{3,4})', title)
        ordinance_no = ord_match.group(1) if ord_match else None

        year_match   = re.search(r'\b(20\d{2})\b', title + " " + href)
        date_enacted = f"{year_match.group(1)}-01-01" if year_match else None

        try:
            record: Dict[str, Any] = {
                "lgu_name":        "Iligan City",
                "lgu_type":        "city",
                "region":          "Region X",
                "province":        "Lanao del Norte",
                "ordinance_no":    ordinance_no,
                "title":           title[:500],
                "date_enacted":    date_enacted,
                "source_url":      source_url,
                "document_format": "pdf" if href.lower().endswith(".pdf") else "html",
                "scraped_at":      datetime.utcnow().isoformat(),
            }
            _, status = await upsert_lgu_ordinance(record)
            if status == "new":
                added += 1
            elif status == "updated":
                updated += 1
            elif status == "failed":
                failed += 1

            if limit and (added + updated) >= limit:
                break
        except Exception as e:
            logger.error(f"[Iligan] {title[:50]}: {e}")
            failed += 1

    logger.info(f"[Iligan] New: {added}, Updated: {updated}, Failed: {failed}")
    return added, updated, failed


# ─────────────────────────────────────────────
# 10. Cagayan de Oro City (Joomla Phoca Download)
# ─────────────────────────────────────────────
# URL: https://www.cagayandeoro.gov.ph/index.php/resources/executive-orders.html
# 페이지네이션: ?start=0, ?start=5, ?start=10 ...
# 문서 링크: .phoca-download a[href]

CDO_BASE = "https://www.cagayandeoro.gov.ph"
CDO_PAGES = [
    f"{CDO_BASE}/index.php/resources/executive-orders.html",
    f"{CDO_BASE}/index.php/issuances.html",
]
CDO_PAGE_SIZE = 20   # Joomla 기본 표시 수


async def _cdo_fetch_page(client: httpx.AsyncClient, base_url: str, start: int) -> str:
    sep = "&" if "?" in base_url else "?"
    url = f"{base_url}{sep}start={start}&limit={CDO_PAGE_SIZE}"
    resp = await client.get(url, headers={"User-Agent": "Mozilla/5.0 (compatible; PHLawBot/1.0)"})
    resp.raise_for_status()
    return resp.text


async def crawl_cdo(limit: Optional[int] = None) -> Tuple[int, int, int]:
    added = updated = failed = 0

    async with httpx.AsyncClient(follow_redirects=True, timeout=30) as client:
        for base_url in CDO_PAGES:
            logger.info(f"[CDO] Fetching: {base_url}")
            start = 0

            while True:
                try:
                    html = await _cdo_fetch_page(client, base_url, start)
                except Exception as e:
                    logger.error(f"[CDO] fetch failed start={start}: {e}")
                    break

                soup = BeautifulSoup(html, "lxml")

                # Joomla Phoca Download 구조: div.pd-filebox 사용
                # 각 filebox에: .pd-float a (제목), .pd-button-preview a (PDF 직접 링크)
                items = soup.select("div.pd-filebox")

                # 폴백: .phoca-download 또는 .pd-item 클래스
                if not items:
                    items = soup.select(".phoca-download, .pd-item")

                if not items:
                    break

                batch_count = 0
                for item in items:
                    # 제목 링크: .pd-float a → .pd-filename a
                    title_link = item.select_one(".pd-float a, .pd-filename a")
                    title = title_link.get_text(strip=True) if title_link else ""
                    title = re.sub(r'\s+', ' ', title).strip()

                    # PDF 링크: .pd-button-preview a (직접 PDF URL)
                    pdf_link = item.select_one(".pd-button-preview a, .pd-buttons a")
                    pdf_href = _real_link(pdf_link.get("href")) if pdf_link else ""

                    # source_url: download= 링크(고유 ID) 우선, 없으면 PDF 링크
                    dl_link = item.select_one("a[href*='download=']")
                    dl_href = _real_link(dl_link.get("href")) if dl_link else ""

                    href = dl_href or pdf_href
                    if not href:
                        continue
                    source_url = href if href.startswith("http") else CDO_BASE + href

                    # PDF 직접 URL
                    pdf_url = (pdf_href if pdf_href.startswith("http") else CDO_BASE + pdf_href) if pdf_href else None

                    if not title or len(title) < 5:
                        continue

                    # 조례/EO 번호 추출
                    ord_match    = re.search(r'(CDO[-\s]?ORD[-\s]?\d+[-\s]?\d+|EO[-\s]?\d+|Ord\.?\s*\d+)', title, re.I)
                    ordinance_no = ord_match.group(1) if ord_match else None

                    # 연도 추출
                    year_match   = re.search(r'\b(20\d{2}|19\d{2})\b', title + " " + href)
                    date_enacted = f"{year_match.group(1)}-01-01" if year_match else None

                    try:
                        record: Dict[str, Any] = {
                            "lgu_name":        "Cagayan de Oro City",
                            "lgu_type":        "city",
                            "region":          "Region X",
                            "province":        "Misamis Oriental",
                            "ordinance_no":    ordinance_no,
                            "title":           title[:500],
                            "date_enacted":    date_enacted,
                            "source_url":      source_url,
                            "document_format": "pdf" if pdf_url else "html",
                            "scraped_at":      datetime.utcnow().isoformat(),
                        }
                        _, status = await upsert_lgu_ordinance(record)
                        if status == "new":
                            added += 1
                            batch_count += 1
                        elif status == "updated":
                            updated += 1
                            batch_count += 1
                        elif status == "failed":
                            failed += 1

                        if limit and (added + updated) >= limit:
                            logger.info(f"[CDO] New: {added}, Updated: {updated}, Failed: {failed}")
                            return added, updated, failed
                    except Exception as e:
                        logger.error(f"[CDO] {title[:50]}: {e}")
                        failed += 1

                if batch_count == 0 or len(items) < CDO_PAGE_SIZE:
                    break   # 마지막 페이지
                start += CDO_PAGE_SIZE

    logger.info(f"[CDO] New: {added}, Updated: {updated}, Failed: {failed}")
    return added, updated, failed


# ─────────────────────────────────────────────
# 11. Quezon City — Blogger API (JSON)
# ─────────────────────────────────────────────
# 소스: https://qclegislation.blogspot.com
# Blogger Atom JSON API 사용 — HTML 스크레이핑보다 안정적

QC_BLOGGER_API = (
    "https://qclegislation.blogspot.com/feeds/posts/default"
    "?start-index={start}&max-results=50&alt=json"
)


async def crawl_quezon_city(limit: Optional[int] = None) -> Tuple[int, int, int]:
    """Quezon City 조례 수집 (Blogger JSON API)"""
    import json as _json
    added = updated = failed = 0
    start = 1

    while True:
        api_url = QC_BLOGGER_API.format(start=start)
        logger.info(f"[Quezon City] Blogger API start={start}")
        try:
            html = await fetch(api_url, extra_headers={"Accept": "application/json"})
            payload = _json.loads(html)
        except Exception as e:
            logger.error(f"[Quezon City] API fetch failed (start={start}): {e}")
            break

        entries = payload.get("feed", {}).get("entry", [])
        if not entries:
            break

        for entry in entries:
            try:
                title = entry.get("title", {}).get("$t", "").strip()
                if not title:
                    continue

                # 본문 내용
                content = (
                    entry.get("content", {}).get("$t", "")
                    or entry.get("summary", {}).get("$t", "")
                )

                # 날짜
                published = entry.get("published", {}).get("$t", "")
                date_enacted = published[:10] if published else None

                # 원문 링크
                source_url = ""
                for link in entry.get("link", []):
                    if link.get("rel") == "alternate":
                        source_url = link.get("href", "")
                        break

                if not source_url:
                    continue

                # 조례 번호 추출
                ord_match = re.search(
                    r"(?:Ordinance|Resolution|Ord\.?|Res\.?)\s*(?:No\.?)?\s*([\w\-]+)",
                    title, re.I,
                )
                ordinance_no = ord_match.group(0).strip() if ord_match else None

                # HTML 태그 제거
                from bs4 import BeautifulSoup as _BS
                raw_text = _BS(content, "lxml").get_text(separator="\n", strip=True) if content else ""

                record: Dict[str, Any] = {
                    "lgu_name":        "Quezon City",
                    "lgu_type":        "city",
                    "region":          "NCR",
                    "province":        None,
                    "ordinance_no":    ordinance_no,
                    "title":           title,
                    "date_enacted":    date_enacted,
                    "source_url":      source_url,
                    "document_format": "html",
                    "raw_text":        raw_text[:20000] or None,
                    "scraped_at":      datetime.utcnow().isoformat(),
                }

                _, status = await upsert_lgu_ordinance(record)
                if status == "new":
                    added += 1
                elif status == "updated":
                    updated += 1
                elif status == "failed":
                    failed += 1

                if limit and (added + updated) >= limit:
                    logger.info(f"[Quezon City] New: {added}, Updated: {updated}, Failed: {failed}")
                    return added, updated, failed

            except Exception as e:
                logger.error(f"[Quezon City] entry error: {e}")
                failed += 1
                continue

        if len(entries) < 50:
            break
        start += 50

    logger.info(f"[Quezon City] New: {added}, Updated: {updated}, Failed: {failed}")
    return added, updated, failed


# ─────────────────────────────────────────────
# 통합 진입점
# ─────────────────────────────────────────────

async def crawl_lgu_ordinances(
    limit_per_source: Optional[int] = None,
    sources: Optional[List[str]] = None,
) -> None:
    """
    자치법규 전체 수집.

    Args:
        limit_per_source: 소스별 최대 수집 건수 (None = 무제한)
        sources: ['valenzuela','davao','marikina','sanjuan','gensantos',
                  'iloilo','bacolod','muntinlupa','iligan','cdo','quezon'] 중 선택. None = 전체
    """
    run_all    = sources is None
    started_at = datetime.utcnow().isoformat()
    total_added = total_updated = total_failed = 0

    tasks: List[Tuple[str, Any]] = []
    if run_all or "valenzuela" in (sources or []):
        tasks.append(("Valenzuela",      crawl_valenzuela(limit_per_source)))
    if run_all or "davao" in (sources or []):
        tasks.append(("Davao",           crawl_davao(limit_per_source)))
    if run_all or "marikina" in (sources or []):
        tasks.append(("Marikina",        crawl_marikina(limit_per_source)))
    if run_all or "sanjuan" in (sources or []):
        tasks.append(("San Juan",        crawl_san_juan(limit_per_source)))
    if run_all or "gensantos" in (sources or []):
        tasks.append(("General Santos",  crawl_gensantos(limit_per_source)))
    if run_all or "iloilo" in (sources or []):
        tasks.append(("Iloilo Province", crawl_iloilo_province(limit_per_source)))
    if run_all or "bacolod" in (sources or []):
        tasks.append(("Bacolod",         crawl_bacolod(limit_per_source)))
    if run_all or "muntinlupa" in (sources or []):
        tasks.append(("Muntinlupa",      crawl_muntinlupa(limit_per_source)))
    if run_all or "iligan" in (sources or []):
        tasks.append(("Iligan",          crawl_iligan(limit_per_source)))
    if run_all or "cdo" in (sources or []):
        tasks.append(("Cagayan de Oro",  crawl_cdo(limit_per_source)))
    if run_all or "quezon" in (sources or []):
        tasks.append(("Quezon City",     crawl_quezon_city(limit_per_source)))

    for label, coro in tasks:
        logger.info(f"=== 자치법규 수집: {label} ===")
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
        "lgu_ordinances", None,
        "success" if total_added + total_updated > 0 else "failed",
        records_added=total_added,
        records_updated=total_updated,
        error_message=f"{total_failed} failed" if total_failed > 0 else None,
        started_at=started_at,
        finished_at=finished_at,
    )
    logger.info(f"=== 자치법규 완료 — New: {total_added}, Updated: {total_updated}, Failed: {total_failed} ===")


if __name__ == "__main__":
    import sys
    from dotenv import load_dotenv
    load_dotenv()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    limit = int(sys.argv[1]) if len(sys.argv) > 1 else None
    asyncio.run(crawl_lgu_ordinances(limit_per_source=limit))
