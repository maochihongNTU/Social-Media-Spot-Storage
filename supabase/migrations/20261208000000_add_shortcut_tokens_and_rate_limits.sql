-- ==============================================================================
-- Migration: 20261208000000_add_shortcut_tokens_and_rate_limits.sql
-- Purpose:
--   1. Add revocable per-user SHA-256 hashed tokens for iPhone Shortcut / Quick Ingest
--   2. Add persistent serverless rate-limiting table + atomic RPC for API FinOps protection
-- Issues: #1, #3 (Milestone v0.1.1)
--
-- Rollback SQL (run in Supabase SQL Editor if reverting this migration):
--   REVOKE EXECUTE ON FUNCTION public.consume_rate_limit(TEXT, INTEGER, INTEGER) FROM service_role;
--   DROP FUNCTION IF EXISTS public.consume_rate_limit(TEXT, INTEGER, INTEGER);
--   DROP TABLE IF EXISTS public.api_rate_limits;
--   DROP TABLE IF EXISTS public.shortcut_tokens;
-- ==============================================================================

-- 1. Revocable per-user Shortcut API tokens (only SHA-256 hash is stored)
CREATE TABLE IF NOT EXISTS public.shortcut_tokens (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  token_prefix TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  last_used_at TIMESTAMP WITH TIME ZONE,
  revoked_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS idx_shortcut_tokens_user_active
  ON public.shortcut_tokens(user_id)
  WHERE revoked_at IS NULL;

ALTER TABLE public.shortcut_tokens ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'shortcut_tokens'
      AND policyname = 'Users can manage their own shortcut_tokens'
  ) THEN
    CREATE POLICY "Users can manage their own shortcut_tokens"
      ON public.shortcut_tokens
      FOR ALL
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

-- 2. Persistent API Rate Limits (service_role only; prevents Gemini & Google Maps abuse)
CREATE TABLE IF NOT EXISTS public.api_rate_limits (
  bucket_key TEXT PRIMARY KEY,
  window_start TIMESTAMP WITH TIME ZONE NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.api_rate_limits ENABLE ROW LEVEL SECURITY;
-- No anon/authenticated policies: table is inaccessible to client roles and only mutated via service_role RPC.

CREATE OR REPLACE FUNCTION public.consume_rate_limit(
  p_bucket_key TEXT,
  p_window_seconds INTEGER,
  p_max_requests INTEGER
)
RETURNS TABLE (
  allowed BOOLEAN,
  remaining INTEGER,
  retry_after_seconds INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now TIMESTAMP WITH TIME ZONE := timezone('utc'::text, now());
  v_window INTERVAL := make_interval(secs => p_window_seconds);
  v_row public.api_rate_limits%ROWTYPE;
  v_retry INTEGER;
BEGIN
  INSERT INTO public.api_rate_limits (bucket_key, window_start, request_count, updated_at)
  VALUES (p_bucket_key, v_now, 1, v_now)
  ON CONFLICT (bucket_key) DO UPDATE
    SET
      window_start = CASE
        WHEN public.api_rate_limits.window_start + v_window <= v_now THEN v_now
        ELSE public.api_rate_limits.window_start
      END,
      request_count = CASE
        WHEN public.api_rate_limits.window_start + v_window <= v_now THEN 1
        ELSE public.api_rate_limits.request_count + 1
      END,
      updated_at = v_now
  RETURNING * INTO v_row;

  IF v_row.request_count <= p_max_requests THEN
    RETURN QUERY SELECT TRUE, GREATEST(0, p_max_requests - v_row.request_count), 0;
  ELSE
    v_retry := GREATEST(1, CEIL(EXTRACT(EPOCH FROM ((v_row.window_start + v_window) - v_now)))::INTEGER);
    RETURN QUERY SELECT FALSE, 0, v_retry;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_rate_limit(TEXT, INTEGER, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.consume_rate_limit(TEXT, INTEGER, INTEGER) FROM anon;
REVOKE ALL ON FUNCTION public.consume_rate_limit(TEXT, INTEGER, INTEGER) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.consume_rate_limit(TEXT, INTEGER, INTEGER) TO service_role;
