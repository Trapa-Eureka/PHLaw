-- ============================================================
-- Migration: reference_materials 테이블
-- 실행 위치: Supabase SQL Editor
-- 목적: 교재/리뷰어/SC개별의견/소송규칙 등 참고자료 저장
-- ============================================================

CREATE TABLE IF NOT EXISTS reference_materials (
  id             UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  title          TEXT        NOT NULL,
  author         TEXT,
  law_subject    TEXT,       -- 'civil_law' | 'criminal_law' | 'labor_law' | 'taxation' | 'remedial_law' | 'political_law' | 'commercial_law' | 'general'
  category       TEXT        NOT NULL,  -- 'sc_opinion' | 'rules_of_court' | 'codal' | 'textbook' | 'bar_reviewer' | 'case_digest' | 'admin_issuance'
  source_type    TEXT        NOT NULL DEFAULT 'reference',  -- 'public_domain' | 'reference'
  chunk_index    INT         DEFAULT 0,
  content        TEXT,       -- 전문 (public_domain만), reference는 NULL
  content_snippet TEXT,      -- 최대 300자 발췌 (모든 유형 — 답변 출처 표시용)
  embedding      VECTOR(1024),
  source_file    TEXT,       -- 원본 파일 경로 (예: "3. BAR REVIEWERS/UST Golden Notes Civil Law.pdf")
  created_at     TIMESTAMPTZ DEFAULT NOW()
);

-- 저작권 자료: 서버(service_role)만 접근한다. 정책은 만들지 않는다.
ALTER TABLE reference_materials ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE reference_materials FROM PUBLIC, anon, authenticated;

-- 벡터 검색 인덱스
CREATE INDEX IF NOT EXISTS reference_materials_embedding_idx
  ON reference_materials USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);

-- 카테고리 / subject 인덱스
CREATE INDEX IF NOT EXISTS reference_materials_category_idx ON reference_materials (category);
CREATE INDEX IF NOT EXISTS reference_materials_subject_idx  ON reference_materials (law_subject);
CREATE INDEX IF NOT EXISTS reference_materials_type_idx     ON reference_materials (source_type);

-- ── RPC: match_reference_materials ──────────────────────────
CREATE OR REPLACE FUNCTION match_reference_materials(
  query_embedding  VECTOR(1024),
  match_count      INT     DEFAULT 5,
  match_threshold  FLOAT   DEFAULT 0.3
)
RETURNS TABLE (
  id               UUID,
  title            TEXT,
  author           TEXT,
  law_subject      TEXT,
  category         TEXT,
  source_type      TEXT,
  chunk_index      INT,
  content          TEXT,
  content_snippet  TEXT,
  source_file      TEXT,
  similarity       FLOAT
)
LANGUAGE SQL STABLE AS $$
  SELECT
    id, title, author, law_subject, category, source_type,
    chunk_index, content, content_snippet, source_file,
    1 - (embedding <=> query_embedding) AS similarity
  FROM reference_materials
  WHERE embedding IS NOT NULL
    AND 1 - (embedding <=> query_embedding) >= match_threshold
  ORDER BY embedding <=> query_embedding
  LIMIT match_count;
$$;

-- 확인 쿼리
SELECT COUNT(*) AS total FROM reference_materials;
