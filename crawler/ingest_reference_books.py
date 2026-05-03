"""
ingest_reference_books.py
/Volumes/T7 Shield/ph_law/ 경로의 문서를 파싱 → 임베딩 → reference_materials 테이블에 저장

사용법:
  python ingest_reference_books.py                    # 전체 처리
  python ingest_reference_books.py --test             # 폴더당 2개 파일만
  python ingest_reference_books.py --category sc_opinion   # 특정 카테고리만
  python ingest_reference_books.py --public-only      # 공개 자료만 (SC의견, 소송규칙 등)

저장 방식:
  - public_domain: 전문(content) + 임베딩 — Claude가 직접 참조
  - reference(저작권): 임베딩 + 짧은 스니펫(content_snippet)만 — Claude가 출처 인용용으로만 활용
"""

import logging
import os
import re
import sys
import time
from pathlib import Path
from typing import Optional, Dict, Any, List, Tuple

import requests
from dotenv import load_dotenv

load_dotenv()

from utils.embeddings import embed_single

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(message)s",
    handlers=[
        logging.StreamHandler(),
        logging.FileHandler("ingest_reference.log", encoding="utf-8"),
    ],
)
logger = logging.getLogger("ingest_ref")

SUPABASE_URL = os.getenv("SUPABASE_URL", "")
SERVICE_KEY  = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")
SOURCE_ROOT  = Path("/Volumes/T7 Shield/ph_law")

HEADERS = {
    "apikey":        SERVICE_KEY,
    "Authorization": f"Bearer {SERVICE_KEY}",
    "Content-Type":  "application/json",
    "Prefer":        "return=minimal",
}

# ── 폴더 → 카테고리·공개여부 매핑 ───────────────────────────────────
# source_type: 'public_domain' → 전문 저장 / 'reference' → 스니펫+임베딩만
FOLDER_RULES: List[Tuple[str, Dict]] = [
    # 공개 자료 (전문 저장 가능)
    ("8. SUPREME COURT DECISIONS",            {"category": "sc_opinion",       "source_type": "public_domain"}),
    ("7. CODALS [PDF]",                        {"category": "codal",            "source_type": "public_domain"}),
    ("9. ADDITIONAL FILES/RULES OF COURT",    {"category": "rules_of_court",   "source_type": "public_domain"}),
    ("9. ADDITIONAL FILES/CODE OF MUSLIM",    {"category": "codal",            "source_type": "public_domain"}),
    ("9. ADDITIONAL FILES/REPUBLIC ACT NO. 8371", {"category": "codal",        "source_type": "public_domain"}),
    ("9. ADDITIONAL FILES/REPUBLIC ACT 7784", {"category": "codal",            "source_type": "public_domain"}),
    ("9. ADDITIONAL FILES/REPUBLIC ACT NO. 493", {"category": "codal",         "source_type": "public_domain"}),
    ("9. ADDITIONAL FILES/DEBT",              {"category": "admin_issuance",   "source_type": "public_domain"}),
    # 제한적 활용 (스니펫+임베딩만)
    ("3. BAR REVIEWERS",                      {"category": "bar_reviewer",     "source_type": "reference"}),
    ("5. AUTHORS",                            {"category": "textbook",         "source_type": "reference"}),
    ("4. CASE DIGESTS",                       {"category": "case_digest",      "source_type": "reference"}),
    ("1. LAW CURRICULUM",                     {"category": "textbook",         "source_type": "reference"}),
    ("2. COLLEGE SUBJECTS",                   {"category": "textbook",         "source_type": "reference"}),
    ("9. ADDITIONAL FILES 2/BONUS BOOKS",     {"category": "textbook",         "source_type": "reference"}),
    ("9. ADDITIONAL FILES",                   {"category": "textbook",         "source_type": "reference"}),  # fallback
]

# ── 법률 과목 감지 키워드 ────────────────────────────────────────────
SUBJECT_KEYWORDS = {
    "civil_law":       ["civil law", "civil code", "obligation", "contract", "property", "succession", "persons", "family", "torts", "damages", "sales", "lease", "credit"],
    "criminal_law":    ["criminal law", "penal code", "revised penal", "special penal", "cybercrime", "dangerous drugs", "criminal procedure"],
    "labor_law":       ["labor", "employment", "dole", "workers", "wage", "labor code", "labor standard", "labor relation"],
    "taxation":        ["taxation", "tax", "nirc", "bir", "revenue", "vat", "income tax", "create act", "train law"],
    "remedial_law":    ["remedial law", "civil procedure", "criminal procedure", "evidence", "special proceedings", "rules of court"],
    "political_law":   ["constitutional", "political law", "administrative law", "election", "public officers", "local government"],
    "commercial_law":  ["commercial law", "corporation", "securities", "banking", "insurance", "negotiable", "intellectual property", "competition"],
}

