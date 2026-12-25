-- Supabase 는 public 스키마의 새 함수에 anon/authenticated 실행 권한을 직접 부여하므로
-- FROM PUBLIC 만으로는 회수되지 않는다. 삭제·정리 함수는 서버(service_role)만 실행한다.
-- Run in Supabase SQL Editor (after 20261003_privacy_retention.sql).

BEGIN;

REVOKE ALL ON FUNCTION public.purge_expired_privacy_data() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.delete_user_personal_data(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_expired_privacy_data() TO service_role;
GRANT EXECUTE ON FUNCTION public.delete_user_personal_data(uuid) TO service_role;

COMMIT;
