-- 검색어 원문에는 이름·사건 내용이 섞일 수 있으므로 브라우저(anon/authenticated)의 직접 접근을 막는다.
-- 앱 서버는 service_role 로만 search_log 를 사용한다.
-- Run in Supabase SQL Editor.

ALTER TABLE IF EXISTS public.search_log ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF to_regclass('public.search_log') IS NOT NULL THEN
    REVOKE ALL ON TABLE public.search_log FROM PUBLIC, anon, authenticated;
  END IF;
END;
$$;
