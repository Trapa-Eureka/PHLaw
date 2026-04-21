-- ============================================================
-- Migration: counsel columns + court_type
-- 실행 위치: Supabase SQL Editor
-- 목적: 변호사/검사 이름 저장 + CA 항소법원 판결 구분
-- ============================================================

-- 1. counsel 컬럼 추가
ALTER TABLE jurisprudence
  ADD COLUMN IF NOT EXISTS counsel_petitioner  TEXT[]  DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS counsel_respondent  TEXT[]  DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS court_type          TEXT    DEFAULT 'SC';   -- 'SC' | 'CA'

-- 2. GIN 인덱스 (배열 검색용)
CREATE INDEX IF NOT EXISTS jurisprudence_counsel_pet_idx
  ON jurisprudence USING GIN (counsel_petitioner);

CREATE INDEX IF NOT EXISTS jurisprudence_counsel_res_idx
  ON jurisprudence USING GIN (counsel_respondent);

-- 3. court_type 인덱스
CREATE INDEX IF NOT EXISTS jurisprudence_court_type_idx
  ON jurisprudence (court_type);

-- 4. 기존 행 기본값 설정 (기존 SC 판결 전부 'SC')
UPDATE jurisprudence SET court_type = 'SC' WHERE court_type IS NULL;

-- 완료 확인
SELECT
  COUNT(*)                                   AS total,
  COUNT(*) FILTER (WHERE court_type = 'SC')  AS sc_count,
  COUNT(*) FILTER (WHERE court_type = 'CA')  AS ca_count,
  COUNT(*) FILTER (WHERE counsel_petitioner IS NOT NULL) AS has_counsel
FROM jurisprudence;
