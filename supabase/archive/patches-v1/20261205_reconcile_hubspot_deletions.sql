-- ============================================================================
-- Patch: support for "contact deleted in HubSpot -> anonymise its inquiries in Supabase".
-- New projects do not need this: the current baseline already contains it.
-- Idempotent. Run in: Dashboard -> SQL Editor.
--
-- reconciled_at          when the scheduled job last checked the stored HubSpot contact
-- hubspot_missing_since  first time the contact was found missing (anonymise only if still missing later)
-- anonymised_at          when personal data was removed (the row stays for statistics)
-- ============================================================================

ALTER TABLE public.inquiries
  ADD COLUMN IF NOT EXISTS reconciled_at         TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS hubspot_missing_since TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS anonymised_at         TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_inquiries_reconcile
  ON public.inquiries (reconciled_at NULLS FIRST)
  WHERE sync_status = 'synced' AND anonymised_at IS NULL AND hubspot_contact_id IS NOT NULL;
