-- ============================================================================
-- Patch for databases created from an EARLIER baseline (before server-side validation).
-- New projects do not need this: the current baseline already contains it.
-- Idempotent; safe to re-run. Run in: Dashboard -> SQL Editor.
--
-- 1. Server-side validation: the public key can only insert, but until now any text could be
--    inserted. The database now rejects malformed or oversized inquiries itself.
-- 2. Consent evidence: the consent timestamp is set by the database clock, not the visitor's browser.
-- ============================================================================

ALTER TABLE public.inquiries DROP CONSTRAINT IF EXISTS inquiries_valid_email;
ALTER TABLE public.inquiries ADD CONSTRAINT inquiries_valid_email
  CHECK (char_length(email) <= 254 AND email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$');

ALTER TABLE public.inquiries DROP CONSTRAINT IF EXISTS inquiries_field_lengths;
ALTER TABLE public.inquiries ADD CONSTRAINT inquiries_field_lengths CHECK (
      char_length(btrim(full_name)) BETWEEN 1 AND 200
  AND char_length(COALESCE(phone, ''))          <= 50
  AND char_length(COALESCE(job_title, ''))      <= 200
  AND char_length(COALESCE(organization, ''))   <= 200
  AND char_length(COALESCE(company_domain, '')) <= 253
  AND char_length(COALESCE(comments, ''))       <= 10000
  AND char_length(COALESCE(existing_datasets, '')) <= 10000
  AND char_length(COALESCE(consent_text, ''))   <= 1000
);

ALTER TABLE public.inquiries ALTER COLUMN consent_timestamp SET DEFAULT NOW();
