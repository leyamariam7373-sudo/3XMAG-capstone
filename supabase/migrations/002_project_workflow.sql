-- ============================================================================
-- 3XMAG: map projects and case studies with a draft -> publish -> archive -> bin lifecycle
-- Migration: 002_project_workflow.sql     Run AFTER 20261201000000_baseline.sql, in the Supabase SQL Editor.
--
--   status 'draft'      only signed-in admins can see it
--   status 'published'  visitors see published_data, a snapshot taken when "Publish" was pressed. Later edits change the
--                       columns (the draft) and stay private until published again.
--   status 'archived'   hidden from the website, kept in the admin
--   status 'binned'     removed; can be restored to draft or permanently deleted
--
--   * SECURITY: the public could previously read every project column, including private notes. After this file only
--     signed-in admins can read the tables. Visitors call public_projects() / public_case_studies(), which return
--     published snapshots only. Snapshots are built here from an allow-list of columns.
--   * The old private_notes / private_details columns are no longer used by the website. They are left in place so no
--     data is destroyed; once any content has been moved to HubSpot you may drop them:
--       ALTER TABLE public.projects DROP COLUMN private_notes, DROP COLUMN private_details;
--
-- Safe to run more than once. Existing projects are kept (those shown on the map stay published).
-- Empty tables receive the projects and case studies the website showed before.
-- ============================================================================

-- ── 0. Industry names (website copy review) ───────────────────────────────
UPDATE public.categories SET name = 'Mining & Energy'          WHERE id = 'cat_mining'        AND name = 'Mining & Critical Minerals';
UPDATE public.categories SET name = 'Defence'                  WHERE id = 'cat_defense'       AND name = 'Defense & Government';
UPDATE public.categories SET name = 'Environmental Monitoring' WHERE id = 'cat_environmental' AND name = 'Environmental & Forestry';
UPDATE public.categories SET name = 'Cross-sector & Research'  WHERE id = 'cat_collaboration' AND name = 'Academic & Collaboration';
-- the old home headline, if it was published unchanged, would hide the approved one
UPDATE public.site_content
   SET published_value = 'Geophysical intelligence for informed subsurface decisions.', draft_value = 'Geophysical intelligence for informed subsurface decisions.', updated_at = now()
 WHERE key = 'home.hero.title' AND published_value = E'High-Resolution\nUAV Geophysical\nSurveying';

-- ── 1. Columns and statuses ────────────────────────────────────────────────
DO $migration$
DECLARE
  first_projects BOOLEAN := NOT EXISTS (SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'projects' AND column_name = 'published_data');
BEGIN
  PERFORM set_config('app.first_projects', first_projects::TEXT, FALSE);
  PERFORM set_config('app.first_cases', (to_regclass('public.case_studies') IS NULL)::TEXT, FALSE);

  ALTER TABLE public.projects
    ADD COLUMN IF NOT EXISTS slug           TEXT,
    ADD COLUMN IF NOT EXISTS published_data JSONB,
    ADD COLUMN IF NOT EXISTS published_at   TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS binned_at      TIMESTAMPTZ;
  ALTER TABLE public.projects DROP CONSTRAINT IF EXISTS projects_status_check;
  ALTER TABLE public.projects DROP CONSTRAINT IF EXISTS projects_published_has_data;
  IF first_projects THEN
    UPDATE public.projects SET status = 'draft' WHERE status = 'active';
  END IF;
  ALTER TABLE public.projects ALTER COLUMN status SET DEFAULT 'draft';
  ALTER TABLE public.projects ADD CONSTRAINT projects_status_check CHECK (status IN ('draft', 'published', 'archived', 'binned'));
END $migration$;

