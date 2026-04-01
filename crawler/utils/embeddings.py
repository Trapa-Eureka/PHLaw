"""Voyage AI 임베딩 유틸리티 — REST API 직접 호출 (Python 3.9 호환)"""

import logging
import os
from typing import Optional

import httpx
from dotenv import load_dotenv

load_dotenv()  # 모듈 임포트 시점에 .env 로드 (os.getenv 전에 반드시 실행)

logger = logging.getLogger(__name__)

VOYAGE_API_KEY = os.getenv("VOYAGE_API_KEY", "")
MODEL = "voyage-law-2"
BATCH_SIZE = 128
API_URL = "https://api.voyageai.com/v1/embeddings"


def _get_headers() -> dict:
    if not VOYAGE_API_KEY:
        raise ValueError("VOYAGE_API_KEY 환경변수가 설정되지 않았습니다.")
    return {
        "Authorization": f"Bearer {VOYAGE_API_KEY}",
        "Content-Type": "application/json",
    }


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
            response = httpx.post(
                API_URL,
                headers=_get_headers(),
                json={"input": batch, "model": MODEL, "input_type": input_type},
                timeout=30,
            )
            response.raise_for_status()
            data = response.json()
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
    return results[0] if results else None


def embed_query(query: str) -> Optional[list]:
    """검색 쿼리 임베딩 (input_type='query' 사용)"""
    return embed_single(query, input_type="query")