def detect_subject(text: str) -> str:
    lower = text.lower()
    for subject, keywords in SUBJECT_KEYWORDS.items():
        if any(k in lower for k in keywords):
            return subject
    return "general"

def get_folder_meta(file_path: Path) -> Dict:
    """파일 경로에서 카테고리·공개여부 결정"""
    rel = str(file_path.relative_to(SOURCE_ROOT))
    for prefix, meta in FOLDER_RULES:
        if rel.startswith(prefix):
            return meta
    return {"category": "textbook", "source_type": "reference"}

def extract_title_author(file_path: Path, category: str) -> Tuple[str, Optional[str]]:
    """파일명/경로에서 제목·저자 추출"""
    name = file_path.stem
    name = re.sub(r'[_\-]+', ' ', name).strip()

    # SC 개별의견: gr_252578_leonen → "G.R. No. 252578 — Leonen, J. (Opinion)"
    if category == "sc_opinion":
        m = re.match(r'gr_(\d+)(?:_(.+))?', file_path.name, re.IGNORECASE)
        if m:
            gr = m.group(1)
            judge = m.group(2).replace('_', ' ').title() if m.group(2) else ""
            return f"G.R. No. {gr} — {judge} (Individual Opinion)".strip(" —"), None

    # AUTHORS 폴더: 상위 폴더명이 저자
    if category == "textbook":
        parent = file_path.parent.name
        if parent.upper() == parent:  # 저자명은 대문자
            return name, parent.title()

    return name[:200], None

def extract_text_pdf(file_path: Path) -> str:
    """pdfplumber로 PDF 텍스트 추출"""
    try:
        import pdfplumber
        texts = []
        with pdfplumber.open(str(file_path)) as pdf:
            for page in pdf.pages[:200]:    # 최대 200페이지
                t = page.extract_text()
                if t:
                    texts.append(t)
        return "\n".join(texts)
    except Exception as e:
        logger.warning(f"PDF 추출 실패 [{file_path.name}]: {e}")
        return ""

def extract_text_docx(file_path: Path) -> str:
    """python-docx로 DOCX 텍스트 추출"""
    try:
        import docx
        doc = docx.Document(str(file_path))
        return "\n".join(p.text for p in doc.paragraphs if p.text.strip())
    except Exception as e:
        logger.warning(f"DOCX 추출 실패 [{file_path.name}]: {e}")
        return ""

def extract_text(file_path: Path) -> str:
    ext = file_path.suffix.lower()
    if ext == ".pdf":
        return extract_text_pdf(file_path)
    elif ext in (".docx",):
        return extract_text_docx(file_path)
    elif ext == ".doc":
        # mammoth으로 .doc 처리
        try:
            import mammoth
            with open(str(file_path), "rb") as f:
                result = mammoth.extract_raw_text(f)
            return result.value
        except Exception as e:
            logger.warning(f"DOC 추출 실패 [{file_path.name}]: {e}")
            return ""
    return ""

def chunk_text(text: str, source_type: str) -> List[str]:
    """
    텍스트를 청크로 분할.
    - public_domain: 1,500자 청크 (전문 저장)
    - reference: 2,000자 청크 (임베딩 품질용, 내용은 스니펫만 저장)
    """
    chunk_size = 1500 if source_type == "public_domain" else 2000
    text = re.sub(r'\s+', ' ', text).strip()
    chunks = []
    for i in range(0, len(text), chunk_size):
        chunk = text[i:i + chunk_size].strip()
        if len(chunk) > 100:
            chunks.append(chunk)
    return chunks

def upsert_chunk(
    title: str,
    author: Optional[str],
    law_subject: str,
    category: str,
    source_type: str,
    chunk_index: int,
    content: Optional[str],
    content_snippet: str,
    embedding: List[float],
    source_file: str,
    retries: int = 3,
) -> bool:
    """단일 청크를 reference_materials에 upsert"""
    payload = {
        "title":           title,
        "author":          author,
        "law_subject":     law_subject,
        "category":        category,
        "source_type":     source_type,
        "chunk_index":     chunk_index,
        "content":         content,
        "content_snippet": content_snippet[:300],
        "embedding":       embedding,
        "source_file":     source_file,
    }
    url = f"{SUPABASE_URL}/rest/v1/reference_materials"
    for attempt in range(1, retries + 1):
        try:
            r = requests.post(url, json=payload, headers=HEADERS, timeout=30)
            return r.status_code in (200, 201)
        except requests.exceptions.Timeout:
            time.sleep(attempt * 5)
        except requests.exceptions.RequestException as e:
            logger.warning(f"upsert 오류 (시도 {attempt}): {e}")
            time.sleep(attempt * 3)
    return False

