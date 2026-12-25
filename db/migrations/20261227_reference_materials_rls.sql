-- 참고자료에는 저작권 자료의 발췌·임베딩이 있으므로 브라우저(anon/authenticated)의 직접 접근을 막는다.
-- 정책은 만들지 않는다. 앱 서버와 수집 스크립트는 RLS를 우회하는 service_role 만 사용한다.
-- Run in Supabase SQL Editor.

ALTER TABLE IF EXISTS public.reference_materials ENABLE ROW LEVEL SECURITY;

-- 대시보드에서 만든 허용 정책이 남아 있어도 막히도록 테이블 권한도 회수한다.
DO $$
BEGIN
  IF to_regclass('public.reference_materials') IS NOT NULL THEN
    REVOKE ALL ON TABLE public.reference_materials FROM PUBLIC, anon, authenticated;
  END IF;
END;
$$;
