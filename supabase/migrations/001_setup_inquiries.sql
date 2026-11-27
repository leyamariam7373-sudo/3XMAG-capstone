-- ============================================================================
-- 3XMAG Technologies: inquiries table + file bucket for the HubSpot sync pipeline
-- Migration: 001_setup_inquiries.sql
--
-- Creates:
--   * public.inquiries         every website inquiry (one row per submission)
--   * storage bucket inquiry-files   public, unguessable UUID file names, only .kmz / .kml / .zip, 50 MB max
--   * Row Level Security       visitors may INSERT only; signed-in staff (and the service role) read / change / delete
--   * public.inquiry_sync_health()   counts only, for the admin dashboard card
--
-- Safe on an existing project: an older, differently shaped `inquiries` table is RENAMED to
-- inquiries_legacy_<yyyymmdd> (its rows are kept, never dropped), and the previous retry job and helper
-- functions are removed. Drop the legacy table yourself when you no longer need it.
--
-- After running this file:  docs/MIGRATING.md (deploy the functions, create the HubSpot property, connect the webhook).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ── 0. Retire the previous design (all guarded, so a fresh project skips it) ──
DO $$
BEGIN
  -- older table shape -> keep the data under a new name
  IF to_regclass('public.inquiries') IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns
                      WHERE table_schema = 'public' AND table_name = 'inquiries' AND column_name = 'kmz_file_path') THEN
    EXECUTE format('ALTER TABLE public.inquiries RENAME TO %I', 'inquiries_legacy_' || to_char(now(), 'YYYYMMDD'));
  END IF;

  -- the 5-minute retry job of the previous version
  IF to_regclass('cron.job') IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'hubspot-sync-retry') THEN
      PERFORM cron.unschedule('hubspot-sync-retry');
    END IF;
  END IF;
END $$;

DROP FUNCTION IF EXISTS public.claim_inquiry_for_sync(TEXT, BOOLEAN);
DROP FUNCTION IF EXISTS public.claim_due_inquiries(INTEGER);

