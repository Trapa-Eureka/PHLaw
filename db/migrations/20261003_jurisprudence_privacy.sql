-- PH-Law jurisprudence privacy hardening.
-- Run in Supabase SQL Editor before production deployment.

ALTER TABLE public.jurisprudence ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read jurisprudence" ON public.jurisprudence;

-- Do not keep person-centered counsel indexes extracted from case text.
ALTER TABLE public.jurisprudence
  DROP COLUMN IF EXISTS counsel_petitioner,
  DROP COLUMN IF EXISTS counsel_respondent;

-- Browser clients do not need direct access to case-search RPCs.
-- The Next.js server uses the service role for case retrieval.
REVOKE EXECUTE ON FUNCTION public.match_jurisprudence(vector, integer, double precision)
  FROM anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.search_jurisprudence(vector, integer)
  FROM anon, authenticated;

