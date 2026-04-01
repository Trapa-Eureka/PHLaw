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


def clean_markdown(text: str) -> str:
    """Markdown 정리 — 연속 공백/줄바꿈 정리"""
    text = re.sub(r"\n{3,}", "\n\n", text)
    text = re.sub(r"[ \t]+\n", "\n", text)
    text = text.strip()
    return text


def auto_convert(file_path: str) -> Optional[str]:
    """파일 확장자에 따라 자동으로 변환 방식 선택"""
    path = Path(file_path)
    ext = path.suffix.lower()

    if ext == ".docx":
        return docx_to_markdown(file_path)
    elif ext == ".pdf":
        md = pdf_to_markdown(file_path)
        # 텍스트가 너무 짧으면 스캔 PDF로 간주 → OCR 시도
        if not md or len(md.strip()) < 100:
            logger.info(f"Trying OCR for possible scanned PDF: {file_path}")
            return scanned_pdf_to_markdown(file_path)
        return md
    else:
        logger.warning(f"Unsupported file type: {ext}")
        return None
