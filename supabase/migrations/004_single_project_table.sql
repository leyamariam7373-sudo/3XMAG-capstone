-- ============================================================================
-- One main table: every map pin and case study comes from public.projects.
-- Run AFTER 002_project_workflow.sql, in the Supabase SQL Editor. Safe to run again.
--
--   * show_on_map is the only switch: TRUE = Active (pin + case study on the website), FALSE = Hidden.
--   * Case study fields are added to public.projects and copied over from public.case_studies.
--   * Nothing is deleted: the old case_studies table stays as it was, and a copy of projects is saved first.
--   * The three copy-review projects get their case study, with the Carleton News link on Mer Bleue.
-- ============================================================================

BEGIN;

-- remember whether this is the first run, so data is only moved once
SELECT set_config('app.first_merge', (NOT EXISTS (
  SELECT 1 FROM information_schema.columns
   WHERE table_schema = 'public' AND table_name = 'projects' AND column_name = 'case_study_type'))::TEXT, TRUE);

-- ── 1. Safety copy of the projects as they are now (admin and public cannot read it) ──
CREATE TABLE IF NOT EXISTS public.projects_before_merge AS SELECT * FROM public.projects;
ALTER TABLE public.projects_before_merge ENABLE ROW LEVEL SECURITY;

-- ── 2. Case study fields on the main table ──────────────────────────────────
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS case_study_type TEXT NOT NULL DEFAULT 'none' CHECK (case_study_type IN ('none', 'article', 'external')),
  ADD COLUMN IF NOT EXISTS slug            TEXT UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  ADD COLUMN IF NOT EXISTS organization    TEXT,
  ADD COLUMN IF NOT EXISTS survey_date     DATE,
  ADD COLUMN IF NOT EXISTS challenge       TEXT,
  ADD COLUMN IF NOT EXISTS methodology     TEXT,
  ADD COLUMN IF NOT EXISTS results         TEXT,
  ADD COLUMN IF NOT EXISTS flight_altitude TEXT,
  ADD COLUMN IF NOT EXISTS sensor_array    TEXT,
  ADD COLUMN IF NOT EXISTS external_url    TEXT CHECK (external_url IS NULL OR external_url = '' OR external_url ~* '^https?://'),
  ADD COLUMN IF NOT EXISTS cover_image     TEXT,
  ADD COLUMN IF NOT EXISTS cover_alt       TEXT,
  ADD COLUMN IF NOT EXISTS heatmap_image   TEXT,
  ADD COLUMN IF NOT EXISTS heatmap_alt     TEXT,
  ADD COLUMN IF NOT EXISTS featured        BOOLEAN NOT NULL DEFAULT FALSE;

-- ── 3. Move the data (first run only) ───────────────────────────────────────
DO $merge$
DECLARE
  c public.case_studies;
  d JSONB;
  target TEXT;
