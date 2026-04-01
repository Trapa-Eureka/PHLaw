"""
Markdown → law_chunks 분할기

필리핀 법령 구조 기반 청킹:
  PREAMBLE → ARTICLE I → SECTION 1 → (subsection)

chunk_type ENUM: 'preamble', 'article', 'section', 'subsection', 'provision', 'full_text'
"""

import re
from typing import Any, Dict, List, Optional

# 최대 청크 크기 (문자 기준, 임베딩 토큰 한도 고려)
MAX_CHUNK_CHARS = 2000


# ─────────────────────────────────────────────
# 공개 API
# ─────────────────────────────────────────────

def chunk_law_markdown(markdown: str, max_chars: int = MAX_CHUNK_CHARS) -> List[Dict[str, Any]]:
    """
    법령 Markdown을 조문 단위 청크로 분할.

    Returns:
        list of {chunk_type, article_no, section_no, title, content}
    """
    if not markdown or not markdown.strip():
        return []

    chunks: List[Dict[str, Any]] = []

    # ── 1단계: ARTICLE 레벨 분할 ──────────────────
    article_split = re.split(
        r'\n(?=#{1,3}\s*ARTICLE\s)', markdown, flags=re.IGNORECASE
    )

    if len(article_split) > 1:
        # ARTICLE 구조가 있는 법령
        _process_preamble(article_split[0], chunks, max_chars)
        for part in article_split[1:]:
            _process_article(part, chunks, max_chars)
    else:
        # ARTICLE 없음 → SECTION 레벨로 시도
        section_chunks = _split_by_section(markdown, max_chars, article_no=None)
        if section_chunks:
            chunks.extend(section_chunks)
        else:
            # 구조 없음 → full_text 청크
            _append_full_text(markdown, chunks, max_chars)

    return [c for c in chunks if c.get("content", "").strip()]


# ─────────────────────────────────────────────
# 내부 처리 함수
# ─────────────────────────────────────────────

def _process_preamble(text: str, chunks: List[Dict[str, Any]], max_chars: int) -> None:
    text = text.strip()
    if len(text) < 50:
        return
    for sub in _split_long(text, max_chars):
        chunks.append({
            "chunk_type": "preamble",
            "article_no": None,
            "section_no": None,
            "title": "Preamble",
            "content": sub,
        })


def _process_article(part: str, chunks: List[Dict[str, Any]], max_chars: int) -> None:
    if not part.strip():
        return

    lines = part.strip().splitlines()
    header = lines[0].strip()

    # ARTICLE 번호 추출 (로마자 또는 아라비아 숫자)
    m = re.search(r'ARTICLE\s+([IVXLCDM]+|\d+)', header, re.IGNORECASE)
    article_no: Optional[str] = m.group(1).upper() if m else None

    # SECTION 분할 시도
    section_chunks = _split_by_section(part, max_chars, article_no)
    if section_chunks:
        chunks.extend(section_chunks)
        return

    # SECTION 없는 ARTICLE → 본문 전체를 article 타입으로
    body = "\n".join(lines[1:]).strip() or part.strip()
    for sub in _split_long(body, max_chars):
        chunks.append({
            "chunk_type": "article",
            "article_no": article_no,
            "section_no": None,
            "title": _clean_header(header),
            "content": sub,
        })


def _split_by_section(
    text: str, max_chars: int, article_no: Optional[str]
) -> List[Dict[str, Any]]:
    """SECTION 단위로 텍스트 분할."""
    section_parts = re.split(
        r'\n(?=#{1,4}\s*(?:SECTION|SEC\.?)\s+\d+)',
        text,
        flags=re.IGNORECASE,
    )
    if len(section_parts) <= 1:
        return []

    chunks: List[Dict[str, Any]] = []
    for part in section_parts:
        if not part.strip():
            continue
        lines = part.strip().splitlines()
        header = lines[0].strip()

        m = re.search(r'(?:SECTION|SEC\.?)\s+(\d+)', header, re.IGNORECASE)
        section_no: Optional[str] = m.group(1) if m else None

        body = "\n".join(lines[1:]).strip() or part.strip()
        for sub in _split_long(body, max_chars):
            chunks.append({
                "chunk_type": "section",
                "article_no": article_no,
                "section_no": section_no,
                "title": _clean_header(header),
                "content": sub,
            })
    return chunks


def _append_full_text(
    text: str, chunks: List[Dict[str, Any]], max_chars: int
) -> None:
    for i, sub in enumerate(_split_long(text, max_chars)):
        chunks.append({
            "chunk_type": "full_text",
            "article_no": None,
            "section_no": str(i + 1) if i > 0 else None,
            "title": None,
            "content": sub,
        })


def _split_long(text: str, max_chars: int) -> List[str]:
    """
    텍스트를 max_chars 이하로 분할.
    문단(빈 줄) 경계를 우선 사용하고,
    단일 문단이 초과하면 강제 분할.
    """
    if len(text) <= max_chars:
        return [text]

    parts: List[str] = []
    current = ""

    for para in text.split("\n\n"):
        if not para.strip():
            continue
        candidate = (current + "\n\n" + para).lstrip() if current else para
        if len(candidate) <= max_chars:
            current = candidate
        else:
            if current:
                parts.append(current.strip())
            if len(para) > max_chars:
                # 단일 문단이 한도 초과 → 강제 분할
                for i in range(0, len(para), max_chars):
                    parts.append(para[i : i + max_chars])
                current = ""
            else:
                current = para

    if current:
        parts.append(current.strip())

    return parts or [text[:max_chars]]


def _clean_header(header: str) -> str:
    """마크다운 헤더 기호(#) 제거."""
    return re.sub(r'^#+\s*', '', header).strip()
