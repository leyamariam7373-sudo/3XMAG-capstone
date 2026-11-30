-- ============================================================================
-- The full project record: method tags, location precision, limits, image credit, attribution, source reference,
-- approval owner/date, and a Draft / Active / Archived state.
-- Run AFTER 005_case_study_links.sql, in the Supabase SQL Editor. Safe to run again.
--
--   * Only Active projects are on the website. Projects that are visible now become Active, hidden ones Draft.
--   * Source reference, approved by and approval date are never sent to visitors.
--   * Approval is recorded, not required.
-- ============================================================================

BEGIN;

ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS method_tags        TEXT,
  ADD COLUMN IF NOT EXISTS location_precision TEXT NOT NULL DEFAULT 'regional'
                                              CHECK (location_precision IN ('regional', 'local', 'exact')),
  ADD COLUMN IF NOT EXISTS limits             TEXT,
  ADD COLUMN IF NOT EXISTS image_credit       TEXT,
  ADD COLUMN IF NOT EXISTS attribution        TEXT,
  ADD COLUMN IF NOT EXISTS source_reference   TEXT,
  ADD COLUMN IF NOT EXISTS approved_by        TEXT,
  ADD COLUMN IF NOT EXISTS approved_on        DATE,
  ADD COLUMN IF NOT EXISTS state              TEXT CHECK (state IN ('draft', 'active', 'archived'));

UPDATE public.projects SET state = CASE WHEN show_on_map THEN 'active' ELSE 'draft' END WHERE state IS NULL;

ALTER TABLE public.projects ALTER COLUMN state SET DEFAULT 'draft';
ALTER TABLE public.projects ALTER COLUMN state SET NOT NULL;

-- `state` is the switch; show_on_map follows it so the two can never disagree.
CREATE OR REPLACE FUNCTION public.project_visibility() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.show_on_map := (NEW.state = 'active');
  NEW.updated_at := now();
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS projects_visibility ON public.projects;
CREATE TRIGGER projects_visibility BEFORE INSERT OR UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.project_visibility();

-- ── What visitors read: active projects only ────────────────────────────────
-- Keep in step with publicProject() and publicCaseStudy() in src/content/projectModel.js.
CREATE OR REPLACE FUNCTION public.public_projects() RETURNS SETOF JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'id', p.id, 'title', p.title, 'category_id', COALESCE(p.category_id, ''), 'method', COALESCE(p.method, ''),
    'method_tags', COALESCE(p.method_tags, ''), 'location', COALESCE(p.location, ''),
    'location_precision', p.location_precision, 'public_summary', COALESCE(p.public_summary, ''),
    'lat', COALESCE(p.latitude, p.lat), 'lng', COALESCE(p.longitude, p.lng), 'show_on_map', TRUE)
    FROM public.projects p WHERE p.state = 'active' ORDER BY p.title;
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
    FROM public.projects p
   WHERE p.state = 'active' AND p.case_study_type <> 'none' AND p.slug IS NOT NULL
   ORDER BY p.featured DESC, p.title;
$$;

GRANT EXECUTE ON FUNCTION public.public_projects()     TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.public_case_studies() TO anon, authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
