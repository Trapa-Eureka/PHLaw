"""
Playwright (patchright) 기반 HTTP 유틸리티
Cloudflare Bot Management 우회용 — DOLE / SEC / OG-AO 전용

설치:
    pip install patchright
    python -m patchright install chromium
    (브라우저가 없으면 처음 쓸 때 한 번 자동으로 내려받는다)
"""

import asyncio
import logging
import os
import signal
import sys
from pathlib import Path
from typing import Optional

logger = logging.getLogger(__name__)

INSTALL_TIMEOUT = 300  # 초

# 설치는 성공하든 실패하든 프로세스당 한 번만 시도한다 (URL마다 다시 받지 않게).
_install_tried = False


async def _install_chromium() -> bool:
    """patchright용 chromium을 내려받는다. 크롤러는 순차 실행이라 동시에 불리지 않는다."""
    global _install_tried
    if _install_tried:
        return False
    _install_tried = True

    logger.warning("[patchright] chromium이 없어 내려받습니다")
    try:
        # 하위 프로세스(node)까지 함께 끝낼 수 있게 별도 세션으로 띄운다.
        proc = await asyncio.create_subprocess_exec(
            sys.executable, "-m", "patchright", "install", "chromium",
            start_new_session=True,
        )
    except OSError as e:
        logger.error(f"[patchright] chromium 설치를 시작하지 못했습니다: {e}")
        return False
    try:
        code = await asyncio.wait_for(proc.wait(), INSTALL_TIMEOUT)
    except BaseException as e:
        # 시간 초과나 중단(Ctrl+C는 취소로 들어온다) 때 내려받기가 뒤에 남지 않게 한다.
        try:
            os.killpg(proc.pid, signal.SIGKILL)
        except ProcessLookupError:
            pass
        await proc.wait()
        if not isinstance(e, asyncio.TimeoutError):
            raise
        logger.error(f"[patchright] chromium 설치가 {INSTALL_TIMEOUT}초 안에 끝나지 않았습니다")
        return False
    if code != 0:
        logger.error(f"[patchright] chromium 설치 실패 (exit {code})")
    return code == 0


async def _launch_chromium(p):
    """chromium을 띄운다. 실행 파일이 없을 때만 설치하고 한 번 더 시도한다."""
    async def launch():
        return await p.chromium.launch(
            headless=True,
            args=["--no-sandbox", "--disable-setuid-sandbox"],
        )

    try:
        return await launch()
    except Exception as e:
        # 시스템 라이브러리 누락 같은 다른 오류는 설치로 풀리지 않으므로 그대로 올린다.
        if "Executable doesn't exist" not in str(e) or not await _install_chromium():
            raise
    return await launch()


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
        browser = await _launch_chromium(p)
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
        browser = await _launch_chromium(p)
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
        browser = await _launch_chromium(p)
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