-- ── 1. The inquiries table ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.inquiries (
  id                       UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at               TIMESTAMPTZ NOT NULL DEFAULT now(),

  name                     TEXT        NOT NULL,
  email                    TEXT        NOT NULL,
  phone                    TEXT,
  notes                    TEXT,                       -- the visitor's message

  kmz_file_path            TEXT,                       -- exact object path in the inquiry-files bucket
  kmz_public_url           TEXT,                       -- non-expiring link (the sync derives the HubSpot link from the path)
  hubspot_contact_id       TEXT,                       -- HubSpot record id, used for updates and deletes

  -- wizard fields beyond the basics (saved here; summarised into HubSpot's Message property)
  kmz_file_name            TEXT,                       -- original file name, for display
  organization             TEXT,
  job_title                TEXT,
  company_domain           TEXT,
  industry                 TEXT,
  project_type             TEXT,
  project_location         TEXT,
  timeline                 TEXT,
  budget_range             TEXT,
  services_of_interest     TEXT[]      NOT NULL DEFAULT '{}',
  existing_datasets        TEXT,
  preferred_contact_method TEXT,

  -- where the inquiry came from
  page_path                TEXT,
  referrer                 TEXT,
  utm_source               TEXT,
  utm_medium               TEXT,
  utm_campaign             TEXT,
  utm_term                 TEXT,
  utm_content              TEXT,

  -- consent evidence, separate from the inquiry itself (timestamp comes from the database clock)
  marketing_consent        BOOLEAN     NOT NULL DEFAULT FALSE,
  consent_text             TEXT,
  consent_timestamp        TIMESTAMPTZ DEFAULT now(),

  -- true when the sync CREATED the HubSpot contact (so deleting the last inquiry may delete it);
  -- false when the contact already existed in HubSpot (so it is never deleted by the website)
  hubspot_created_by_sync  BOOLEAN     NOT NULL DEFAULT FALSE,

  -- sync bookkeeping, written only by the sync-hubspot function (the insert policy below forces defaults)
  sync_status              TEXT        NOT NULL DEFAULT 'pending'
                           CONSTRAINT inquiries_sync_status_chk CHECK (sync_status IN ('pending','processing','synced','failed','requires_attention')),
  sync_attempts            INTEGER     NOT NULL DEFAULT 0,
  next_retry_at            TIMESTAMPTZ,                -- earliest time the next automatic retry may run (exponential backoff)
  locked_at                TIMESTAMPTZ,                -- set while a run owns the row (expires after 10 minutes)
  last_synced_at           TIMESTAMPTZ,
  alerted_at               TIMESTAMPTZ,                -- the one-time "needs attention" alert has been sent
  sync_error               TEXT,                       -- sanitised: never contains an email address
  hubspot_company_id       TEXT,
  hubspot_note_id          TEXT,                       -- exactly one note per inquiry
  hubspot_task_id          TEXT,                       -- exactly one follow-up task per inquiry (when configured)
  company_status           TEXT,                       -- matched | created | not_found | no_domain | invalid_domain | ambiguous
  followup_status          TEXT,                       -- created | queued (visible on the dashboard when no task could be created)

  -- Server-side validation: the public key can insert, so the database itself rejects bad data.
  CONSTRAINT inquiries_valid_email CHECK (char_length(email) <= 254 AND email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  CONSTRAINT inquiries_valid_file_path CHECK (
    kmz_file_path IS NULL
    OR kmz_file_path ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-[A-Za-z0-9._-]{1,150}\.(kmz|kml|zip)$'
  ),
  CONSTRAINT inquiries_field_lengths CHECK (
        char_length(btrim(name)) BETWEEN 1 AND 200
    AND char_length(COALESCE(phone, ''))             <= 50
    AND char_length(COALESCE(job_title, ''))         <= 200
    AND char_length(COALESCE(organization, ''))      <= 200
    AND char_length(COALESCE(company_domain, ''))    <= 253
    AND char_length(COALESCE(notes, ''))             <= 10000
    AND char_length(COALESCE(existing_datasets, '')) <= 10000
    AND char_length(COALESCE(consent_text, ''))      <= 1000
    AND char_length(COALESCE(kmz_public_url, ''))    <= 600
  )
);

-- If an earlier run of this file created the table without the sync columns, add them (no-op on a fresh table).
ALTER TABLE public.inquiries
  ADD COLUMN IF NOT EXISTS sync_status        TEXT        NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS sync_attempts      INTEGER     NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS next_retry_at      TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS locked_at          TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_synced_at     TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS alerted_at         TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS sync_error         TEXT,
  ADD COLUMN IF NOT EXISTS hubspot_company_id TEXT,
  ADD COLUMN IF NOT EXISTS hubspot_note_id    TEXT,
  ADD COLUMN IF NOT EXISTS hubspot_task_id    TEXT,
  ADD COLUMN IF NOT EXISTS company_status     TEXT,
  ADD COLUMN IF NOT EXISTS followup_status    TEXT;

CREATE INDEX IF NOT EXISTS inquiries_hubspot_contact_idx ON public.inquiries (hubspot_contact_id) WHERE hubspot_contact_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS inquiries_unsynced_idx        ON public.inquiries (created_at)         WHERE sync_status <> 'synced';
-- At most one inquiry may own a given HubSpot note / task: a second run can never attach the same one twice.
CREATE UNIQUE INDEX IF NOT EXISTS inquiries_note_unique  ON public.inquiries (hubspot_note_id) WHERE hubspot_note_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS inquiries_task_unique  ON public.inquiries (hubspot_task_id) WHERE hubspot_task_id IS NOT NULL;
-- A person may submit many inquiries: email is deliberately NOT unique.
CREATE INDEX IF NOT EXISTS inquiries_email_idx           ON public.inquiries (lower(email));

-- ── 2. Row Level Security ───────────────────────────────────────────────────
ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS inquiries_anon_insert   ON public.inquiries;
DROP POLICY IF EXISTS inquiries_staff_select  ON public.inquiries;
DROP POLICY IF EXISTS inquiries_staff_update  ON public.inquiries;
DROP POLICY IF EXISTS inquiries_staff_delete  ON public.inquiries;

-- Visitors may submit, but may NOT pre-fill any HubSpot link or sync column: otherwise a forged row could make the sync skip
-- work, or later make the delete webhook remove somebody else's HubSpot contact, note or task.
CREATE POLICY inquiries_anon_insert ON public.inquiries
  FOR INSERT TO anon, authenticated
  WITH CHECK (
        hubspot_contact_id IS NULL AND hubspot_created_by_sync = FALSE
    AND hubspot_company_id IS NULL AND hubspot_note_id IS NULL AND hubspot_task_id IS NULL
    AND company_status IS NULL AND followup_status IS NULL
    AND sync_status = 'pending' AND sync_attempts = 0
    AND next_retry_at IS NULL AND locked_at IS NULL AND last_synced_at IS NULL AND alerted_at IS NULL AND sync_error IS NULL
  );

-- Only signed-in staff can read, change or delete (the service role bypasses RLS and does the same for the functions).
CREATE POLICY inquiries_staff_select ON public.inquiries FOR SELECT TO authenticated USING (true);
CREATE POLICY inquiries_staff_update ON public.inquiries FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY inquiries_staff_delete ON public.inquiries FOR DELETE TO authenticated USING (true);

-- ── 3. Storage bucket for uploaded KMZ / KML / ZIP files ────────────────────
-- Public bucket: a file can be opened by anyone who has its link, and the link never expires, so HubSpot staff can open it
-- later. The file name starts with a random UUID, so a link cannot be guessed. There is deliberately NO select policy, so
-- nobody can LIST the bucket with the public key.
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('inquiry-files', 'inquiry-files', true, 52428800)            -- 50 MiB
ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = 52428800;

DROP POLICY IF EXISTS "inquiry files anon upload" ON storage.objects;
CREATE POLICY "inquiry files anon upload" ON storage.objects
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    bucket_id = 'inquiry-files'
    AND name ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-[A-Za-z0-9._-]{1,150}$'
    AND lower(storage.extension(name)) IN ('kmz', 'kml', 'zip')
  );

-- Close the old bucket from the previous version (its files are kept; it just stops being listable or public).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'inquiry-attachments') THEN
    UPDATE storage.buckets SET public = false WHERE id = 'inquiry-attachments';
  END IF;
