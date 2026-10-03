"""로컬로 내려받은 LTO PDF를 admin_issuances에 등록한다.

사용 예:
  python ingest_lto_local.py \
    --file downloads/lto/LTO-CC-2025-External-v2.pdf \
    --source-url https://lto.gov.ph/wp-content/uploads/2025/09/LTO-CC-2025-External-v2.pdf \
    --title "LTO Citizen's Charter 2025 — Foreign Driver's License Conversion" \
    --issuance-no "LTO Citizen's Charter 2025" \
    --date-issued 2025-09-01
"""

import argparse
import asyncio
import logging
from datetime import datetime
from pathlib import Path

from dotenv import load_dotenv

from parsers.docx_parser import auto_convert
from utils.ingest import upsert_admin_issuance

load_dotenv()
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
logger = logging.getLogger("ingest_lto_local")


async def ingest(args: argparse.Namespace) -> None:
    file_path = Path(args.file).expanduser().resolve()
    if not file_path.is_file():
        raise FileNotFoundError(f"파일을 찾을 수 없습니다: {file_path}")
    if file_path.suffix.lower() != ".pdf":
        raise ValueError("LTO 로컬 등록은 PDF 파일만 지원합니다.")

    logger.info("PDF 변환 시작: %s", file_path)
    markdown_content = auto_convert(str(file_path))
    if not markdown_content or len(markdown_content.strip()) < 100:
        raise RuntimeError("PDF에서 충분한 텍스트를 추출하지 못했습니다. OCR 결과를 확인하세요.")

    record = {
        "issuing_agency": "LTO",
        "issuance_type": "other",
        "issuance_no": args.issuance_no,
        "title": args.title,
        "date_issued": args.date_issued,
        "source_url": args.source_url,
        "document_format": "pdf",
        "markdown_content": markdown_content[:20000],
        "scraped_at": datetime.utcnow().isoformat(),
    }

    record_id, status = await upsert_admin_issuance(record)
    logger.info("LTO 로컬 등록 완료: status=%s, id=%s, title=%s", status, record_id, args.title)


def main() -> None:
    parser = argparse.ArgumentParser(description="로컬 LTO PDF를 Supabase admin_issuances에 등록")
    parser.add_argument("--file", required=True, help="로컬 PDF 경로")
    parser.add_argument("--source-url", required=True, help="공식 LTO 원본 URL")
    parser.add_argument("--title", required=True, help="DB에 표시할 문서 제목")
    parser.add_argument("--issuance-no", default=None, help="행정자료 번호")
    parser.add_argument("--date-issued", default=None, help="발행일 YYYY-MM-DD")
    asyncio.run(ingest(parser.parse_args()))


if __name__ == "__main__":
    main()
