-- ============================================================================
-- Pin position and photos are approved separately from the project's text.
-- Run AFTER 008_content_governance.sql, in the Supabase SQL Editor. Safe to run again.
--
--   * "Approved" now covers the text. A project with a pin also needs "Pin position approved", and one with
--     photos also needs "Photos approved", before it can be saved as Active.
--   * Changing text, coordinates or photos clears only that approval.
--   * Projects that are already live STAY live. No approval is filled in for you: tick the new ones before the
--     next change to a live project.
-- ============================================================================

BEGIN;

ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS location_approved_by TEXT,
  ADD COLUMN IF NOT EXISTS location_approved_on DATE,
  ADD COLUMN IF NOT EXISTS location_approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS media_approved_by    TEXT,
  ADD COLUMN IF NOT EXISTS media_approved_on    DATE,
  ADD COLUMN IF NOT EXISTS media_approved_at    TIMESTAMPTZ;

-- The three groups of public content. Keep in step with APPROVALS in src/content/projectModel.js.
CREATE OR REPLACE FUNCTION public.project_public_content(p public.projects) RETURNS JSONB
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT jsonb_build_array(
    COALESCE(p.title, ''), COALESCE(p.category_id, ''), COALESCE(p.method, ''), COALESCE(p.method_tags, ''),
    COALESCE(p.location, ''), COALESCE(p.public_summary, ''), p.case_study_type, COALESCE(p.organization, ''),
    p.survey_date, COALESCE(p.challenge, ''), COALESCE(p.methodology, ''), COALESCE(p.results, ''),
    COALESCE(p.limits, ''), COALESCE(p.flight_altitude, ''), COALESCE(p.sensor_array, ''), p.links,
    COALESCE(p.attribution, ''));
$$;

CREATE OR REPLACE FUNCTION public.project_location_content(p public.projects) RETURNS JSONB
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT jsonb_build_array(COALESCE(p.latitude, p.lat), COALESCE(p.longitude, p.lng), p.location_precision);
$$;

CREATE OR REPLACE FUNCTION public.project_media_content(p public.projects) RETURNS JSONB
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT jsonb_build_array(
    COALESCE(p.cover_image, ''), COALESCE(p.cover_alt, ''), COALESCE(p.heatmap_image, ''),
    COALESCE(p.heatmap_alt, ''), COALESCE(p.image_credit, ''));
$$;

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
    IF (COALESCE(NEW.latitude, NEW.lat) IS NOT NULL OR COALESCE(NEW.longitude, NEW.lng) IS NOT NULL)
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

NOTIFY pgrst, 'reload schema';

COMMIT;
