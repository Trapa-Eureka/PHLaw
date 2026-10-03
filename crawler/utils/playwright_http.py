"""
Playwright (patchright) 기반 HTTP 유틸리티
Cloudflare Bot Management 우회용 — DOLE / SEC / OG-AO 전용

설치:
    pip install patchright
    python -m patchright install chromium
"""

import asyncio
import logging
from pathlib import Path
from typing import Optional

logger = logging.getLogger(__name__)


async def patchright_download(
    url: str,
    dest_path: str,
    timeout: int = 60000,
) -> bool:
    """브라우저 세션으로 차단된 PDF/파일을 다운로드."""
    try:
        from patchright.async_api import async_playwright
    except ImportError:
        raise ImportError(
            "patchright가 설치되지 않았습니다.\n"
            "실행: pip install patchright && python -m patchright install chromium"
        )

    async with async_playwright() as p:
        browser = await p.chromium.launch(
            headless=True,
            args=["--no-sandbox", "--disable-setuid-sandbox"],
        )
        context = await browser.new_context(
            user_agent=(
                "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/124.0.0.0 Safari/537.36"
            ),
            locale="en-US",
            viewport={"width": 1280, "height": 800},
            extra_http_headers={
                "Accept": "application/pdf,*/*",
                "Accept-Language": "en-US,en;q=0.9",
                "Referer": "https://lto.gov.ph/",
            },
        )
        page = await context.new_page()
        try:
            response = await page.goto(
                url,
                wait_until="domcontentloaded",
                timeout=timeout,
            )
            if response is None or response.status >= 400:
                status = response.status if response else "no response"
                raise RuntimeError(f"browser download failed ({status}): {url}")

            body = await response.body()
            if not body.startswith(b"%PDF"):
                raise RuntimeError(f"response is not a PDF: {url}")

            Path(dest_path).write_bytes(body)
            logger.info(f"[patchright] Downloaded {url} → {dest_path}")
            return True
        finally:
            await browser.close()


async def patchright_fetch(
    url: str,
    timeout: int = 60000,
    wait_until: str = "networkidle",
) -> str:
    """
    patchright로 Cloudflare 차단 사이트 HTML 수집.

    Args:
        url: 수집 대상 URL
        timeout: 페이지 로드 최대 대기 시간 (ms, 기본 60초)
        wait_until: 'networkidle' | 'domcontentloaded' | 'load'
    Returns:
        페이지 HTML 문자열
    """
    try:
        from patchright.async_api import async_playwright
    except ImportError:
        raise ImportError(
            "patchright가 설치되지 않았습니다.\n"
            "실행: pip install patchright && python -m patchright install chromium"
        )

    async with async_playwright() as p:
        browser = await p.chromium.launch(
            headless=True,
            args=["--no-sandbox", "--disable-setuid-sandbox"],
        )
        context = await browser.new_context(
            user_agent=(
                "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/124.0.0.0 Safari/537.36"
            ),
            locale="en-US",
            viewport={"width": 1280, "height": 800},
        )
        page = await context.new_page()

        try:
            await page.goto(url, wait_until=wait_until, timeout=timeout)
            # Cloudflare challenge 통과 대기 (최대 10초 추가)
            await asyncio.sleep(2)
            content = await page.content()
            logger.info(f"[patchright] Fetched {url} ({len(content)} chars)")
            return content
        finally:
            await browser.close()


async def patchright_fetch_multi(
    urls: list,
    timeout: int = 60000,
    delay: float = 3.0,
) -> dict:
    """
    여러 URL을 순서대로 수집 (브라우저 재사용으로 속도 향상).

    Returns:
        {url: html} 딕셔너리
    """
    try:
        from patchright.async_api import async_playwright
    except ImportError:
        raise ImportError("pip install patchright && python -m patchright install chromium")

    results = {}

    async with async_playwright() as p:
        browser = await p.chromium.launch(
            headless=True,
            args=["--no-sandbox", "--disable-setuid-sandbox"],
        )
        context = await browser.new_context(
            user_agent=(
                "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/124.0.0.0 Safari/537.36"
            ),
            locale="en-US",
            viewport={"width": 1280, "height": 800},
        )

        for url in urls:
            page = await context.new_page()
            try:
                await page.goto(url, wait_until="networkidle", timeout=timeout)
                await asyncio.sleep(delay)
                results[url] = await page.content()
                logger.info(f"[patchright] {url} OK")
            except Exception as e:
                logger.error(f"[patchright] {url} failed: {e}")
                results[url] = ""
            finally:
                await page.close()

        await browser.close()

    return results
