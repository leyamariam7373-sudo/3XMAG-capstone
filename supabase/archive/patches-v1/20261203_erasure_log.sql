-- ============================================================================
-- Patch: audit log for privacy erasures ("erase a person").
-- New projects do not need this: the current baseline already contains it.
-- Idempotent. Run in: Dashboard -> SQL Editor.
--
-- Stores a SHA-256 hash of the erased email (never the address, name or message) plus counts,
-- so you can show that an erasure was carried out without keeping the personal data.
-- No policies are created on purpose: only the server (service role) can read or write it.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.erasure_log (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requested_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  email_sha256             TEXT NOT NULL,
  inquiries_deleted        INTEGER NOT NULL DEFAULT 0,
  hubspot_contacts_deleted INTEGER NOT NULL DEFAULT 0,
  hubspot_notes_deleted    INTEGER NOT NULL DEFAULT 0,
  hubspot_tasks_deleted    INTEGER NOT NULL DEFAULT 0,
  files_deleted            INTEGER NOT NULL DEFAULT 0,
  complete                 BOOLEAN NOT NULL,
  error                    TEXT
);
ALTER TABLE public.erasure_log ENABLE ROW LEVEL SECURITY;
