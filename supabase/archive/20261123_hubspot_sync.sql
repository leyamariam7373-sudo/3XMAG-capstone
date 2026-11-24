-- ============================================================================
-- 3XMAG Technologies — HubSpot inquiry sync
-- Migration: 20261123_hubspot_sync.sql   (idempotent, safe to re-run)
-- Run in: Supabase Dashboard → SQL Editor
--
-- Supabase keeps the website's own inquiry store plus sync bookkeeping.
-- HubSpot remains the CRM (contacts, companies, deals, tasks). We do NOT mirror
-- HubSpot records here, only their ids.
--
-- Existing data is preserved: no table or row is dropped. Inquiries created
-- before this migration are marked sync_status = 'skipped' so they are never
-- pushed to HubSpot automatically.
-- ============================================================================

-- ── 1. Inquiry event fields ────────────────────────────────────────────────
ALTER TABLE public.inquiries
  ADD COLUMN IF NOT EXISTS submission_id      UUID,
  ADD COLUMN IF NOT EXISTS job_title          TEXT,
  ADD COLUMN IF NOT EXISTS company_domain     TEXT,
  ADD COLUMN IF NOT EXISTS page_path          TEXT,
  ADD COLUMN IF NOT EXISTS referrer           TEXT,
  ADD COLUMN IF NOT EXISTS utm_source         TEXT,
  ADD COLUMN IF NOT EXISTS utm_medium         TEXT,
  ADD COLUMN IF NOT EXISTS utm_campaign       TEXT,
  ADD COLUMN IF NOT EXISTS utm_term           TEXT,
  ADD COLUMN IF NOT EXISTS utm_content        TEXT,
  ADD COLUMN IF NOT EXISTS comments           TEXT,
  ADD COLUMN IF NOT EXISTS attachments        JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Some deployments only have submission_date. Ensure created_at exists (backfilled from it).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = 'public' AND table_name = 'inquiries' AND column_name = 'created_at') THEN
    ALTER TABLE public.inquiries ADD COLUMN created_at TIMESTAMPTZ DEFAULT NOW();
    IF EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = 'public' AND table_name = 'inquiries' AND column_name = 'submission_date') THEN
      EXECUTE 'UPDATE public.inquiries SET created_at = COALESCE(submission_date, now())';
    END IF;
  END IF;
END $$;

-- ── 2. Consent evidence (kept separate from the inquiry itself) ────────────
ALTER TABLE public.inquiries
  ADD COLUMN IF NOT EXISTS marketing_consent    BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS consent_text         TEXT,
  ADD COLUMN IF NOT EXISTS consent_timestamp    TIMESTAMPTZ;

-- ── 3. Sync bookkeeping ────────────────────────────────────────────────────
-- Pre-existing inquiries get 'skipped' (see header). New rows default to 'pending'.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'inquiries' AND column_name = 'hubspot_sync_status')
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'inquiries' AND column_name = 'sync_status') THEN
    -- Earlier draft of this migration: carry the column over instead of losing it.
    ALTER TABLE public.inquiries RENAME COLUMN hubspot_sync_status TO sync_status;
    ALTER TABLE public.inquiries ALTER COLUMN sync_status DROP DEFAULT;
    UPDATE public.inquiries SET sync_status = 'skipped' WHERE sync_status = 'pending' AND hubspot_contact_id IS NULL;
  ELSIF NOT EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'inquiries' AND column_name = 'sync_status') THEN
    ALTER TABLE public.inquiries ADD COLUMN sync_status TEXT;
    UPDATE public.inquiries SET sync_status = 'skipped';
  END IF;
END $$;

ALTER TABLE public.inquiries DROP CONSTRAINT IF EXISTS inquiries_hubspot_sync_status_check; -- earlier draft
ALTER TABLE public.inquiries
  ALTER COLUMN sync_status SET DEFAULT 'pending',
  ALTER COLUMN sync_status SET NOT NULL;

ALTER TABLE public.inquiries
  ADD COLUMN IF NOT EXISTS sync_attempts      INTEGER     NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS next_retry_at      TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS locked_at          TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_synced_at     TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS alerted_at         TIMESTAMPTZ,     -- when the 'needs attention' alert was sent
  ADD COLUMN IF NOT EXISTS sync_error         TEXT,            -- sanitized: no emails / message text
  ADD COLUMN IF NOT EXISTS hubspot_contact_id TEXT,
  ADD COLUMN IF NOT EXISTS hubspot_company_id TEXT,
  ADD COLUMN IF NOT EXISTS hubspot_note_id    TEXT,
  ADD COLUMN IF NOT EXISTS hubspot_task_id    TEXT,
  -- no_domain | invalid_domain | ambiguous | not_found | matched | created
  ADD COLUMN IF NOT EXISTS company_status     TEXT,
  -- queued = follow-up still owed (task not created yet) | created
  ADD COLUMN IF NOT EXISTS followup_status    TEXT        NOT NULL DEFAULT 'queued';

ALTER TABLE public.inquiries DROP CONSTRAINT IF EXISTS inquiries_sync_status_check;
ALTER TABLE public.inquiries
  ADD CONSTRAINT inquiries_sync_status_check
  CHECK (sync_status IN ('pending', 'processing', 'synced', 'failed', 'requires_attention', 'skipped'));

