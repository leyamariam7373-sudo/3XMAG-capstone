-- ============================================================================
-- Labelled links on case studies: any number per case study, each with its own text.
-- Run AFTER 004_single_project_table.sql, in the Supabase SQL Editor. Safe to run again.
--
--   * The old single link moves into the new list. "External report link" entries become ordinary case studies
--     with their own page and that link on it.
--   * If the Mer Bleue case study ended up as a separate entry instead of on its map pin, it is moved onto the pin.
-- ============================================================================

BEGIN;

ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS links JSONB NOT NULL DEFAULT '[]'::JSONB CHECK (jsonb_typeof(links) = 'array');

-- ── 1. Mer Bleue: put the case study on its pin if the pin has none ─────────
DO $attach$
DECLARE s public.projects;
BEGIN
  SELECT * INTO s FROM public.projects
   WHERE slug = 'mer-bleue-uav-magnetic-anomaly-pilot' AND id <> 'p2' AND lat IS NULL AND latitude IS NULL;
  IF FOUND AND EXISTS (SELECT 1 FROM public.projects WHERE id = 'p2' AND case_study_type = 'none' AND COALESCE(challenge, '') = '') THEN
    -- the separate entry only existed to hold this case study (the original stays in case_studies)
    DELETE FROM public.projects WHERE id = s.id;
    UPDATE public.projects SET
      case_study_type = 'article', slug = s.slug, public_summary = COALESCE(NULLIF(public_summary, ''), s.public_summary),
      organization = s.organization, survey_date = s.survey_date, challenge = s.challenge, methodology = s.methodology,
      results = s.results, flight_altitude = s.flight_altitude, sensor_array = s.sensor_array,
      external_url = s.external_url, cover_image = s.cover_image, cover_alt = s.cover_alt,
      heatmap_image = s.heatmap_image, heatmap_alt = s.heatmap_alt, featured = TRUE
    WHERE id = 'p2';
  END IF;
END $attach$;

-- ── 2. The single link becomes the first entry in the list ──────────────────
UPDATE public.projects SET
  links = jsonb_build_array(jsonb_build_object(
    'label', CASE WHEN external_url = 'https://carleton.ca/news/story/3xmag-drones-mer-bleue-bog/' THEN 'Read the Carleton News feature'
                  WHEN case_study_type = 'external' THEN 'Read the full report'
                  ELSE 'Read the published study' END,
    'url', external_url)),
  external_url = NULL
WHERE links = '[]'::JSONB AND external_url ~* '^https?://';

UPDATE public.projects SET case_study_type = 'article' WHERE case_study_type = 'external';

-- ── 3. What visitors read ───────────────────────────────────────────────────
-- Keep in step with publicCaseStudy() in src/content/projectModel.js.
CREATE OR REPLACE FUNCTION public.public_case_studies() RETURNS SETOF JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'id', p.id, 'project_id', p.id, 'slug', p.slug, 'mode', p.case_study_type, 'title', p.title, 'tag', '',
    'sector', COALESCE(p.category_id, ''), 'organization', COALESCE(p.organization, ''), 'method', COALESCE(p.method, ''),
    'location', COALESCE(p.location, ''), 'survey_date', COALESCE(p.survey_date::TEXT, ''),
    'summary', COALESCE(p.public_summary, ''), 'challenge', COALESCE(p.challenge, ''),
    'methodology', COALESCE(p.methodology, ''), 'results', COALESCE(p.results, ''),
    'flight_altitude', COALESCE(p.flight_altitude, ''), 'sensor_array', COALESCE(p.sensor_array, ''),
    'links', p.links, 'cover_image', COALESCE(p.cover_image, ''),
    'cover_alt', COALESCE(p.cover_alt, ''), 'heatmap_image', COALESCE(p.heatmap_image, ''),
    'heatmap_alt', COALESCE(p.heatmap_alt, ''), 'featured', p.featured)
    FROM public.projects p
   WHERE p.show_on_map AND p.case_study_type <> 'none' AND p.slug IS NOT NULL
   ORDER BY p.featured DESC, p.title;
$$;

GRANT EXECUTE ON FUNCTION public.public_case_studies() TO anon, authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
