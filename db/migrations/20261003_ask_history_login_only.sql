-- Ask history privacy policy
-- 로그인 사용자만 질문·답변 히스토리를 보관한다.
-- 실행 전 기존 데이터와 운영 백업을 확인한다.

BEGIN;

-- 과거 정책으로 저장된 익명 질문·답변 제거
DELETE FROM public.ask_history
WHERE user_id IS NULL;

-- 익명 행을 허용하지 않도록 스키마를 정책과 일치시킴
ALTER TABLE public.ask_history
  ALTER COLUMN user_id SET NOT NULL;

-- 과거 익명 추적용 컬럼이 남아 있다면 제거
ALTER TABLE public.ask_history
  DROP COLUMN IF EXISTS ip_hash;

COMMIT;
