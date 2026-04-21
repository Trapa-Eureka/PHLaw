"""
counsel.py — 판례 텍스트에서 변호사/검사/법무법인 이름 추출 유틸리티

사용:
  from utils.counsel import extract_counsel
  petitioner_list, respondent_list = extract_counsel(full_text)
"""

import re
from typing import Tuple, List

# ── 정규식 패턴 ──────────────────────────────────────────────────────────────

# "Atty. Juan Dela Cruz" 또는 "Atty Juan Dela Cruz"
_ATTY_RE = re.compile(
    r'\bAtty\.?\s+([A-Z][a-z]{1,}(?:\s+[A-Z]\.?)?\s+[A-Z][A-Za-z\'\-]{2,}(?:\s+[A-Z][A-Za-z\'\-]{2,}){0,2})',
)

# 법무법인 패턴 — "Santos & Associates Law Office", "Dela Cruz Law Firm"
_FIRM_RE = re.compile(
    r'([A-Z][A-Za-z\'\-]+(?:\s*[,&]\s*[A-Z][A-Za-z\'\-]+)*'
    r'\s+(?:Law\s+(?:Firm|Office|Group|Offices|Associates|Partners)|'
    r'Associates|Counsel|Attorneys?(?:\s+at\s+Law)?))',
)

# "Counsel for Petitioner/Appellant/Plaintiff: ..." 블록
_PETITIONER_BLOCK_RE = re.compile(
    r'(?:Counsel\s+for\s+(?:Petitioner|Appellant|Plaintiff|Complainant)s?'
    r'|For\s+(?:the\s+)?(?:Petitioner|Appellant|Plaintiff|Complainant)s?)\s*[:\-]\s*'
    r'(.+?)(?=\n\n|\n(?:Counsel|For\s+(?:the\s+)?(?:Respondent|Appellee|Defendant|Accused))|WHEREFORE|\Z)',
    re.IGNORECASE | re.DOTALL,
)

# "Counsel for Respondent/Appellee/Defendant: ..." 블록
_RESPONDENT_BLOCK_RE = re.compile(
    r'(?:Counsel\s+for\s+(?:Respondent|Appellee|Defendant|Accused)s?'
    r'|For\s+(?:the\s+)?(?:Respondent|Appellee|Defendant|Accused)s?)\s*[:\-]\s*'
    r'(.+?)(?=\n\n|\n(?:Counsel|For\s+(?:the\s+)?(?:Petitioner|Appellant|Plaintiff))|WHEREFORE|\Z)',
    re.IGNORECASE | re.DOTALL,
)

# Solicitor General / Office of the Solicitor General (검사측)
_OSG_RE = re.compile(
    r'(?:Office\s+of\s+the\s+)?Solicitor\s+General\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)',
    re.IGNORECASE,
)

# 제외 단어 — 이름이 아닌 일반 영단어
_STOP_WORDS = {
    'What', 'When', 'Where', 'Who', 'Which', 'Were', 'Was', 'Are',
    'Have', 'Has', 'Had', 'Did', 'Does', 'The', 'This', 'That',
    'These', 'Those', 'His', 'Her', 'Its', 'And', 'But', 'For',
    'Not', 'All', 'Any', 'Some', 'Said', 'Well', 'Now', 'New',
    'Also', 'Both', 'Each', 'Even', 'Just', 'More', 'Most', 'Much',
    'Only', 'Over', 'Very', 'While', 'Will', 'With',
}

_FIRM_GENERIC_FIRST = {
    'Public', 'General', 'Legal', 'Corporate', 'Chief', 'City',
    'Provincial', 'Defense', 'Court', 'Special', 'Senior', 'Deputy',
    'Acting', 'Assistant', 'Associate', 'Regional', 'National', 'State',
}


def _normalize(name: str) -> str:
    """공백 정규화, 끝 구두점 제거"""
    name = re.sub(r'\s+', ' ', name).strip().rstrip('.,;:()')
    return name


def _parse_block(block: str) -> List[str]:
    """
    counsel 블록(여러 줄 가능)에서 개별 이름/법무법인 목록 추출.
    세미콜론, 줄바꿈, 'and' 로 분리.
    """
    # 괄호 안 내용 제거 (직함, 연락처 등)
    block = re.sub(r'\([^)]{0,80}\)', '', block)
    # 세미콜론 / 줄바꿈 / " and " 로 분리
    parts = re.split(r'[;\n]|\s+and\s+', block, flags=re.IGNORECASE)
    names = []
    for part in parts:
        part = _normalize(part)
        # "Atty." 접두사 제거 후 저장
        clean = re.sub(r'^\s*Atty\.?\s+', '', part, flags=re.IGNORECASE).strip()
        if 3 <= len(clean) <= 120 and not clean[0].islower():
            names.append(clean)
    return names


def _extract_atty_names(text: str) -> List[str]:
    """Atty. 패턴으로 이름 추출"""
    names = []
    for m in _ATTY_RE.finditer(text):
        name = _normalize(m.group(1))
        words = name.split()
        if len(words) < 2:
            continue
        if any(w in _STOP_WORDS for w in words):
            continue
        if 4 <= len(name) <= 80:
            names.append(name)
    return names


def extract_counsel(
    full_text: str,
    search_chars: int = 8000,
) -> Tuple[List[str], List[str]]:
    """
    판례 전문에서 청구인/피청구인측 변호사·법무법인 이름 추출.

    Args:
        full_text: 판결 전체 텍스트
        search_chars: 탐색할 앞부분 글자 수 (기본 8,000자 — 대부분 appearances 섹션이 앞에 위치)

    Returns:
        (counsel_petitioner, counsel_respondent) — 각각 이름 문자열 리스트
    """
    search_zone = full_text[:search_chars]

    petitioner_names: List[str] = []
    respondent_names: List[str] = []

    # ① Counsel for Petitioner 블록
    for m in _PETITIONER_BLOCK_RE.finditer(search_zone):
        petitioner_names.extend(_parse_block(m.group(1)))

    # ② Counsel for Respondent 블록
    for m in _RESPONDENT_BLOCK_RE.finditer(search_zone):
        respondent_names.extend(_parse_block(m.group(1)))

    # ③ Solicitor General → respondent_names에 추가 (정부측 대리)
    for m in _OSG_RE.finditer(search_zone):
        name = _normalize(m.group(1))
        if 4 <= len(name) <= 60:
            respondent_names.append(f"OSG — {name}")

    # ④ 블록이 없으면 Atty. 패턴 폴백 (구분 없이 전체 추출 → petitioner에 합산)
    if not petitioner_names and not respondent_names:
        all_attys = _extract_atty_names(search_zone)
        petitioner_names = all_attys[:10]   # 최대 10명

    # 중복 제거, 정렬
    petitioner_names = list(dict.fromkeys(petitioner_names))[:20]
    respondent_names = list(dict.fromkeys(respondent_names))[:20]

    return petitioner_names, respondent_names
