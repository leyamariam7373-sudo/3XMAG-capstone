-- ============================================================================
-- 3XMAG Technologies — BASELINE SCHEMA  (single source of truth)
-- Migration: 20261201000000_baseline.sql
--
-- Creates the website's own data in a NEW, empty Supabase project:
--   tables:    categories, projects (map entries), site_content, content_revisions
--   security:  row-level security (public read of website data, admin-only writes), the site-images storage bucket
--   realtime:  projects, site_content, categories
--
-- Inquiries (table, file bucket, HubSpot sync) are created by 001_setup_inquiries.sql. The two files do not depend on each
-- other, so either order works.
--
-- Run order for a new project:  this file, then follow docs/MIGRATING.md
-- (create admin users, turn OFF public sign-ups, deploy the sync-hubspot function).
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

-- ── 6. Row level security ──────────────────────────────────────────────────
ALTER TABLE public.categories        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_content      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_revisions ENABLE ROW LEVEL SECURITY;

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

-- ── 8. Storage: site images (public, so the website can display them; only admins may change them) ──
INSERT INTO storage.buckets (id, name, public) VALUES ('site-images', 'site-images', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Allow uploads and read for site images" ON storage.objects;
DROP POLICY IF EXISTS "site images public read" ON storage.objects;
DROP POLICY IF EXISTS "site images admin write" ON storage.objects;
CREATE POLICY "site images public read" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'site-images');
CREATE POLICY "site images admin write" ON storage.objects FOR ALL TO authenticated USING (bucket_id = 'site-images') WITH CHECK (bucket_id = 'site-images');

-- Inquiries and their file bucket are created by 001_setup_inquiries.sql.