BEGIN
  IF current_setting('app.first_merge', TRUE) <> 'true' THEN RETURN; END IF;

  -- Active = what visitors see today: the published version of each published project.
  UPDATE public.projects p SET
    title          = COALESCE(NULLIF(p.published_data ->> 'title', ''), p.title),
    category_id    = (SELECT k.id FROM public.categories k WHERE k.id = p.published_data ->> 'category_id'),
    method         = COALESCE(NULLIF(p.published_data ->> 'method', ''), p.method),
    location       = p.published_data ->> 'location',
    public_summary = p.published_data ->> 'public_summary',
    latitude       = (p.published_data ->> 'lat')::NUMERIC,
    longitude      = (p.published_data ->> 'lng')::NUMERIC,
    lat            = (p.published_data ->> 'lat')::NUMERIC,
    lng            = (p.published_data ->> 'lng')::NUMERIC,
    show_on_map    = COALESCE((p.published_data ->> 'show_on_map')::BOOLEAN, FALSE)
  WHERE p.status = 'published' AND p.published_data IS NOT NULL;

  UPDATE public.projects SET show_on_map = FALSE WHERE status <> 'published' OR published_data IS NULL;

  -- Case studies: into their linked project where possible, otherwise as their own (pin-less) project.
  FOR c IN
    SELECT * FROM public.case_studies
     WHERE status <> 'binned' OR id IN ('cs1', 'cs2', 'cs3')
     ORDER BY (status = 'published') DESC, featured DESC, created_at
  LOOP
    d := CASE WHEN c.status = 'published' AND c.published_data IS NOT NULL THEN c.published_data
              ELSE public.case_study_snapshot(c) END;

    SELECT p.id INTO target FROM public.projects p
     WHERE p.id = c.project_id AND p.show_on_map AND p.case_study_type = 'none'
       AND (c.status = 'published' OR c.id IN ('cs1', 'cs2', 'cs3'));

    IF target IS NULL THEN
      INSERT INTO public.projects (id, title, category_id, method, location, public_summary, show_on_map)
      VALUES (c.id, d ->> 'title', (SELECT k.id FROM public.categories k WHERE k.id = d ->> 'sector'),
              COALESCE(NULLIF(d ->> 'method', ''), 'UAV magnetometry'), d ->> 'location', d ->> 'summary',
              c.status = 'published')
      ON CONFLICT (id) DO NOTHING;
      target := c.id;
    END IF;

    UPDATE public.projects p SET
      case_study_type = COALESCE(NULLIF(d ->> 'mode', ''), 'article'),
      slug            = d ->> 'slug',
      public_summary  = COALESCE(NULLIF(p.public_summary, ''), d ->> 'summary'),
      location        = COALESCE(NULLIF(p.location, ''), d ->> 'location'),
      organization    = d ->> 'organization',
      survey_date     = NULLIF(d ->> 'survey_date', '')::DATE,
      challenge       = d ->> 'challenge',
      methodology     = d ->> 'methodology',
      results         = d ->> 'results',
      flight_altitude = d ->> 'flight_altitude',
      sensor_array    = d ->> 'sensor_array',
      external_url    = NULLIF(d ->> 'external_url', ''),
      cover_image     = d ->> 'cover_image',
      cover_alt       = d ->> 'cover_alt',
      heatmap_image   = d ->> 'heatmap_image',
      heatmap_alt     = d ->> 'heatmap_alt',
      featured        = COALESCE((d ->> 'featured')::BOOLEAN, FALSE)
    WHERE p.id = target AND p.case_study_type = 'none';
  END LOOP;

  -- The three copy-review projects: fill in a case study if one is still missing.
  UPDATE public.projects p SET
    case_study_type = 'article', slug = s.slug, public_summary = COALESCE(NULLIF(p.public_summary, ''), s.summary),
    challenge = s.challenge, methodology = s.methodology, results = s.results,
    cover_image = s.cover_image, cover_alt = 'Illustrative image for ' || p.title, featured = TRUE
  FROM (VALUES
    ('p1', 'veracruz-basin-aeromagnetic-investigation',
     'Veracruz Basin, Mexico — Aeromagnetic mapping to support geological interpretation.',
     'What magnetic patterns could inform geological interpretation and further exploration?',
     'A UAV aeromagnetic survey collected triaxial measurements, which were processed into mapped magnetic products.',
     E'The interpretation identified elongated and localised responses, with features consistent with possible structural boundaries and intrusive source geometries.\n\nValue: The study provided a basis for targeted follow-up and integration with geological information. Magnetic results alone did not establish the presence or economic value of a resource.',
     '/sector-mining.png'),
    ('p2', 'mer-bleue-uav-magnetic-anomaly-pilot',
     'Mer Bleue, Ottawa — UAV magnetic surveying to investigate potential UXO-related anomalies.',
     'Could UAV magnetometry help investigate potential UXO-related anomalies in sensitive wetland terrain?',
     'A UAV-mounted triaxial magnetometer collected field measurements for regional and more detailed magnetic mapping.',
     E'The pilot identified localised responses considered relevant for further investigation in the context of historical range activity.\n\nValue: Results supported priorities for specialist follow-up and further validation. They did not confirm every source as UXO, certify the site safe or replace ground-truthing.',
     '/sector-defense.png'),
    ('p3', 'queretaro-hydrological-resource-assessment',
     'Querétaro, Mexico — Geophysical interpretation supporting hydrological assessment.',
     'Could subsurface interpretation help assess locations for further recharge-site investigation?',
     'UAV aeromagnetic observations were interpreted to assess geological and sediment-related contrasts along a stream corridor.',
     E'The study interpreted areas with contrasting subsurface conditions and identified priorities for additional investigation.\n\nValue: The findings supported follow-up planning before engineering design. Magnetic data did not directly measure water availability, porosity or recharge performance.',
     '/sector-env.png')
  ) AS s(id, slug, summary, challenge, methodology, results, cover_image)
  WHERE p.id = s.id AND p.case_study_type = 'none'
    AND NOT EXISTS (SELECT 1 FROM public.projects other WHERE other.slug = s.slug);

  UPDATE public.projects SET external_url = 'https://carleton.ca/news/story/3xmag-drones-mer-bleue-bog/'
   WHERE slug = 'mer-bleue-uav-magnetic-anomaly-pilot' AND COALESCE(external_url, '') = '';
END $merge$;

-- ── 4. What visitors read: active projects only ─────────────────────────────
-- Keep in step with publicProject() and publicCaseStudy() in src/content/projectModel.js.
CREATE OR REPLACE FUNCTION public.public_projects() RETURNS SETOF JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'id', p.id, 'title', p.title, 'category_id', COALESCE(p.category_id, ''), 'method', COALESCE(p.method, ''),
    'location', COALESCE(p.location, ''), 'public_summary', COALESCE(p.public_summary, ''),
    'lat', COALESCE(p.latitude, p.lat), 'lng', COALESCE(p.longitude, p.lng), 'show_on_map', p.show_on_map)
    FROM public.projects p WHERE p.show_on_map ORDER BY p.title;
$$;

CREATE OR REPLACE FUNCTION public.public_case_studies() RETURNS SETOF JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'id', p.id, 'project_id', p.id, 'slug', p.slug, 'mode', p.case_study_type, 'title', p.title, 'tag', '',
    'sector', COALESCE(p.category_id, ''), 'organization', COALESCE(p.organization, ''), 'method', COALESCE(p.method, ''),
    'location', COALESCE(p.location, ''), 'survey_date', COALESCE(p.survey_date::TEXT, ''),
    'summary', COALESCE(p.public_summary, ''), 'challenge', COALESCE(p.challenge, ''),
    'methodology', COALESCE(p.methodology, ''), 'results', COALESCE(p.results, ''),
    'flight_altitude', COALESCE(p.flight_altitude, ''), 'sensor_array', COALESCE(p.sensor_array, ''),
    'external_url', COALESCE(p.external_url, ''), 'cover_image', COALESCE(p.cover_image, ''),
    'cover_alt', COALESCE(p.cover_alt, ''), 'heatmap_image', COALESCE(p.heatmap_image, ''),
    'heatmap_alt', COALESCE(p.heatmap_alt, ''), 'featured', p.featured)
    FROM public.projects p
   WHERE p.show_on_map AND p.case_study_type <> 'none' AND p.slug IS NOT NULL
   ORDER BY p.featured DESC, p.title;
$$;

GRANT EXECUTE ON FUNCTION public.public_projects()     TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.public_case_studies() TO anon, authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
