-- ============================================================================
-- Content ownership (content card C18): every public project has an owner, a clearance and review dates.
-- Run AFTER 007_require_approval.sql, in the Supabase SQL Editor. Safe to run again.
--
--   * New private fields: claim owner, clearance (Public / NDA / partner review), language, last technical
--     review date and next review date. None of them is ever sent to visitors.
--   * A project can only be saved as Active with a summary, category, location, source, claim owner, Public
--     clearance and both review dates (as well as the approval from 007).
--   * Projects that are already live STAY live, but need these filled in before any further change to them.
--     Nothing is filled in for you except the language (the website text is English).
-- ============================================================================

BEGIN;

ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS claim_owner      TEXT,
  ADD COLUMN IF NOT EXISTS clearance        TEXT CHECK (clearance IN ('public', 'nda', 'partner_review')),
  ADD COLUMN IF NOT EXISTS content_language TEXT NOT NULL DEFAULT 'English',
  ADD COLUMN IF NOT EXISTS reviewed_on      DATE,
  ADD COLUMN IF NOT EXISTS next_review_on   DATE;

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

DROP TRIGGER IF EXISTS projects_governance ON public.projects;
CREATE TRIGGER projects_governance BEFORE INSERT OR UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.project_governance();

NOTIFY pgrst, 'reload schema';

COMMIT;
