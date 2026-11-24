-- ============================================================================
-- 3XMAG Technologies — BASELINE SCHEMA  (single source of truth)
-- Migration: 20261201000000_baseline.sql
--
-- Creates everything the app needs in a NEW, empty Supabase project:
--   tables:    categories, projects (map entries), site_content, content_revisions, inquiries
--   functions: claim_inquiry_for_sync, claim_due_inquiries, inquiry_sync_health
--   security:  row-level security (public read of website data, admin-only writes,
--              insert-only inquiries), storage buckets + policies
--   realtime:  projects, site_content, categories
--
-- Run order for a new project:  this file, then follow docs/MIGRATING.md
-- (create admin users, turn OFF public sign-ups, deploy the hubspot-sync function).
--
-- Not idempotent by design: run it ONCE on an empty database.
-- To wipe an existing project first, run supabase/reset/drop_all_public_tables.sql.
-- Superseded files live in supabase/archive/ for history only; do not run them.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ── 1. Categories (map pin colours / sectors) ──────────────────────────────
CREATE TABLE public.categories (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  color      TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.categories (id, name, color) VALUES
  ('cat_mining',        'Mining & Critical Minerals', '#EAB308'),
  ('cat_defense',       'Defense & Government',       '#DC2626'),
  ('cat_environmental', 'Environmental & Forestry',   '#16A34A'),
  ('cat_collaboration', 'Academic & Collaboration',   '#2563EB');

-- ── 2. Projects = entries on the public interactive map ────────────────────
-- Column names match src/lib/supabaseService.js (latitude/longitude plus lat/lng aliases).
CREATE TABLE public.projects (
  id                TEXT PRIMARY KEY,
  title             TEXT NOT NULL,
  method            TEXT NOT NULL DEFAULT 'UAV Aeromagnetics',
  status            TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  stage             TEXT NOT NULL DEFAULT 'planning' CHECK (stage IN ('planning', 'data_collection', 'processing', 'delivery')),
  location          TEXT,
  latitude          NUMERIC(9, 6),
  longitude         NUMERIC(9, 6),
  lat               NUMERIC(9, 6),
  lng               NUMERIC(9, 6),
  start_date        DATE,
  expected_delivery DATE,
  show_on_map       BOOLEAN NOT NULL DEFAULT FALSE,
  category_id       TEXT REFERENCES public.categories(id) ON DELETE SET NULL,
  pin_color         TEXT,
  public_summary    TEXT,
  private_notes     TEXT,
  private_details   TEXT,
  lead_name         TEXT,
  lead_email        TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_projects_show_map ON public.projects (show_on_map);

-- ── 3. Website content (CMS) ───────────────────────────────────────────────
CREATE TABLE public.site_content (
  key             TEXT PRIMARY KEY,
  section         TEXT NOT NULL,
  type            TEXT NOT NULL DEFAULT 'text' CHECK (type IN ('text', 'richtext', 'image')),
  draft_value     TEXT,
  published_value TEXT,
  alt_text        TEXT,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_site_content_section ON public.site_content (section);

CREATE TABLE public.content_revisions (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author           TEXT NOT NULL,
  revision_summary TEXT,
  snapshot         JSONB NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── 4. Website inquiries (+ HubSpot sync bookkeeping) ──────────────────────
-- A person may submit many inquiries: email is intentionally NOT unique.
CREATE TABLE public.inquiries (
  id                       TEXT PRIMARY KEY,
  submission_id            UUID NOT NULL UNIQUE,                 -- duplicate-submission guard
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  submission_date          TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  full_name                TEXT NOT NULL,
  email                    TEXT NOT NULL,
  phone                    TEXT,
  job_title                TEXT,
  organization             TEXT,
  company_domain           TEXT,
  preferred_contact_method TEXT,

  industry                 TEXT,
  project_type             TEXT,
  project_location         TEXT,
  scope_size               TEXT,
  timeline                 TEXT,
  budget_range             TEXT,
  services_of_interest     TEXT[] NOT NULL DEFAULT '{}',
  existing_datasets        TEXT,
  comments                 TEXT,                                 -- the visitor's message
  aoi_file_name            TEXT,
  attachments              JSONB NOT NULL DEFAULT '[]'::jsonb,

  page_path                TEXT,
  referrer                 TEXT,
  utm_source               TEXT,
  utm_medium               TEXT,
  utm_campaign             TEXT,
  utm_term                 TEXT,
  utm_content              TEXT,

  -- consent evidence, separate from the inquiry itself
  marketing_consent        BOOLEAN NOT NULL DEFAULT FALSE,
  consent_text             TEXT,
  consent_timestamp        TIMESTAMPTZ,

  -- HubSpot sync bookkeeping (ids only; HubSpot is the CRM)
  sync_status              TEXT NOT NULL DEFAULT 'pending'
                             CHECK (sync_status IN ('pending', 'processing', 'synced', 'failed', 'requires_attention', 'skipped')),
  sync_attempts            INTEGER NOT NULL DEFAULT 0,
  next_retry_at            TIMESTAMPTZ,
  locked_at                TIMESTAMPTZ,
  last_synced_at           TIMESTAMPTZ,
  alerted_at               TIMESTAMPTZ,
  sync_error               TEXT,                                 -- sanitized: no emails / message text
  hubspot_contact_id       TEXT,
  hubspot_company_id       TEXT,
  hubspot_note_id          TEXT,
  hubspot_task_id          TEXT,
  company_status           TEXT,   -- no_domain | invalid_domain | ambiguous | not_found | matched | created
  followup_status          TEXT NOT NULL DEFAULT 'queued' CHECK (followup_status IN ('queued', 'created'))
);

CREATE UNIQUE INDEX uq_inquiries_hubspot_note_id ON public.inquiries (hubspot_note_id) WHERE hubspot_note_id IS NOT NULL;
CREATE UNIQUE INDEX uq_inquiries_hubspot_task_id ON public.inquiries (hubspot_task_id) WHERE hubspot_task_id IS NOT NULL;
CREATE INDEX idx_inquiries_sync_due ON public.inquiries (sync_status, next_retry_at) WHERE sync_status IN ('pending', 'failed', 'processing');
CREATE INDEX idx_inquiries_contact  ON public.inquiries (hubspot_contact_id);
CREATE INDEX idx_inquiries_email    ON public.inquiries (lower(email));

-- ── 5. Atomic claim functions (service role only) ──────────────────────────
CREATE FUNCTION public.claim_inquiry_for_sync(p_id TEXT, p_force BOOLEAN DEFAULT FALSE)
RETURNS SETOF public.inquiries LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.inquiries i
     SET sync_status = 'processing', locked_at = now(), sync_attempts = i.sync_attempts + 1
   WHERE i.id = p_id
     AND (
           (i.sync_status IN ('pending', 'failed') AND (i.next_retry_at IS NULL OR i.next_retry_at <= now()))
        OR (i.sync_status = 'processing' AND i.locked_at < now() - interval '10 minutes')
        OR (p_force AND i.sync_status = 'requires_attention')
         )
  RETURNING i.*;
$$;

CREATE FUNCTION public.claim_due_inquiries(p_limit INTEGER DEFAULT 20)
RETURNS SETOF public.inquiries LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  WITH due AS (
    SELECT id FROM public.inquiries
     WHERE (sync_status IN ('pending', 'failed') AND (next_retry_at IS NULL OR next_retry_at <= now()))
        OR (sync_status = 'processing' AND locked_at < now() - interval '10 minutes')
     ORDER BY created_at
     LIMIT p_limit
     FOR UPDATE SKIP LOCKED
  )
  UPDATE public.inquiries i
     SET sync_status = 'processing', locked_at = now(), sync_attempts = i.sync_attempts + 1
    FROM due WHERE i.id = due.id
  RETURNING i.*;
$$;

REVOKE ALL ON FUNCTION public.claim_inquiry_for_sync(TEXT, BOOLEAN) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_due_inquiries(INTEGER)          FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_inquiry_for_sync(TEXT, BOOLEAN) TO service_role;
GRANT EXECUTE ON FUNCTION public.claim_due_inquiries(INTEGER)          TO service_role;

-- Dashboard health: COUNTS ONLY, so the public key never needs to read inquiry rows.
CREATE FUNCTION public.inquiry_sync_health() RETURNS JSONB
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

-- ── 6. Row level security ──────────────────────────────────────────────────
ALTER TABLE public.categories        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_content      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiries         ENABLE ROW LEVEL SECURITY;

-- Inquiries: the public site may only INSERT. Nobody reads them through the public key
-- (they contain personal data); the Edge Function uses the service role.
CREATE POLICY inquiries_public_insert ON public.inquiries FOR INSERT TO anon, authenticated WITH CHECK (true);

-- Website tables: the public site may READ; only signed-in admins (Supabase Auth) may write.
-- IMPORTANT: also turn OFF "Allow new users to sign up" (Authentication -> Sign In / Providers -> Email)
-- and create admin users by hand, otherwise anyone could register as an admin.
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['categories', 'projects', 'site_content'] LOOP
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO anon, authenticated USING (true)', t || '_public_read', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (true) WITH CHECK (true)', t || '_admin_write', t);
  END LOOP;
END $$;
CREATE POLICY content_revisions_admin ON public.content_revisions FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- ── 7. Realtime (admin console listens for these) ──────────────────────────
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.projects;     EXCEPTION WHEN OTHERS THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.site_content; EXCEPTION WHEN OTHERS THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.categories;   EXCEPTION WHEN OTHERS THEN NULL; END $$;

-- ── 8. Storage buckets (idempotent; existing files are NOT deleted) ────────
INSERT INTO storage.buckets (id, name, public) VALUES
  ('inquiry-attachments', 'inquiry-attachments', true),
  ('site-images',         'site-images',         true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Allow uploads and read for site images" ON storage.objects;
DROP POLICY IF EXISTS "site images public read" ON storage.objects;
DROP POLICY IF EXISTS "site images admin write" ON storage.objects;
CREATE POLICY "site images public read" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'site-images');
CREATE POLICY "site images admin write" ON storage.objects FOR ALL TO authenticated USING (bucket_id = 'site-images') WITH CHECK (bucket_id = 'site-images');
DROP POLICY IF EXISTS "Allow file uploads for project files" ON storage.objects;

-- inquiry-attachments: visitors may upload a boundary file (.kmz/.kml/.pdf/...) and files are readable by link.
-- (Without these policies the form still saves the inquiry, but the file upload silently fails.)
DROP POLICY IF EXISTS "Allow public uploads to inquiry attachments" ON storage.objects;
DROP POLICY IF EXISTS "Allow public read for inquiry attachments" ON storage.objects;
CREATE POLICY "Allow public uploads to inquiry attachments" ON storage.objects FOR INSERT TO anon, authenticated WITH CHECK (bucket_id = 'inquiry-attachments');
CREATE POLICY "Allow public read for inquiry attachments" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'inquiry-attachments');
