-- Lawyer directory remains disabled while privacy, verification, and opt-out
-- procedures are being reviewed. Block direct public Supabase reads as well.

BEGIN;

ALTER TABLE IF EXISTS public.lawyers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "lawyers_public_read" ON public.lawyers;
DROP POLICY IF EXISTS "lawyers_service_write" ON public.lawyers;

CREATE POLICY "lawyers_service_role_only"
  ON public.lawyers
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

COMMIT;
