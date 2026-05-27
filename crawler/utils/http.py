"""공통 HTTP 유틸리티 — rate limit, retry, User-Agent 처리"""

import asyncio
import os
import random
import logging
from typing import Dict, Optional

import httpx
from tenacity import retry, stop_after_attempt, wait_exponential, retry_if_exception_type

logger = logging.getLogger(__name__)

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
    # Accept-Encoding은 httpx 내부에서 자동 처리 (수동 지정 시 brotli 미지원 서버에서 바이너리 반환됨)
    "Connection": "keep-alive",
    "Upgrade-Insecure-Requests": "1",
}

# Chan Robles 전용 헤더 — Windows UA + Referer로 403 우회 시도
CHANROBLES_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
    "Connection": "keep-alive",
    "Upgrade-Insecure-Requests": "1",
    "Referer": "https://www.google.com/search?q=chanrobles+philippine+law",
    "Sec-Fetch-Dest": "document",
    "Sec-Fetch-Mode": "navigate",
    "Sec-Fetch-Site": "cross-site",
    "Sec-Fetch-User": "?1",
    "Cache-Control": "max-age=0",
}

# 요청 간 딜레이 (초)
DELAY_MIN = 2.0
DELAY_MAX = 5.0


async def polite_delay() -> None:
    """ban 방지용 랜덤 딜레이"""
    await asyncio.sleep(random.uniform(DELAY_MIN, DELAY_MAX))


@retry(
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=2, min=4, max=30),
    retry=retry_if_exception_type((httpx.HTTPError, httpx.TimeoutException)),
    reraise=True,
)
async def fetch(url: str, timeout: int = 30, extra_headers: Optional[Dict[str, str]] = None) -> Optional[str]:
    """HTML 페이지 가져오기 (retry 포함)"""
    await polite_delay()
    headers = {**HEADERS, **(extra_headers or {})}
    async with httpx.AsyncClient(headers=headers, follow_redirects=True, timeout=timeout) as client:
        response = await client.get(url)
        response.raise_for_status()
        logger.info(f"Fetched {url} [{response.status_code}]")
        return response.text


@retry(
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=2, min=4, max=30),
    retry=retry_if_exception_type((httpx.HTTPError, httpx.TimeoutException)),
    reraise=True,
)
async def proxy_fetch(url: str, timeout: int = 60, render: bool = False) -> str:
    """
    ScraperAPI 프록시를 통한 403 차단 우회 fetch.
    DOLE / SEC / OG-AO 등 IP 차단 사이트 전용.
    환경변수 SCRAPERAPI_KEY 필요 (무료: 1,000크레딧/월 — scraperapi.com).
    render=True: JS 렌더링 필요한 사이트 (크레딧 5배 소모).

    M26: @retry 추가 (fetch()와 동일 정책) + ScraperAPI 200 에러 응답 감지.
    """
    api_key = os.getenv("SCRAPERAPI_KEY", "")
    if not api_key:
        raise ValueError("SCRAPERAPI_KEY 환경변수가 없습니다. scraperapi.com에서 무료 발급 후 추가하세요.")
    params: dict = {"api_key": api_key, "url": url}
    if render:
        params["render"] = "true"
    import urllib.parse
    proxy_url = "https://api.scraperapi.com?" + urllib.parse.urlencode(params)
    async with httpx.AsyncClient(follow_redirects=True, timeout=timeout) as client:
        response = await client.get(proxy_url)
        response.raise_for_status()
        text = response.text
        # ScraperAPI가 HTTP 200이지만 에러 JSON을 반환하는 엣지 케이스 감지
        # (크레딧 소진, 잘못된 API 키 등)
        if text.lstrip().startswith('{"error"'):
            raise httpx.HTTPError(f"ScraperAPI error response for {url}: {text[:200]}")
        logger.info(f"[ScraperAPI] {url} [{response.status_code}]")
        return text


@retry(
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=2, min=4, max=30),
    retry=retry_if_exception_type((httpx.HTTPError, httpx.TimeoutException)),
    reraise=True,
)
async def download_file(url: str, dest_path: str, timeout: int = 60) -> bool:
    """파일 다운로드 (PDF, DOCX 등)"""
    await polite_delay()
    async with httpx.AsyncClient(headers=HEADERS, follow_redirects=True, timeout=timeout) as client:
        async with client.stream("GET", url) as response:
            response.raise_for_status()
            with open(dest_path, "wb") as f:
                async for chunk in response.aiter_bytes(chunk_size=8192):
                    f.write(chunk)
    logger.info(f"Downloaded {url} → {dest_path}")
    return True
