-- ============================================================================
-- One-time fix: the Mer Bleue case study sits on a separate entry (id cs2) that carries the Veracruz title,
-- while the Mer Bleue map pin (id p2) has an empty case study.
--
-- Moves the case study text, cover and links onto the Mer Bleue pin and HIDES the extra entry (not deleted).
-- Does nothing if the pin already has case study text. Run once in the Supabase SQL Editor.
-- ============================================================================

BEGIN;

DO $fix$
DECLARE s public.projects;
BEGIN
  SELECT * INTO s FROM public.projects WHERE id = 'cs2' AND COALESCE(challenge, '') <> '';
  IF NOT FOUND OR NOT EXISTS (SELECT 1 FROM public.projects WHERE id = 'p2' AND COALESCE(challenge, '') = '') THEN
    RAISE NOTICE 'Nothing to move.';
    RETURN;
  END IF;

  -- free the web address first (it must be unique), and take the extra entry off the website
  UPDATE public.projects SET slug = NULL, case_study_type = 'none', show_on_map = FALSE, featured = FALSE WHERE id = 'cs2';

  UPDATE public.projects SET
    case_study_type = 'article', slug = s.slug,
    challenge = s.challenge, methodology = s.methodology, results = s.results,
    flight_altitude = s.flight_altitude, sensor_array = s.sensor_array, links = s.links,
    cover_image = s.cover_image, cover_alt = 'Illustrative image for ' || title,
    heatmap_image = s.heatmap_image, heatmap_alt = s.heatmap_alt, featured = TRUE
  WHERE id = 'p2';
END $fix$;

COMMIT;