CREATE TABLE IF NOT EXISTS public.case_studies (
  id              TEXT PRIMARY KEY,
  slug            TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  mode            TEXT NOT NULL DEFAULT 'article' CHECK (mode IN ('article', 'external')),
  title           TEXT NOT NULL,
  tag             TEXT,
  sector          TEXT REFERENCES public.categories(id) ON DELETE SET NULL,
  organization    TEXT,
  method          TEXT,
  location        TEXT,
  survey_date     DATE,
  summary         TEXT,
  challenge       TEXT,
  methodology     TEXT,
  results         TEXT,
  flight_altitude TEXT,
  sensor_array    TEXT,
  external_url    TEXT CHECK (external_url IS NULL OR external_url = '' OR external_url ~* '^https?://'),
  cover_image     TEXT,
  cover_alt       TEXT,
  heatmap_image   TEXT,
  heatmap_alt     TEXT,
  project_id      TEXT REFERENCES public.projects(id) ON DELETE SET NULL,
  featured        BOOLEAN NOT NULL DEFAULT FALSE,
  status          TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived', 'binned')),
  published_data  JSONB,
  published_at    TIMESTAMPTZ,
  binned_at       TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── 2. Snapshots: the ONLY fields visitors can ever receive ────────────────
-- Keep in step with toSnapshot() in src/content/projectModel.js and src/content/caseStudyModel.js.
CREATE OR REPLACE FUNCTION public.project_snapshot(p public.projects) RETURNS JSONB
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT jsonb_build_object(
    'id', p.id, 'title', p.title, 'category_id', COALESCE(p.category_id, ''), 'method', COALESCE(p.method, ''),
    'location', COALESCE(p.location, ''), 'public_summary', COALESCE(p.public_summary, ''),
    'lat', COALESCE(p.latitude, p.lat), 'lng', COALESCE(p.longitude, p.lng), 'show_on_map', p.show_on_map
  );
$$;

CREATE OR REPLACE FUNCTION public.case_study_snapshot(c public.case_studies) RETURNS JSONB
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT jsonb_build_object(
    'id', c.id, 'slug', c.slug, 'mode', c.mode, 'title', c.title, 'tag', COALESCE(c.tag, ''), 'sector', COALESCE(c.sector, ''),
    'organization', COALESCE(c.organization, ''), 'method', COALESCE(c.method, ''), 'location', COALESCE(c.location, ''),
    'survey_date', COALESCE(c.survey_date::TEXT, ''), 'summary', COALESCE(c.summary, ''),
    'challenge', COALESCE(c.challenge, ''), 'methodology', COALESCE(c.methodology, ''), 'results', COALESCE(c.results, ''),
    'flight_altitude', COALESCE(c.flight_altitude, ''), 'sensor_array', COALESCE(c.sensor_array, ''),
    'external_url', COALESCE(c.external_url, ''), 'cover_image', COALESCE(c.cover_image, ''),
    'cover_alt', COALESCE(c.cover_alt, ''), 'heatmap_image', COALESCE(c.heatmap_image, ''),
    'heatmap_alt', COALESCE(c.heatmap_alt, ''), 'project_id', COALESCE(c.project_id, ''), 'featured', c.featured
  );
$$;

-- ── 3. Rules enforced on every write ───────────────────────────────────────
-- Only a published row can carry a public snapshot; the bin records when something was removed.
CREATE OR REPLACE FUNCTION public.lifecycle_guard() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.status <> 'published' THEN
    NEW.published_data := NULL;
    NEW.published_at := NULL;
  END IF;
  IF NEW.status = 'binned' THEN
    NEW.binned_at := COALESCE(NEW.binned_at, now());
  ELSE
    NEW.binned_at := NULL;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS projects_lifecycle ON public.projects;
CREATE TRIGGER projects_lifecycle BEFORE INSERT OR UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.lifecycle_guard();
DROP TRIGGER IF EXISTS case_studies_lifecycle ON public.case_studies;
CREATE TRIGGER case_studies_lifecycle BEFORE INSERT OR UPDATE ON public.case_studies
  FOR EACH ROW EXECUTE FUNCTION public.lifecycle_guard();

-- ── 4. Publish (runs with the caller's rights, so row-level security applies) ──
-- Keep the checks in step with publishProblems() in the two model files.
CREATE OR REPLACE FUNCTION public.publish_project(p_id TEXT) RETURNS public.projects
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE r public.projects;
BEGIN
  SELECT * INTO r FROM public.projects WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Project not found, or you are not signed in.'; END IF;
  IF r.status NOT IN ('draft', 'published') THEN RAISE EXCEPTION 'Restore this project before publishing it.'; END IF;
  IF btrim(COALESCE(r.title, '')) = '' THEN RAISE EXCEPTION 'A title is required.'; END IF;
  IF r.show_on_map AND (COALESCE(r.latitude, r.lat) IS NULL OR COALESCE(r.longitude, r.lng) IS NULL) THEN
    RAISE EXCEPTION 'Set a location, or turn off "Show pin on the public map".';
  END IF;
  UPDATE public.projects SET status = 'published', published_data = public.project_snapshot(r), published_at = now()
   WHERE id = p_id RETURNING * INTO r;
  RETURN r;
END $$;

CREATE OR REPLACE FUNCTION public.publish_case_study(p_id TEXT) RETURNS public.case_studies
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE r public.case_studies;
BEGIN
  SELECT * INTO r FROM public.case_studies WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Case study not found, or you are not signed in.'; END IF;
  IF r.status NOT IN ('draft', 'published') THEN RAISE EXCEPTION 'Restore this case study before publishing it.'; END IF;
  IF btrim(COALESCE(r.title, '')) = '' THEN RAISE EXCEPTION 'A title is required.'; END IF;
  IF r.mode = 'external' AND COALESCE(r.external_url, '') !~* '^https?://' THEN
    RAISE EXCEPTION 'Enter the report link, starting with https://';
  END IF;
  IF r.mode = 'article' AND btrim(COALESCE(r.summary, '')) = '' THEN
    RAISE EXCEPTION 'A summary is required before publishing.';
  END IF;
  UPDATE public.case_studies SET status = 'published', published_data = public.case_study_snapshot(r), published_at = now()
   WHERE id = p_id RETURNING * INTO r;
  RETURN r;
END $$;

-- ── 5. What visitors read ──────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.public_projects() RETURNS SETOF JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT published_data FROM public.projects
   WHERE status = 'published' AND published_data IS NOT NULL ORDER BY published_data ->> 'title';
$$;
CREATE OR REPLACE FUNCTION public.public_case_studies() RETURNS SETOF JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT published_data FROM public.case_studies
   WHERE status = 'published' AND published_data IS NOT NULL
   ORDER BY (published_data ->> 'featured')::BOOLEAN DESC, published_data ->> 'title';
$$;

REVOKE ALL ON FUNCTION public.publish_project(TEXT)    FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.publish_case_study(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.publish_project(TEXT)    TO authenticated;
GRANT EXECUTE ON FUNCTION public.publish_case_study(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.public_projects()     TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.public_case_studies() TO anon, authenticated;

-- ── 6. Row-level security: signed-in admins only ───────────────────────────
ALTER TABLE public.projects     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.case_studies ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS projects_public_read     ON public.projects;
DROP POLICY IF EXISTS projects_admin_write     ON public.projects;
DROP POLICY IF EXISTS case_studies_admin_write ON public.case_studies;
CREATE POLICY projects_admin_write     ON public.projects     FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY case_studies_admin_write ON public.case_studies FOR ALL TO authenticated USING (true) WITH CHECK (true);
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.case_studies; EXCEPTION WHEN OTHERS THEN NULL; END $$;

-- ── 7. Starting data (first run only, so deleted items never come back) ────
DO $data$
BEGIN
  IF current_setting('app.first_projects', TRUE) = 'true' THEN
    IF EXISTS (SELECT 1 FROM public.projects) THEN
      UPDATE public.projects p SET status = 'published', published_data = public.project_snapshot(p), published_at = now()
       WHERE p.status = 'draft' AND p.show_on_map AND COALESCE(p.latitude, p.lat) IS NOT NULL;
    ELSE
      INSERT INTO public.projects (id, category_id, title, location, method, latitude, longitude, lat, lng, public_summary, show_on_map)
      SELECT s.id, (SELECT c.id FROM public.categories c WHERE c.id = s.category_id), s.title, s.location, s.method,
             s.lat, s.lng, s.lat, s.lng, s.public_summary, s.show_on_map
        FROM jsonb_to_recordset(
        -- <projects>
$seed$[
 {"id":"p1","category_id":"cat_mining","title":"Veracruz Basin: aeromagnetic investigation","location":"Veracruz Basin, Mexico","method":"UAV magnetometry","lat":19.1738,"lng":-96.1342,"public_summary":"Veracruz Basin, Mexico — Aeromagnetic mapping to support geological interpretation.","show_on_map":true},
 {"id":"p2","category_id":"cat_defense","title":"Mer Bleue: UAV magnetic anomaly pilot","location":"Mer Bleue, Ottawa, Canada","method":"UAV magnetometry","lat":45.39,"lng":-75.49,"public_summary":"Mer Bleue, Ottawa — UAV magnetic surveying to investigate potential UXO-related anomalies.","show_on_map":true},
 {"id":"p3","category_id":"cat_environmental","title":"Querétaro: hydrological-resource assessment","location":"Querétaro, Mexico","method":"UAV magnetometry","lat":20.5888,"lng":-100.3899,"public_summary":"Querétaro, Mexico — Geophysical interpretation supporting hydrological assessment.","show_on_map":true}
]$seed$
        -- </projects>
        ::JSONB) AS s(id TEXT, category_id TEXT, title TEXT, location TEXT, method TEXT, lat NUMERIC, lng NUMERIC,
                      public_summary TEXT, show_on_map BOOLEAN);
      UPDATE public.projects p SET status = 'published', published_data = public.project_snapshot(p), published_at = now();
    END IF;
  END IF;

  IF current_setting('app.first_cases', TRUE) = 'true' THEN
    INSERT INTO public.case_studies (id, slug, mode, title, tag, sector, method, location, summary, challenge, methodology,
                                     results, cover_image, cover_alt, project_id, featured)
    SELECT s.id, s.slug, s.mode, s.title, s.tag, (SELECT c.id FROM public.categories c WHERE c.id = s.sector), s.method,
           s.location, s.summary, s.challenge, s.methodology, s.results, s.cover_image, s.cover_alt,
           (SELECT p.id FROM public.projects p WHERE p.id = s.project_id), s.featured
      FROM jsonb_to_recordset(
      -- <cases>
$seed$[
 {"id":"cs1","slug":"veracruz-basin-aeromagnetic-investigation","mode":"article","title":"Veracruz Basin: aeromagnetic investigation","tag":"Mining & Energy","sector":"cat_mining","method":"UAV magnetometry","location":"Veracruz Basin, Mexico","summary":"Veracruz Basin, Mexico — Aeromagnetic mapping to support geological interpretation.","challenge":"What magnetic patterns could inform geological interpretation and further exploration?","methodology":"A UAV aeromagnetic survey collected triaxial measurements, which were processed into mapped magnetic products.","results":"The interpretation identified elongated and localised responses, with features consistent with possible structural boundaries and intrusive source geometries.\n\nValue: The study provided a basis for targeted follow-up and integration with geological information. Magnetic results alone did not establish the presence or economic value of a resource.","cover_image":"/sector-mining.png","cover_alt":"Illustrative image for Veracruz Basin: aeromagnetic investigation","project_id":"p1","featured":true},
 {"id":"cs2","slug":"mer-bleue-uav-magnetic-anomaly-pilot","mode":"article","title":"Mer Bleue: UAV magnetic anomaly pilot","tag":"Defence","sector":"cat_defense","method":"UAV magnetometry","location":"Mer Bleue, Ottawa, Canada","summary":"Mer Bleue, Ottawa — UAV magnetic surveying to investigate potential UXO-related anomalies.","challenge":"Could UAV magnetometry help investigate potential UXO-related anomalies in sensitive wetland terrain?","methodology":"A UAV-mounted triaxial magnetometer collected field measurements for regional and more detailed magnetic mapping.","results":"The pilot identified localised responses considered relevant for further investigation in the context of historical range activity.\n\nValue: Results supported priorities for specialist follow-up and further validation. They did not confirm every source as UXO, certify the site safe or replace ground-truthing.","cover_image":"/sector-defense.png","cover_alt":"Illustrative image for Mer Bleue: UAV magnetic anomaly pilot","project_id":"p2","featured":true},
 {"id":"cs3","slug":"queretaro-hydrological-resource-assessment","mode":"article","title":"Querétaro: hydrological-resource assessment","tag":"Environmental Monitoring","sector":"cat_environmental","method":"UAV magnetometry","location":"Querétaro, Mexico","summary":"Querétaro, Mexico — Geophysical interpretation supporting hydrological assessment.","challenge":"Could subsurface interpretation help assess locations for further recharge-site investigation?","methodology":"UAV aeromagnetic observations were interpreted to assess geological and sediment-related contrasts along a stream corridor.","results":"The study interpreted areas with contrasting subsurface conditions and identified priorities for additional investigation.\n\nValue: The findings supported follow-up planning before engineering design. Magnetic data did not directly measure water availability, porosity or recharge performance.","cover_image":"/sector-env.png","cover_alt":"Illustrative image for Querétaro: hydrological-resource assessment","project_id":"p3","featured":true}
]$seed$
        -- </cases>
      ::JSONB) AS s(id TEXT, slug TEXT, mode TEXT, title TEXT, tag TEXT, sector TEXT, method TEXT, location TEXT, summary TEXT,
                    challenge TEXT, methodology TEXT, results TEXT, cover_image TEXT, cover_alt TEXT, project_id TEXT,
                    featured BOOLEAN);
    -- featured starting case studies are published
    UPDATE public.case_studies c SET status = 'published', published_data = public.case_study_snapshot(c), published_at = now()
     WHERE c.featured;
  END IF;
END $data$;
