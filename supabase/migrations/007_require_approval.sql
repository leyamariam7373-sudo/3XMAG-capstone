-- ============================================================================
-- Approval is required to be on the website.
-- Run AFTER 006_project_record_fields.sql, in the Supabase SQL Editor. Safe to run again.
--
--   * A project can only be saved as Active with "Approved" ticked (an approver and a date).
--   * Changing anything visitors see clears the approval, unless it is ticked again in the same save.
--   * Projects that are already live STAY live, but need the tick before any further change to them.
-- ============================================================================

BEGIN;

-- when the box was ticked: tells a new approval apart from one given for earlier wording (never public)
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ;

-- Everything visitors see. Keep in step with publicContent() in src/content/projectModel.js.
CREATE OR REPLACE FUNCTION public.project_public_content(p public.projects) RETURNS JSONB
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT jsonb_build_array(
    COALESCE(p.title, ''), COALESCE(p.category_id, ''), COALESCE(p.method, ''), COALESCE(p.method_tags, ''),
    COALESCE(p.location, ''), p.location_precision, COALESCE(p.latitude, p.lat), COALESCE(p.longitude, p.lng),
    COALESCE(p.public_summary, ''), p.case_study_type, COALESCE(p.organization, ''), p.survey_date,
    COALESCE(p.challenge, ''), COALESCE(p.methodology, ''), COALESCE(p.results, ''), COALESCE(p.limits, ''),
    COALESCE(p.flight_altitude, ''), COALESCE(p.sensor_array, ''), p.links,
    COALESCE(p.cover_image, ''), COALESCE(p.cover_alt, ''), COALESCE(p.heatmap_image, ''), COALESCE(p.heatmap_alt, ''),
    COALESCE(p.image_credit, ''), COALESCE(p.attribution, ''));
$$;

CREATE OR REPLACE FUNCTION public.project_approval() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF public.project_public_content(NEW) IS DISTINCT FROM public.project_public_content(OLD)
       AND NEW.approved_at IS NOT DISTINCT FROM OLD.approved_at THEN
      NEW.approved_by := NULL;
      NEW.approved_on := NULL;
      NEW.approved_at := NULL;
    END IF;
  END IF;
  IF NEW.state = 'active' AND (NEW.approved_on IS NULL OR btrim(COALESCE(NEW.approved_by, '')) = '') THEN
    RAISE EXCEPTION 'Tick Approved before making this project active.';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS projects_approval ON public.projects;
CREATE TRIGGER projects_approval BEFORE INSERT OR UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.project_approval();

NOTIFY pgrst, 'reload schema';

COMMIT;