def already_ingested(source_file: str) -> bool:
    """이미 처리된 파일인지 확인"""
    url = (
        f"{SUPABASE_URL}/rest/v1/reference_materials"
        f"?source_file=eq.{requests.utils.quote(source_file)}&limit=1&select=id"
    )
    try:
        r = requests.get(url, headers=HEADERS, timeout=15)
        return len(r.json()) > 0
    except Exception:
        return False

def process_file(file_path: Path, test_mode: bool = False) -> Tuple[int, int]:
    """
    파일 1개 처리 → (저장된 청크 수, 실패 수)
    """
    meta        = get_folder_meta(file_path)
    category    = meta["category"]
    source_type = meta["source_type"]
    rel_path    = str(file_path.relative_to(SOURCE_ROOT))

    # 이미 처리된 파일 스킵
    if already_ingested(rel_path):
        logger.info(f"  SKIP (이미 처리됨): {file_path.name}")
        return 0, 0

    # 텍스트 추출
    text = extract_text(file_path)
    if not text or len(text) < 100:
        logger.warning(f"  SKIP (텍스트 없음): {file_path.name}")
        return 0, 0

    title, author = extract_title_author(file_path, category)
    law_subject   = detect_subject(title + " " + text[:500])
    chunks        = chunk_text(text, source_type)

    if test_mode:
        chunks = chunks[:3]     # 테스트 모드: 파일당 최대 3청크

    saved = failed = 0
    for i, chunk in enumerate(chunks):
        # 임베딩 생성
        embedding = embed_single(chunk[:3000], input_type="document")
        if not embedding:
            logger.warning(f"  임베딩 실패: {file_path.name} chunk {i}")
            failed += 1
            continue

        # 저장 내용 결정
        content         = chunk if source_type == "public_domain" else None
        content_snippet = chunk[:300]

        ok = upsert_chunk(
            title=title, author=author, law_subject=law_subject,
            category=category, source_type=source_type,
            chunk_index=i, content=content,
            content_snippet=content_snippet,
            embedding=embedding, source_file=rel_path,
        )
        if ok:
            saved += 1
        else:
            failed += 1

    logger.info(
        f"  [{category}/{source_type}] {file_path.name} | "
        f"청크: {saved}/{len(chunks)} 저장"
    )
    return saved, failed


def main():
    args          = sys.argv[1:]
    test_mode     = "--test"        in args
    public_only   = "--public-only" in args
    cat_filter    = None
    for arg in args:
        if arg.startswith("--category="):
            cat_filter = arg.split("=")[1]

    logger.info(f"=== Reference Books 인제스트 시작 ===")
    logger.info(f"소스 경로: {SOURCE_ROOT}")
    logger.info(f"모드: {'TEST ' if test_mode else ''}{'PUBLIC-ONLY ' if public_only else ''}{f'CATEGORY={cat_filter}' if cat_filter else 'ALL'}")

    # 처리 대상 파일 수집
    exts = {".pdf", ".docx", ".doc"}
    all_files = [
        f for f in SOURCE_ROOT.rglob("*")
        if f.is_file()
        and f.suffix.lower() in exts
        and not f.name.startswith("._")     # macOS 메타 파일 제외
        and "CODALS [AUDIO]" not in str(f)  # 오디오 폴더 제외
        and "FLOW CHARTS" not in str(f)
        and "PHILSAT" not in str(f)
        and "ENTRANCE EXAM" not in str(f)
    ]

    # 필터 적용
    if public_only:
        all_files = [f for f in all_files if get_folder_meta(f)["source_type"] == "public_domain"]
    if cat_filter:
        all_files = [f for f in all_files if get_folder_meta(f)["category"] == cat_filter]

    # TEST 모드: 폴더당 2개 파일
    if test_mode:
        seen_folders: Dict[str, int] = {}
        filtered = []
        for f in all_files:
            folder = str(f.parent)
            seen_folders[folder] = seen_folders.get(folder, 0) + 1
            if seen_folders[folder] <= 2:
                filtered.append(f)
        all_files = filtered

    total_files = len(all_files)
    logger.info(f"처리 대상 파일: {total_files}개")

    total_saved = total_failed = 0
    for idx, file_path in enumerate(all_files, 1):
        logger.info(f"[{idx}/{total_files}] {file_path.relative_to(SOURCE_ROOT)}")
        saved, failed = process_file(file_path, test_mode=test_mode)
        total_saved  += saved
        total_failed += failed

    logger.info(f"=== 완료 === 총 청크 저장: {total_saved} | 실패: {total_failed}")


if __name__ == "__main__":
    main()