END $$;
DROP POLICY IF EXISTS "Allow public read for inquiry attachments"   ON storage.objects;
DROP POLICY IF EXISTS "Allow public uploads to inquiry attachments" ON storage.objects;

-- ── 4. Dashboard health: COUNTS ONLY, so the public key never reads inquiry rows ──
CREATE OR REPLACE FUNCTION public.inquiry_sync_health() RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'total',            count(*),
    'pending',          count(*) FILTER (WHERE sync_status = 'pending'),
    'processing',       count(*) FILTER (WHERE sync_status = 'processing'),
    'synced',           count(*) FILTER (WHERE sync_status = 'synced'),
    'failed',           count(*) FILTER (WHERE sync_status = 'failed'),
    'requiresAttention',count(*) FILTER (WHERE sync_status = 'requires_attention'),
    'followupsQueued',  count(*) FILTER (WHERE sync_status = 'synced' AND followup_status = 'queued'),
    -- not synced 15 minutes after submission: the retry should have fixed it by now
    'stalled',          count(*) FILTER (WHERE sync_status <> 'synced' AND created_at < now() - interval '15 minutes'),
    'linked',           count(*) FILTER (WHERE hubspot_contact_id IS NOT NULL),
    'unlinked',         count(*) FILTER (WHERE hubspot_contact_id IS NULL)
  ) FROM public.inquiries;
$$;
GRANT EXECUTE ON FUNCTION public.inquiry_sync_health() TO anon, authenticated;

-- ── 5. Atomic claim (the lock): two overlapping runs can never process the same inquiry ──
-- Only the service role (the Edge Function) may call these.
DROP FUNCTION IF EXISTS public.claim_inquiry_for_sync(UUID, BOOLEAN);
CREATE FUNCTION public.claim_inquiry_for_sync(p_id UUID, p_force BOOLEAN DEFAULT FALSE)
RETURNS SETOF public.inquiries
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.inquiries
     SET sync_status = 'processing', sync_attempts = sync_attempts + 1, locked_at = now()
   WHERE id = p_id
     AND sync_status <> 'synced'
     AND (locked_at IS NULL OR locked_at < now() - interval '10 minutes')
     AND (p_force OR next_retry_at IS NULL OR next_retry_at <= now())
  RETURNING *;
$$;

-- Everything that is due: failed and past its backoff, never started for 2+ minutes, or stuck in 'processing' with an expired lock.
-- 'requires_attention' is never retried automatically: it needs a person.
DROP FUNCTION IF EXISTS public.claim_due_inquiries(INTEGER);
CREATE FUNCTION public.claim_due_inquiries(p_limit INTEGER DEFAULT 20)
RETURNS SETOF public.inquiries
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  WITH due AS (
    SELECT id FROM public.inquiries
     WHERE sync_status IN ('pending', 'failed', 'processing')
       AND (locked_at IS NULL OR locked_at < now() - interval '10 minutes')
       AND (
            (sync_status = 'failed'  AND (next_retry_at IS NULL OR next_retry_at <= now()))
         OR (sync_status = 'pending' AND created_at < now() - interval '2 minutes')
         OR  sync_status = 'processing'
       )
     ORDER BY created_at
     LIMIT p_limit
     FOR UPDATE SKIP LOCKED
  )
  UPDATE public.inquiries i
     SET sync_status = 'processing', sync_attempts = i.sync_attempts + 1, locked_at = now()
    FROM due WHERE i.id = due.id
  RETURNING i.*;
$$;

REVOKE ALL ON FUNCTION public.claim_inquiry_for_sync(UUID, BOOLEAN) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_due_inquiries(INTEGER)         FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_inquiry_for_sync(UUID, BOOLEAN) TO service_role;
GRANT EXECUTE ON FUNCTION public.claim_due_inquiries(INTEGER)         TO service_role;
