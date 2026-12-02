-- ============================================================================
-- STEP 1 of 3 (plus one optional step): create the website database (tables, security, file stores).
-- Supabase Dashboard -> SQL Editor, on a NEW project. Safe to run again: nothing is deleted.
--
--   project_categories       map pin colours / industries           visitors read, admins change
--   map_projects             map pins and case studies              admins only; visitors use public_projects() / public_case_studies()
--   website_content          editable page text and photos          visitors read, admins change
--   website_content_history  history of publishes                   admins only
--   contact_inquiries        website enquiries, synced to HubSpot   visitors may only submit; admins read
--   file stores         inquiry-files, site-images, project-files (private)
--
-- Afterwards: 2_starter_content.sql, then 3_hubspot_connection.sql (and, optionally, 4_import_from_hubspot.sql).
-- Then switch OFF public sign-ups (Authentication settings): every signed-in account is a website administrator.
-- ============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ── 1. Categories ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.project_categories (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  color      TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── 2. Projects: map pins and case studies ─────────────────────────────────
CREATE TABLE IF NOT EXISTS public.map_projects (
  id                 TEXT PRIMARY KEY,
  title              TEXT NOT NULL,
  category_id        TEXT REFERENCES public.project_categories(id) ON DELETE SET NULL,
  method             TEXT NOT NULL DEFAULT 'UAV magnetometry',
  method_tags        TEXT,
  location           TEXT,
  location_precision TEXT NOT NULL DEFAULT 'regional' CHECK (location_precision IN ('regional', 'local', 'exact')),
  latitude           NUMERIC(9, 6),
  longitude          NUMERIC(9, 6),
  public_summary     TEXT,
  -- case study
  case_study_type    TEXT NOT NULL DEFAULT 'none' CHECK (case_study_type IN ('none', 'article')),
  slug               TEXT UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  organization       TEXT,
  survey_date        DATE,
  challenge          TEXT,
  methodology        TEXT,
  results            TEXT,
  limits             TEXT,
  flight_altitude    TEXT,
  sensor_array       TEXT,
  links              JSONB NOT NULL DEFAULT '[]'::JSONB CHECK (jsonb_typeof(links) = 'array'),
  cover_image        TEXT,
  cover_alt          TEXT,
  heatmap_image      TEXT,
  heatmap_alt        TEXT,
  image_credit       TEXT,
  attribution        TEXT,
  featured           BOOLEAN NOT NULL DEFAULT FALSE,
  -- Draft / Active / Archived (show_on_map follows state)
  state              TEXT NOT NULL DEFAULT 'draft' CHECK (state IN ('draft', 'active', 'archived')),
  show_on_map        BOOLEAN NOT NULL DEFAULT FALSE,
  -- ownership record and approvals: never sent to visitors
  source_reference   TEXT,
  claim_owner        TEXT,
  clearance          TEXT CHECK (clearance IN ('public', 'nda', 'partner_review')),
  content_language   TEXT NOT NULL DEFAULT 'English',
  reviewed_on        DATE,
  next_review_on     DATE,
  approved_by          TEXT, approved_on          DATE, approved_at          TIMESTAMPTZ,
  location_approved_by TEXT, location_approved_on DATE, location_approved_at TIMESTAMPTZ,
  media_approved_by    TEXT, media_approved_on    DATE, media_approved_at    TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── 3. Website content ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.website_content (
  key             TEXT PRIMARY KEY,
  section         TEXT NOT NULL,
  type            TEXT NOT NULL DEFAULT 'text' CHECK (type IN ('text', 'richtext', 'image')),
  draft_value     TEXT,
  published_value TEXT,
  alt_text        TEXT,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_site_content_section ON public.website_content (section);

CREATE TABLE IF NOT EXISTS public.website_content_history (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author           TEXT NOT NULL,
  revision_summary TEXT,
  snapshot         JSONB NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── 4. Project rules: state, approvals, ownership record ───────────────────
CREATE OR REPLACE FUNCTION public.project_visibility() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.show_on_map := (NEW.state = 'active');
  NEW.updated_at := now();
  RETURN NEW;
END $$;

-- The three separately approved groups of public content. Keep in step with APPROVALS in src/content/projectModel.js.
CREATE OR REPLACE FUNCTION public.project_public_content(p public.map_projects) RETURNS JSONB
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT jsonb_build_array(
    COALESCE(p.title, ''), COALESCE(p.category_id, ''), COALESCE(p.method, ''), COALESCE(p.method_tags, ''),
    COALESCE(p.location, ''), COALESCE(p.public_summary, ''), p.case_study_type, COALESCE(p.organization, ''),
    p.survey_date, COALESCE(p.challenge, ''), COALESCE(p.methodology, ''), COALESCE(p.results, ''),
    COALESCE(p.limits, ''), COALESCE(p.flight_altitude, ''), COALESCE(p.sensor_array, ''), p.links,
    COALESCE(p.attribution, ''));
$$;

CREATE OR REPLACE FUNCTION public.project_location_content(p public.map_projects) RETURNS JSONB
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT jsonb_build_array(p.latitude, p.longitude, p.location_precision);
$$;

CREATE OR REPLACE FUNCTION public.project_media_content(p public.map_projects) RETURNS JSONB
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT jsonb_build_array(
    COALESCE(p.cover_image, ''), COALESCE(p.cover_alt, ''), COALESCE(p.heatmap_image, ''),
    COALESCE(p.heatmap_alt, ''), COALESCE(p.image_credit, ''));
$$;

-- Changing a group clears its approval; Active needs every approval that applies.
CREATE OR REPLACE FUNCTION public.project_approval() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  missing TEXT[] := ARRAY[]::TEXT[];
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF public.project_public_content(NEW) IS DISTINCT FROM public.project_public_content(OLD)
       AND NEW.approved_at IS NOT DISTINCT FROM OLD.approved_at THEN
      NEW.approved_by := NULL; NEW.approved_on := NULL; NEW.approved_at := NULL;
    END IF;
    IF public.project_location_content(NEW) IS DISTINCT FROM public.project_location_content(OLD)
       AND NEW.location_approved_at IS NOT DISTINCT FROM OLD.location_approved_at THEN
      NEW.location_approved_by := NULL; NEW.location_approved_on := NULL; NEW.location_approved_at := NULL;
    END IF;
    IF public.project_media_content(NEW) IS DISTINCT FROM public.project_media_content(OLD)
       AND NEW.media_approved_at IS NOT DISTINCT FROM OLD.media_approved_at THEN
      NEW.media_approved_by := NULL; NEW.media_approved_on := NULL; NEW.media_approved_at := NULL;
    END IF;
  END IF;

  IF NEW.state = 'active' THEN
    IF NEW.approved_on IS NULL OR btrim(COALESCE(NEW.approved_by, '')) = '' THEN
      missing := missing || 'Text approved'::TEXT;
    END IF;
    IF (NEW.latitude IS NOT NULL OR NEW.longitude IS NOT NULL)
       AND (NEW.location_approved_on IS NULL OR btrim(COALESCE(NEW.location_approved_by, '')) = '') THEN
      missing := missing || 'Pin position approved'::TEXT;
    END IF;
    IF (COALESCE(NEW.cover_image, '') <> '' OR COALESCE(NEW.heatmap_image, '') <> '')
       AND (NEW.media_approved_on IS NULL OR btrim(COALESCE(NEW.media_approved_by, '')) = '') THEN
      missing := missing || 'Photos approved'::TEXT;
    END IF;
    IF cardinality(missing) > 0 THEN
      RAISE EXCEPTION 'Tick % before making this project active.', array_to_string(missing, ', ');
    END IF;
  END IF;
  RETURN NEW;
END $$;

-- Keep in step with governanceGaps() in src/content/projectModel.js.
CREATE OR REPLACE FUNCTION public.project_governance() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  missing TEXT[] := ARRAY[]::TEXT[];
BEGIN
  IF NEW.state <> 'active' THEN
    RETURN NEW;
  END IF;
  IF NEW.clearance IN ('nda', 'partner_review') THEN
    RAISE EXCEPTION 'Only projects cleared as Public can be active. Keep NDA and partner-review projects in Draft or Archived.';
  END IF;
  IF btrim(COALESCE(NEW.public_summary, '')) = '' THEN missing := missing || 'a summary'::TEXT; END IF;
  IF btrim(COALESCE(NEW.category_id, '')) = '' THEN missing := missing || 'a category'::TEXT; END IF;
  IF btrim(COALESCE(NEW.location, '')) = '' THEN missing := missing || 'a location'::TEXT; END IF;
  IF btrim(COALESCE(NEW.content_language, '')) = '' THEN missing := missing || 'the language'::TEXT; END IF;
  IF btrim(COALESCE(NEW.source_reference, '')) = '' THEN missing := missing || 'a source reference'::TEXT; END IF;
  IF btrim(COALESCE(NEW.claim_owner, '')) = '' THEN missing := missing || 'a claim owner'::TEXT; END IF;
  IF NEW.clearance IS NULL THEN missing := missing || 'a clearance of Public'::TEXT; END IF;
  IF NEW.reviewed_on IS NULL THEN missing := missing || 'the last technical review date'::TEXT; END IF;
  IF NEW.next_review_on IS NULL THEN missing := missing || 'the next review date'::TEXT; END IF;
  IF cardinality(missing) > 0 THEN
    RAISE EXCEPTION 'Before making this project active, add: %.', array_to_string(missing, ', ');
  END IF;
  IF NEW.next_review_on <= NEW.reviewed_on THEN
    RAISE EXCEPTION 'The next review date must be after the last technical review date.';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS projects_approval ON public.map_projects;
CREATE TRIGGER projects_approval BEFORE INSERT OR UPDATE ON public.map_projects
  FOR EACH ROW EXECUTE FUNCTION public.project_approval();
DROP TRIGGER IF EXISTS projects_governance ON public.map_projects;
CREATE TRIGGER projects_governance BEFORE INSERT OR UPDATE ON public.map_projects
  FOR EACH ROW EXECUTE FUNCTION public.project_governance();
DROP TRIGGER IF EXISTS projects_visibility ON public.map_projects;
CREATE TRIGGER projects_visibility BEFORE INSERT OR UPDATE ON public.map_projects
  FOR EACH ROW EXECUTE FUNCTION public.project_visibility();

-- ── 5. What visitors read: active projects, public columns only ────────────
-- Keep in step with publicProject() and publicCaseStudy() in src/content/projectModel.js.
CREATE OR REPLACE FUNCTION public.public_projects() RETURNS SETOF JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'id', p.id, 'title', p.title, 'category_id', COALESCE(p.category_id, ''), 'method', COALESCE(p.method, ''),
    'method_tags', COALESCE(p.method_tags, ''), 'location', COALESCE(p.location, ''),
    'location_precision', p.location_precision, 'public_summary', COALESCE(p.public_summary, ''),
    'lat', p.latitude, 'lng', p.longitude, 'show_on_map', TRUE)
    FROM public.map_projects p WHERE p.state = 'active' ORDER BY p.title;
$$;

CREATE OR REPLACE FUNCTION public.public_case_studies() RETURNS SETOF JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'id', p.id, 'project_id', p.id, 'slug', p.slug, 'mode', p.case_study_type, 'title', p.title, 'tag', '',
    'sector', COALESCE(p.category_id, ''), 'organization', COALESCE(p.organization, ''), 'method', COALESCE(p.method, ''),
    'method_tags', COALESCE(p.method_tags, ''), 'location', COALESCE(p.location, ''),
    'survey_date', COALESCE(p.survey_date::TEXT, ''), 'summary', COALESCE(p.public_summary, ''),
    'challenge', COALESCE(p.challenge, ''), 'methodology', COALESCE(p.methodology, ''),
    'results', COALESCE(p.results, ''), 'limits', COALESCE(p.limits, ''),
    'flight_altitude', COALESCE(p.flight_altitude, ''), 'sensor_array', COALESCE(p.sensor_array, ''),
    'links', p.links, 'cover_image', COALESCE(p.cover_image, ''),
    'cover_alt', COALESCE(p.cover_alt, ''), 'heatmap_image', COALESCE(p.heatmap_image, ''),
    'heatmap_alt', COALESCE(p.heatmap_alt, ''), 'image_credit', COALESCE(p.image_credit, ''),
    'attribution', COALESCE(p.attribution, ''), 'featured', p.featured)
    FROM public.map_projects p
   WHERE p.state = 'active' AND p.case_study_type <> 'none' AND p.slug IS NOT NULL
   ORDER BY p.featured DESC, p.title;
$$;
GRANT EXECUTE ON FUNCTION public.public_projects()     TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.public_case_studies() TO anon, authenticated;

-- ── 6. Enquiries ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.contact_inquiries (
  id                       UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
  name                     TEXT        NOT NULL,
  email                    TEXT        NOT NULL,
  phone                    TEXT,
  notes                    TEXT,                       -- the visitor's message
  kmz_file_path            TEXT,                       -- exact object path in the inquiry-files bucket
  kmz_public_url           TEXT,                       -- non-expiring link (the sync derives the HubSpot link from the path)
  kmz_file_name            TEXT,                       -- original file name, for display
  hubspot_contact_id       TEXT,                       -- HubSpot record id, used for updates and deletes
  organization             TEXT,
  job_title                TEXT,
  company_domain           TEXT,
  industry                 TEXT,
  project_type             TEXT,
  project_location         TEXT,
  timeline                 TEXT,
  budget_range             TEXT,
  services_of_interest     TEXT[]      NOT NULL DEFAULT '{}',
  preferred_contact_method TEXT,
  -- where the enquiry came from
  page_path                TEXT,
  referrer                 TEXT,
  utm_source               TEXT,
  utm_medium               TEXT,
  utm_campaign             TEXT,
  utm_term                 TEXT,
  utm_content              TEXT,
  -- consent evidence (the timestamp comes from the database clock)
  marketing_consent        BOOLEAN     NOT NULL DEFAULT FALSE,
  consent_text             TEXT,
  consent_timestamp        TIMESTAMPTZ DEFAULT now(),
  -- true when the sync CREATED the HubSpot contact, so it is the only case in which the website may delete it
  hubspot_created_by_sync  BOOLEAN     NOT NULL DEFAULT FALSE,
  -- sync bookkeeping, written only by the sync-hubspot function
  sync_status              TEXT        NOT NULL DEFAULT 'pending'
                           CONSTRAINT inquiries_sync_status_chk CHECK (sync_status IN ('pending','processing','synced','failed','requires_attention')),
  sync_attempts            INTEGER     NOT NULL DEFAULT 0,
  next_retry_at            TIMESTAMPTZ,
  locked_at                TIMESTAMPTZ,
  last_synced_at           TIMESTAMPTZ,
  alerted_at               TIMESTAMPTZ,
  sync_error               TEXT,                       -- sanitised: never contains an email address
  hubspot_company_id       TEXT,
  hubspot_note_id          TEXT,
  hubspot_task_id          TEXT,
  company_status           TEXT,
  followup_status          TEXT,
  -- where the row came from: 'website' = the contact form; 'hubspot' = a contact added by hand in HubSpot (4_import_from_hubspot.sql).
  -- The sync function ignores 'hubspot' rows, so they are never sent back to HubSpot.
  source                   TEXT        NOT NULL DEFAULT 'website' CONSTRAINT inquiries_source_chk CHECK (source IN ('website', 'hubspot')),
  -- set when the linked HubSpot contact stops existing; the row is only deleted after a waiting period (sync-hubspot function)
  hubspot_missing_since    TIMESTAMPTZ,
  -- the public key can insert, so the database itself rejects bad data
  CONSTRAINT inquiries_valid_email CHECK (char_length(email) <= 254 AND email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  CONSTRAINT inquiries_valid_file_path CHECK (
    kmz_file_path IS NULL
    OR kmz_file_path ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-[A-Za-z0-9._-]{1,150}\.(kmz|kml|zip)$'
  ),
  CONSTRAINT inquiries_field_lengths CHECK (
        char_length(btrim(name)) BETWEEN 1 AND 200
    AND char_length(COALESCE(phone, ''))          <= 50
    AND char_length(COALESCE(job_title, ''))      <= 200
    AND char_length(COALESCE(organization, ''))   <= 200
    AND char_length(COALESCE(company_domain, '')) <= 253
    AND char_length(COALESCE(notes, ''))          <= 10000
    AND char_length(COALESCE(consent_text, ''))   <= 1000
    AND char_length(COALESCE(kmz_public_url, '')) <= 600
  )
);
CREATE INDEX IF NOT EXISTS inquiries_hubspot_contact_idx ON public.contact_inquiries (hubspot_contact_id) WHERE hubspot_contact_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS inquiries_unsynced_idx        ON public.contact_inquiries (created_at)         WHERE sync_status <> 'synced';
CREATE UNIQUE INDEX IF NOT EXISTS inquiries_note_unique  ON public.contact_inquiries (hubspot_note_id) WHERE hubspot_note_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS inquiries_task_unique  ON public.contact_inquiries (hubspot_task_id) WHERE hubspot_task_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS inquiries_email_idx           ON public.contact_inquiries (lower(email));

-- counts only, for the dashboard: the public key never reads enquiry rows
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
    'stalled',          count(*) FILTER (WHERE sync_status <> 'synced' AND created_at < now() - interval '15 minutes'),
    'linked',           count(*) FILTER (WHERE hubspot_contact_id IS NOT NULL),
    'unlinked',         count(*) FILTER (WHERE hubspot_contact_id IS NULL)
  ) FROM public.contact_inquiries;
$$;
GRANT EXECUTE ON FUNCTION public.inquiry_sync_health() TO anon, authenticated;

-- the lock: two overlapping runs can never process the same enquiry. Only the sync function may call these.
CREATE OR REPLACE FUNCTION public.claim_inquiry_for_sync(p_id UUID, p_force BOOLEAN DEFAULT FALSE)
RETURNS SETOF public.contact_inquiries
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.contact_inquiries
     SET sync_status = 'processing', sync_attempts = sync_attempts + 1, locked_at = now()
   WHERE id = p_id
     AND sync_status <> 'synced'
     AND (locked_at IS NULL OR locked_at < now() - interval '10 minutes')
     AND (p_force OR next_retry_at IS NULL OR next_retry_at <= now())
  RETURNING *;
$$;

CREATE OR REPLACE FUNCTION public.claim_due_inquiries(p_limit INTEGER DEFAULT 20)
RETURNS SETOF public.contact_inquiries
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  WITH due AS (
    SELECT id FROM public.contact_inquiries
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
  UPDATE public.contact_inquiries i
     SET sync_status = 'processing', sync_attempts = i.sync_attempts + 1, locked_at = now()
    FROM due WHERE i.id = due.id
  RETURNING i.*;
$$;
REVOKE ALL ON FUNCTION public.claim_inquiry_for_sync(UUID, BOOLEAN) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_due_inquiries(INTEGER)         FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_inquiry_for_sync(UUID, BOOLEAN) TO service_role;
GRANT EXECUTE ON FUNCTION public.claim_due_inquiries(INTEGER)         TO service_role;

-- ── 7. Row level security ──────────────────────────────────────────────────
ALTER TABLE public.project_categories        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.map_projects          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.website_content      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.website_content_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_inquiries         ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS categories_public_read   ON public.project_categories;
DROP POLICY IF EXISTS categories_admin_write   ON public.project_categories;
DROP POLICY IF EXISTS projects_admin_write     ON public.map_projects;
DROP POLICY IF EXISTS site_content_public_read ON public.website_content;
DROP POLICY IF EXISTS site_content_admin_write ON public.website_content;
DROP POLICY IF EXISTS content_revisions_admin  ON public.website_content_history;
DROP POLICY IF EXISTS inquiries_anon_insert    ON public.contact_inquiries;
DROP POLICY IF EXISTS inquiries_staff_select   ON public.contact_inquiries;
DROP POLICY IF EXISTS inquiries_staff_update   ON public.contact_inquiries;
DROP POLICY IF EXISTS inquiries_staff_delete   ON public.contact_inquiries;

CREATE POLICY categories_public_read   ON public.project_categories   FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY categories_admin_write   ON public.project_categories   FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY projects_admin_write     ON public.map_projects     FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY site_content_public_read ON public.website_content FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY site_content_admin_write ON public.website_content FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY content_revisions_admin  ON public.website_content_history FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- visitors may submit, but may not pre-fill any HubSpot link or sync column
CREATE POLICY inquiries_anon_insert ON public.contact_inquiries
  FOR INSERT TO anon, authenticated
  WITH CHECK (
        source = 'website' AND hubspot_contact_id IS NULL AND hubspot_created_by_sync = FALSE
    AND hubspot_company_id IS NULL AND hubspot_note_id IS NULL AND hubspot_task_id IS NULL
    AND company_status IS NULL AND followup_status IS NULL
    AND sync_status = 'pending' AND sync_attempts = 0
    AND next_retry_at IS NULL AND locked_at IS NULL AND last_synced_at IS NULL AND alerted_at IS NULL AND sync_error IS NULL
    AND hubspot_missing_since IS NULL
  );
CREATE POLICY inquiries_staff_select ON public.contact_inquiries FOR SELECT TO authenticated USING (true);
CREATE POLICY inquiries_staff_update ON public.contact_inquiries FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY inquiries_staff_delete ON public.contact_inquiries FOR DELETE TO authenticated USING (true);

-- ── 8. File stores ─────────────────────────────────────────────────────────
-- inquiry-files: a visitor can upload one boundary file; anyone with its unguessable link can open it; no listing
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('inquiry-files', 'inquiry-files', true, 52428800)
ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = 52428800;
-- site-images: website pictures
INSERT INTO storage.buckets (id, name, public) VALUES ('site-images', 'site-images', true)
ON CONFLICT (id) DO UPDATE SET public = true;
-- project-files: private; managed in the Supabase dashboard (no access rules, so the website cannot reach it)
INSERT INTO storage.buckets (id, name, public) VALUES ('project-files', 'project-files', false)
ON CONFLICT (id) DO UPDATE SET public = false;

DROP POLICY IF EXISTS "inquiry files anon upload" ON storage.objects;
CREATE POLICY "inquiry files anon upload" ON storage.objects
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    bucket_id = 'inquiry-files'
    AND name ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-[A-Za-z0-9._-]{1,150}$'
    AND lower(storage.extension(name)) IN ('kmz', 'kml', 'zip')
  );
DROP POLICY IF EXISTS "site images public read" ON storage.objects;
DROP POLICY IF EXISTS "site images admin write" ON storage.objects;
CREATE POLICY "site images public read" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'site-images');
CREATE POLICY "site images admin write" ON storage.objects FOR ALL TO authenticated USING (bucket_id = 'site-images') WITH CHECK (bucket_id = 'site-images');

-- ── 9. Live updates in the admin ───────────────────────────────────────────
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.map_projects;     EXCEPTION WHEN OTHERS THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.website_content; EXCEPTION WHEN OTHERS THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.project_categories;   EXCEPTION WHEN OTHERS THEN NULL; END $$;

NOTIFY pgrst, 'reload schema';

COMMIT;
