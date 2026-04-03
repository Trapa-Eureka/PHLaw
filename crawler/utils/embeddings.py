"""Voyage AI 임베딩 유틸리티 — REST API 직접 호출 (Python 3.9 호환)
429 rate limit 시 exponential backoff 재시도 (최대 5회)
"""

import logging
import os
import time
from typing import Optional

import httpx
from dotenv import load_dotenv

load_dotenv()

logger = logging.getLogger(__name__)

VOYAGE_API_KEY = os.getenv("VOYAGE_API_KEY", "")
MODEL      = "voyage-law-2"
BATCH_SIZE = 128
API_URL    = "https://api.voyageai.com/v1/embeddings"

# 429 재시도 설정
MAX_RETRIES      = 5
RETRY_BASE_DELAY = 4.0   # 초 (4 → 8 → 16 → 32 → 64)


def _get_headers() -> dict:
    if not VOYAGE_API_KEY:
        raise ValueError("VOYAGE_API_KEY 환경변수가 설정되지 않았습니다.")
    return {
        "Authorization": f"Bearer {VOYAGE_API_KEY}",
        "Content-Type": "application/json",
    }


def _post_with_retry(payload: dict) -> dict:
    """429 발생 시 exponential backoff 재시도"""
    last_exc: Optional[Exception] = None
    for attempt in range(MAX_RETRIES):
        try:
            response = httpx.post(
                API_URL,
                headers=_get_headers(),
                json=payload,
                timeout=30,
            )
            if response.status_code == 429:
                delay = RETRY_BASE_DELAY * (2 ** attempt)
                logger.warning(
                    f"Voyage AI 429 rate limit — {delay:.0f}초 후 재시도 "
                    f"({attempt + 1}/{MAX_RETRIES})"
                )
                time.sleep(delay)
                continue
            response.raise_for_status()
            return response.json()
        except httpx.HTTPStatusError as e:
            if e.response.status_code == 429:
                delay = RETRY_BASE_DELAY * (2 ** attempt)
                logger.warning(
                    f"Voyage AI 429 rate limit — {delay:.0f}초 후 재시도 "
                    f"({attempt + 1}/{MAX_RETRIES})"
                )
                time.sleep(delay)
                last_exc = e
                continue
            raise
    raise last_exc or RuntimeError("Voyage AI 최대 재시도 초과")


def embed_texts(texts: list, input_type: str = "document") -> list:
    """
    텍스트 배열을 임베딩 벡터 배열로 변환.

    input_type:
      - "document" : 저장할 법령/판례 본문
      - "query"    : 검색 쿼리
    """
    if not texts:
        return []

    all_embeddings = []

    for i in range(0, len(texts), BATCH_SIZE):
        batch = texts[i: i + BATCH_SIZE]
        try:
            data = _post_with_retry(
                {"input": batch, "model": MODEL, "input_type": input_type}
            )
            batch_embeddings = [item["embedding"] for item in data["data"]]
            all_embeddings.extend(batch_embeddings)
            logger.info(f"Embedded batch {i // BATCH_SIZE + 1}: {len(batch)} texts")
        except Exception as e:
            logger.error(f"Embedding failed for batch {i // BATCH_SIZE + 1}: {e}")
            # 실패한 배치는 빈 벡터로 채움 (전체 중단 방지)
            all_embeddings.extend([[0.0] * 1024] * len(batch))

    return all_embeddings


def embed_single(text: str, input_type: str = "document") -> Optional[list]:
    """단일 텍스트 임베딩"""
    results = embed_texts([text], input_type=input_type)
    if not results:
        return None
    emb = results[0]
    # 빈 벡터(0.0만) 반환 시 None 처리 — DB에 의미없는 벡터 저장 방지
    if all(v == 0.0 for v in emb):
        return None
    return emb


def embed_query(query: str) -> Optional[list]:
    """검색 쿼리 임베딩 (input_type='query' 사용)"""
    return embed_single(query, input_type="query")
