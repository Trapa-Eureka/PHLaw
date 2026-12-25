FROM python:3.11-slim

# 시스템 의존성: tesseract OCR + 폰트 + patchright 브라우저 필요 라이브러리
RUN apt-get update && apt-get install -y --no-install-recommends \
    tesseract-ocr \
    tesseract-ocr-eng \
    libglib2.0-0 \
    libnss3 \
    libnspr4 \
    libatk1.0-0 \
    libatk-bridge2.0-0 \
    libcups2 \
    libdrm2 \
    libxkbcommon0 \
    libxcomposite1 \
    libxdamage1 \
    libxfixes3 \
    libxrandr2 \
    libgbm1 \
    libasound2 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# patchright 브라우저 설치 (실패하면 빌드를 멈춘다)
RUN python -m patchright install --with-deps chromium

COPY . .

CMD ["python", "run_all.py", "--update"]
