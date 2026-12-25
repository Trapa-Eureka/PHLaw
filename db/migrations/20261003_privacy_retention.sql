-- PHLaw privacy retention and deletion operations.
-- Run this migration in Supabase SQL Editor before enabling the retention cron.

BEGIN;

CREATE OR REPLACE FUNCTION public.purge_expired_privacy_data()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'ask_log', 'api_rate_limit', 'contract_review_log',
    'compliance_check_log', 'search_log'
  ] LOOP
    IF to_regclass(format('public.%I', table_name)) IS NOT NULL THEN
      EXECUTE format(
        'DELETE FROM public.%I WHERE created_at < now() - interval ''30 days''',
        table_name
      );
    END IF;
  END LOOP;

  IF to_regclass('public.security_logs') IS NOT NULL THEN
    DELETE FROM public.security_logs WHERE blocked_at < now() - interval '90 days';
  END IF;

  IF to_regclass('public.visitor_logs') IS NOT NULL THEN
    DELETE FROM public.visitor_logs WHERE visited_at < now() - interval '90 days';
  END IF;

  IF to_regclass('public.summarize_log') IS NOT NULL THEN
    DELETE FROM public.summarize_log WHERE created_at < now() - interval '90 days';
  END IF;

  IF to_regclass('public.ai_feedback') IS NOT NULL THEN
    DELETE FROM public.ai_feedback WHERE created_at < now() - interval '365 days';
  END IF;

  IF to_regclass('public.compare_history') IS NOT NULL THEN
    DELETE FROM public.compare_history
    WHERE user_id IS NULL AND created_at < now() - interval '30 days';
  END IF;

  -- After the five-year accounting/legal period, minimize payment records.
  -- Keep only the non-identifying transaction status/amount fields where possible.
  IF to_regclass('public.payment_requests') IS NOT NULL THEN
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'payment_requests'
        AND column_name = 'user_id' AND is_nullable = 'YES'
    ) THEN
      EXECUTE 'UPDATE public.payment_requests SET user_id = NULL WHERE created_at < now() - interval ''5 years''';
    END IF;
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'payment_requests'
        AND column_name = 'form_data' AND is_nullable = 'YES'
    ) THEN
      EXECUTE 'UPDATE public.payment_requests SET form_data = NULL WHERE created_at < now() - interval ''5 years''';
    END IF;
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'payment_requests'
        AND column_name = 'gcash_ref'
    ) THEN
      EXECUTE 'UPDATE public.payment_requests SET gcash_ref = ''REDACTED-'' || id::text WHERE created_at < now() - interval ''5 years''';
    END IF;
  END IF;

  FOREACH table_name IN ARRAY ARRAY[
    'ask_history', 'contract_review_history', 'compliance_checks',
    'compare_history', 'document_learning_records'
  ] LOOP
    IF to_regclass(format('public.%I', table_name)) IS NOT NULL THEN
      EXECUTE format(
        'DELETE FROM public.%I WHERE created_at < now() - interval ''730 days''',
        table_name
      );
    END IF;
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_user_personal_data(target_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  table_name text;
BEGIN
  IF target_user_id IS NULL THEN
    RAISE EXCEPTION 'target_user_id is required';
  END IF;

  FOREACH table_name IN ARRAY ARRAY[
    'ask_history', 'contract_review_history', 'compliance_checks',
    'compare_history', 'document_learning_records', 'ai_feedback',
    'ask_log', 'contract_review_log', 'compliance_check_log',
    'summarize_log', 'api_rate_limit'
  ] LOOP
    IF to_regclass(format('public.%I', table_name)) IS NOT NULL THEN
      EXECUTE format('DELETE FROM public.%I WHERE user_id = $1', table_name)
      USING target_user_id;
    END IF;
  END LOOP;

  -- Payment records may be retained for accounting/legal purposes. Remove the
  -- account link where the deployed schema allows it, but retain the minimum
  -- legally necessary transaction record.
  IF to_regclass('public.payment_requests') IS NOT NULL
     AND EXISTS (
       SELECT 1 FROM information_schema.columns
       WHERE table_schema = 'public'
         AND table_name = 'payment_requests'
         AND column_name = 'user_id'
         AND is_nullable = 'YES'
     ) THEN
    EXECUTE 'UPDATE public.payment_requests SET user_id = NULL WHERE user_id = $1'
    USING target_user_id;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.purge_expired_privacy_data() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.delete_user_personal_data(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_expired_privacy_data() TO service_role;
GRANT EXECUTE ON FUNCTION public.delete_user_personal_data(uuid) TO service_role;

COMMIT;