ALTER TABLE public.inquiries DROP CONSTRAINT IF EXISTS inquiries_followup_status_check;
ALTER TABLE public.inquiries
  ADD CONSTRAINT inquiries_followup_status_check
  CHECK (followup_status IN ('queued', 'created'));

-- ── 4. Duplicate protection + indexes ──────────────────────────────────────
-- Existing rows have no submission id; give each one so the unique index can be built.
UPDATE public.inquiries SET submission_id = gen_random_uuid() WHERE submission_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_inquiries_submission_id
  ON public.inquiries (submission_id);

-- One CRM note / task per inquiry, even if two workers raced.
CREATE UNIQUE INDEX IF NOT EXISTS uq_inquiries_hubspot_note_id
  ON public.inquiries (hubspot_note_id) WHERE hubspot_note_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_inquiries_hubspot_task_id
  ON public.inquiries (hubspot_task_id) WHERE hubspot_task_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_inquiries_sync_due
  ON public.inquiries (sync_status, next_retry_at)
  WHERE sync_status IN ('pending', 'failed', 'processing');
CREATE INDEX IF NOT EXISTS idx_inquiries_contact
  ON public.inquiries (hubspot_contact_id);
-- A person may submit many inquiries: email is deliberately NOT unique.
CREATE INDEX IF NOT EXISTS idx_inquiries_email_lower
  ON public.inquiries (lower(email));

-- ── 5. Atomic claim functions (prevent concurrent duplicate processing) ────
-- Only the server-side Edge Function (service role) may call these.

-- Claim one inquiry. Returns the row only if the caller won the claim.
--   * pending / failed rows whose retry time has arrived
--   * 'processing' rows whose lock is stale (worker crashed) after 10 minutes
--   * requires_attention rows only when p_force is true (operator re-drive)
CREATE OR REPLACE FUNCTION public.claim_inquiry_for_sync(p_id TEXT, p_force BOOLEAN DEFAULT FALSE)
RETURNS SETOF public.inquiries
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.inquiries i
     SET sync_status   = 'processing',
         locked_at     = now(),
         sync_attempts = i.sync_attempts + 1
   WHERE i.id = p_id
     AND (
           (i.sync_status IN ('pending', 'failed') AND (i.next_retry_at IS NULL OR i.next_retry_at <= now()))
        OR (i.sync_status = 'processing' AND i.locked_at < now() - interval '10 minutes')
        OR (p_force AND i.sync_status = 'requires_attention')
         )
  RETURNING i.*;
$$;

-- Claim up to p_limit due inquiries for the scheduled retry worker.
CREATE OR REPLACE FUNCTION public.claim_due_inquiries(p_limit INTEGER DEFAULT 20)
RETURNS SETOF public.inquiries
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  WITH due AS (
    SELECT id FROM public.inquiries
     WHERE (sync_status IN ('pending', 'failed') AND (next_retry_at IS NULL OR next_retry_at <= now()))
        OR (sync_status = 'processing' AND locked_at < now() - interval '10 minutes')
     ORDER BY created_at
     LIMIT p_limit
     FOR UPDATE SKIP LOCKED
  )
  UPDATE public.inquiries i
     SET sync_status   = 'processing',
         locked_at     = now(),
         sync_attempts = i.sync_attempts + 1
    FROM due
   WHERE i.id = due.id
  RETURNING i.*;
$$;

REVOKE ALL ON FUNCTION public.claim_inquiry_for_sync(TEXT, BOOLEAN) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_due_inquiries(INTEGER)          FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_inquiry_for_sync(TEXT, BOOLEAN) TO service_role;
GRANT EXECUTE ON FUNCTION public.claim_due_inquiries(INTEGER)          TO service_role;

-- Dashboard health: COUNTS ONLY, so the public key never needs to read inquiry rows.
CREATE OR REPLACE FUNCTION public.inquiry_sync_health() RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'total',              count(*),
    'pending',            count(*) FILTER (WHERE sync_status = 'pending'),
    'processing',         count(*) FILTER (WHERE sync_status = 'processing'),
    'synced',             count(*) FILTER (WHERE sync_status = 'synced'),
    'failed',             count(*) FILTER (WHERE sync_status = 'failed'),
    'requires_attention', count(*) FILTER (WHERE sync_status = 'requires_attention'),
    'skipped',            count(*) FILTER (WHERE sync_status = 'skipped'),
    'followupsQueued',    count(*) FILTER (WHERE sync_status = 'synced' AND followup_status = 'queued'),
    'stalled',            count(*) FILTER (WHERE sync_status IN ('pending', 'failed')
                                           AND COALESCE(next_retry_at, created_at) < now() - interval '30 minutes')
  ) FROM public.inquiries;
$$;
GRANT EXECUTE ON FUNCTION public.inquiry_sync_health() TO anon, authenticated;

-- NOTE: the legacy hubspot_deal_id / hubspot_synced_at / hubspot_error columns from an
-- earlier draft (if you applied it) are left untouched and unused. Deals are NOT created
-- from website inquiries; sales staff create them in HubSpot.
