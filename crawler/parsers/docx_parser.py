"""DOCX / PDF → Markdown 변환 파서"""

import logging
import re
from pathlib import Path
from typing import Optional

logger = logging.getLogger(__name__)


def docx_to_markdown(file_path: str) -> Optional[str]:
    """DOCX 파일을 Markdown으로 변환 (mammoth 사용)"""
    try:
        import mammoth

        with open(file_path, "rb") as f:
            result = mammoth.convert_to_markdown(f)

        md = result.value
        if result.messages:
            for msg in result.messages:
                logger.warning(f"mammoth warning [{file_path}]: {msg}")

        return clean_markdown(md)
    except Exception as e:
        logger.error(f"docx_to_markdown failed [{file_path}]: {e}")
        return None


def pdf_to_markdown(file_path: str) -> Optional[str]:
    """PDF 파일을 Markdown으로 변환 (pdfplumber 사용)"""
    try:
        import pdfplumber

        lines: list[str] = []
        with pdfplumber.open(file_path) as pdf:
            for page in pdf.pages:
                # 테이블 추출
                tables = page.extract_tables()
                if tables:
                    for table in tables:
                        lines.append(table_to_markdown(table))

                # 일반 텍스트 추출
                text = page.extract_text(x_tolerance=3, y_tolerance=3)
                if text:
                    lines.append(text)

        return clean_markdown("\n\n".join(lines))
    except Exception as e:
        logger.error(f"pdf_to_markdown failed [{file_path}]: {e}")
        return None


def scanned_pdf_to_markdown(file_path: str) -> Optional[str]:
    """스캔 PDF → OCR → Markdown (pytesseract 사용)"""
    try:
        import pytesseract
        from PIL import Image
        import fitz  # pymupdf

        doc = fitz.open(file_path)
        pages_text: list[str] = []

        for page in doc:
            pix = page.get_pixmap(dpi=300)
            img_path = f"{file_path}_page_{page.number}.png"
            pix.save(img_path)

            img = Image.open(img_path)
            text = pytesseract.image_to_string(img, lang="eng")
            pages_text.append(text)

            Path(img_path).unlink(missing_ok=True)

        doc.close()
        return clean_markdown("\n\n".join(pages_text))
    except Exception as e:
        logger.error(f"scanned_pdf_to_markdown failed [{file_path}]: {e}")
        return None


def table_to_markdown(table: list[list]) -> str:
    """pdfplumber 테이블 → Markdown 표 변환"""
    if not table or not table[0]:
        return ""

    rows = [[str(cell or "").strip() for cell in row] for row in table]
    col_count = max(len(r) for r in rows)

    # 빈 컬럼 패딩
    rows = [r + [""] * (col_count - len(r)) for r in rows]

    header = "| " + " | ".join(rows[0]) + " |"
    separator = "| " + " | ".join(["---"] * col_count) + " |"
    body = "\n".join("| " + " | ".join(row) + " |" for row in rows[1:])

    return "\n".join([header, separator, body])


# PDF 폰트 인코딩 오류 감지용 고위험 문자
_HIGH_SIGNAL_JUNK = re.compile(r'[{}\$|\\]')
# 알파벳/숫자 (ASCII + Latin-1 Supplement 포함)
_ALPHA_NUM = re.compile(r'[A-Za-z0-9\u00C0-\u024F]')


def _is_garbage_line(line: str) -> bool:
    """PDF 폰트 인코딩 오류로 생성된 쓰레기 줄 판별.

    규칙:
      1. 80자 미만 줄에서 고위험 문자({, }, $, |, \\)가 있고 알파벳 비율 < 80%
      2. 80자 미만 줄에서 알파벳/숫자 비율 < 45%
    """
    stripped = line.strip()
    if not stripped or len(stripped) > 80:
        return False

    alpha_count = len(_ALPHA_NUM.findall(stripped))
    ratio = alpha_count / len(stripped)

    if _HIGH_SIGNAL_JUNK.search(stripped) and ratio < 0.8:
        return True
    if ratio < 0.45:
        return True
    return False


def clean_markdown(text: str) -> str:
    """Markdown 정리 — PDF 쓰레기 줄 제거 + 연속 공백/줄바꿈 정리"""
    lines = [l for l in text.split("\n") if not _is_garbage_line(l)]
    text = "\n".join(lines)
    text = re.sub(r"\n{3,}", "\n\n", text)
    text = re.sub(r"[ \t]+\n", "\n", text)
    text = text.strip()
    return text


def _extraction_quality(text: str) -> float:
    """pdfplumber 추출 텍스트의 품질 점수 반환 (0.0 ~ 1.0, 높을수록 좋음).

    PDF 폰트 인코딩 오류는 첫 몇 줄에 집중되므로,
    처음 30줄의 단어 토큰 중 알파벳/숫자 비율이 65% 미만인 '쓰레기 토큰' 수로 판단.
      쓰레기 토큰 0개 → 1.0
      쓰레기 토큰 3개 이상 → 0.0 (OCR 폴백 트리거)
    """
    if not text:
        return 0.0
    first_lines = "\n".join(text.split("\n")[:30])
    tokens = re.split(r"\s+", first_lines)
    suspicious = 0
    for tok in tokens:
        tok = tok.strip()
        # 너무 짧거나 긴 토큰은 판단 불가 → 건너뜀
        if len(tok) < 3 or len(tok) > 20:
            continue
        alpha = len(_ALPHA_NUM.findall(tok))
        if alpha / len(tok) < 0.65:
            suspicious += 1
    # 쓰레기 토큰 3개 이상이면 품질 불량
    return max(0.0, 1.0 - suspicious / 3.0)


def auto_convert(file_path: str) -> Optional[str]:
    """파일 확장자에 따라 자동으로 변환 방식 선택.

    PDF의 경우:
      1. pdfplumber로 텍스트 추출 시도
      2. 텍스트가 짧거나(< 100자) 품질 점수가 낮으면(< 0.5) → OCR 폴백
    """
    path = Path(file_path)
    ext = path.suffix.lower()

    if ext == ".docx":
        return docx_to_markdown(file_path)
    elif ext == ".pdf":
        md = pdf_to_markdown(file_path)
        # 텍스트가 너무 짧거나 폰트 인코딩 오류로 품질이 낮으면 OCR 시도
        quality = _extraction_quality(md or "")
        if not md or len(md.strip()) < 100 or quality < 0.5:
            logger.info(
                f"Trying OCR (quality={quality:.2f}) for: {path.name}"
            )
            ocr_result = scanned_pdf_to_markdown(file_path)
            if ocr_result and len(ocr_result.strip()) > len((md or "").strip()) * 0.5:
                return ocr_result
            # OCR 결과가 오히려 짧으면 원본 pdfplumber 결과 반환
        return md
    else:
        logger.warning(f"Unsupported file type: {ext}")
        return None
