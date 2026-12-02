-- ============================================================================
-- OPTIONAL STEP 4: let contacts that were added BY HAND in HubSpot appear in Supabase (HubSpot -> Supabase, read only).
--
-- How it works: Supabase's "HubSpot Wrapper" (a Wasm foreign data wrapper) lets the database READ HubSpot contacts as a
-- table. A function then copies the qualifying contacts into contact_inquiries, marked source = 'hubspot'.
--   * Nothing is ever written back to HubSpot (the wrapper is read-only: select only).
--   * Rows marked source = 'hubspot' are IGNORED by the sync-hubspot function, so nothing loops back to HubSpot.
--   * Only name, email, phone, job title and company are copied. Marketing consent is NEVER copied (it is stored as "no").
--   * Nothing runs by itself until you switch the schedule on (end of this file). Start with the DRY RUN.
--
-- Run in: Dashboard -> SQL Editor, after 1_setup.sql. Safe to run again.
-- Needs the HubSpot token to allow reading contacts. Create the Vault secret first (step 2 below).
-- Reference used: the Supabase Wrappers repository, docs/catalog/hubspot.md (Wasm FDW v0.2.0).
-- ============================================================================

-- ── 1. The extension and the Wasm wrapper ──────────────────────────────────
CREATE EXTENSION IF NOT EXISTS wrappers WITH SCHEMA extensions;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_foreign_data_wrapper WHERE fdwname = 'wasm_wrapper') THEN
    CREATE FOREIGN DATA WRAPPER wasm_wrapper HANDLER extensions.wasm_fdw_handler VALIDATOR extensions.wasm_fdw_validator;
  END IF;
END $$;

-- ── 2. The HubSpot token, kept in Vault (never in this file) ───────────────
-- Do this ONCE, by hand, in the SQL Editor (or Dashboard -> Vault -> Add secret named "hubspot"). Do NOT save the token in
-- this file or in git. If it already exists, nothing to do. Check:  select name from vault.secrets where name = 'hubspot';
--
--   select vault.create_secret('<paste the HubSpot token here>', 'hubspot', 'HubSpot token for the Wrapper');
--
-- (The server below looks the secret up by the NAME "hubspot" and gives the wrapper its ID.)
-- Do NOT reuse the secrets hubspot_webhook_secret or hubspot_cron_secret: they are not the HubSpot token.

-- ── 3. The server: the pinned Wasm package ─────────────────────────────────
-- fdw_package_checksum is REQUIRED: the database only runs the exact file whose checksum is listed in the Wrappers
-- documentation for this version. If this statement is refused because your Wrappers extension is older than 0.5.0,
-- use version 0.1.0 instead (URL ...wasm_hubspot_fdw_v0.1.0/..., version '0.1.0', checksum
-- 2cbf39e9e28aa732a225db09b2186a2342c44697d4fa047652d358e292ba5521).
-- Note: this Wasm package has no max_response_size option. It reads HubSpot 100 records at a time, and the
-- import function below caps how many contacts one run looks at.
DO $$
DECLARE kid TEXT;
BEGIN
  -- the wrapper is given the secret's ID (the "api_key_name" option is rejected by current Supabase versions)
  SELECT id::TEXT INTO kid FROM vault.secrets WHERE name = 'hubspot' LIMIT 1;
  IF kid IS NULL THEN
    RAISE EXCEPTION 'There is no Vault secret named "hubspot" yet. Create it first (step 2 above), then run this file again.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_foreign_server WHERE srvname = 'hubspot_server') THEN
    EXECUTE format($q$
      CREATE SERVER hubspot_server FOREIGN DATA WRAPPER wasm_wrapper OPTIONS (
        fdw_package_url      'https://github.com/supabase/wrappers/releases/download/wasm_hubspot_fdw_v0.2.0/hubspot_fdw.wasm',
        fdw_package_name     'supabase:hubspot-fdw',
        fdw_package_version  '0.2.0',
        fdw_package_checksum '223f0e8d7557bd24f51b58fb89dcd3c1431719105acca0754ce35dfd1139296a',
        api_url              'https://api.hubapi.com/crm/v3',
        api_key_id           %L
      ) $q$, kid);
  ELSIF NOT EXISTS (SELECT 1 FROM pg_foreign_server s, unnest(s.srvoptions) o
                     WHERE s.srvname = 'hubspot_server' AND o LIKE 'api_key_id=%') THEN
    EXECUTE format('ALTER SERVER hubspot_server OPTIONS (ADD api_key_id %L)', kid);
  END IF;
END $$;

-- ── 4. A foreign table for contacts, in its own schema that the public API can NOT reach ──
CREATE SCHEMA IF NOT EXISTS hubspot;
REVOKE ALL ON SCHEMA hubspot FROM PUBLIC, anon, authenticated;

-- Only the properties named here are fetched. hs_object_source is HubSpot's "record source" (how the contact was created).
-- This table is untested against your account: the DRY RUN below shows what comes back before anything is saved.
CREATE FOREIGN TABLE IF NOT EXISTS hubspot.contacts (
  id               TEXT,
  email            TEXT,
  firstname        TEXT,
  lastname         TEXT,
  phone            TEXT,
  jobtitle         TEXT,
  company          TEXT,
  hs_object_source TEXT,
  created_at       TIMESTAMP,
  updated_at       TIMESTAMP,
  attrs            JSONB
) SERVER hubspot_server OPTIONS (object 'objects/contacts');

REVOKE ALL ON hubspot.contacts FROM PUBLIC, anon, authenticated;
-- Keep the schema "hubspot" OUT of Settings -> API -> Exposed schemas. Foreign tables must not be put in materialized views.

-- ── 5. Never imported twice ────────────────────────────────────────────────
CREATE UNIQUE INDEX IF NOT EXISTS inquiries_hubspot_import_unique
  ON public.contact_inquiries (hubspot_contact_id) WHERE source = 'hubspot';

-- ── 6. The import: a DRY RUN by default ────────────────────────────────────
--   p_since   only contacts created on or after this moment (so your existing contacts are not imported)
--   p_source  HubSpot "record source" value that means "added by a person in the HubSpot app". Check the DRY RUN's
--             source_value column to see the real values in your account and adjust if needed ('CRM_UI' is the usual one).
--   p_apply   false = only show what WOULD happen; true = save the rows
--   p_limit   how many contacts at most one run looks at (HubSpot is read in pages of 100)
-- The result shows a masked email (j***@gmail.com), never the full address.
CREATE OR REPLACE FUNCTION public.import_hubspot_contacts(
  p_since TIMESTAMPTZ, p_source TEXT DEFAULT 'CRM_UI', p_apply BOOLEAN DEFAULT FALSE, p_limit INTEGER DEFAULT 1000
) RETURNS TABLE (hubspot_id TEXT, email_masked TEXT, source_value TEXT, created_on DATE, outcome TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, hubspot, extensions AS $$
DECLARE
  c RECORD;
  who TEXT;
  verdict TEXT;
BEGIN
  IF p_since IS NULL THEN RAISE EXCEPTION 'p_since is required: choose the date the import should start from'; END IF;
  FOR c IN SELECT t.id, t.email, t.firstname, t.lastname, t.phone, t.jobtitle, t.company, t.hs_object_source, t.created_at
             FROM hubspot.contacts t LIMIT LEAST(GREATEST(p_limit, 1), 5000) LOOP
    who := btrim(concat_ws(' ', c.firstname, c.lastname));
    hubspot_id   := c.id;
    email_masked := CASE WHEN c.email IS NULL THEN NULL ELSE left(c.email, 1) || '***@' || split_part(c.email, '@', 2) END;
    source_value := c.hs_object_source;
    created_on   := (c.created_at AT TIME ZONE 'UTC')::DATE;

    verdict := CASE
      WHEN (c.created_at AT TIME ZONE 'UTC') < p_since                     THEN 'skip: created before the start date'
      WHEN c.hs_object_source IS DISTINCT FROM p_source                    THEN 'skip: not added by hand in HubSpot'
      WHEN EXISTS (SELECT 1 FROM public.contact_inquiries i WHERE i.hubspot_contact_id = c.id) THEN 'skip: already in Supabase'
      WHEN c.email IS NULL OR c.email !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' OR char_length(c.email) > 254 THEN 'skip: no usable email'
      WHEN who = '' OR char_length(who) > 200                              THEN 'skip: no usable name'
      ELSE 'would import'
    END;

    IF verdict = 'would import' AND p_apply THEN
      INSERT INTO public.contact_inquiries (
        created_at, name, email, phone, job_title, organization, marketing_consent, consent_text, consent_timestamp,
        source, sync_status, hubspot_contact_id, hubspot_created_by_sync, last_synced_at
      ) VALUES (
        c.created_at AT TIME ZONE 'UTC', who, c.email, left(c.phone, 50), left(c.jobtitle, 200), left(c.company, 200),
        FALSE, NULL, NULL,                      -- consent is never copied from HubSpot
        'hubspot', 'synced', c.id, FALSE, now() -- FALSE: the website did not create this contact, so it may never delete it
      ) ON CONFLICT DO NOTHING;
      verdict := 'imported';
    END IF;
    outcome := verdict;
    RETURN NEXT;
  END LOOP;
END $$;

-- only the database owner (and the schedule) may run it; never the public key or a signed-in visitor
REVOKE ALL ON FUNCTION public.import_hubspot_contacts(TIMESTAMPTZ, TEXT, BOOLEAN, INTEGER) FROM PUBLIC, anon, authenticated;

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- HOW TO USE IT (in this order)
--
--  1. DRY RUN: shows what would happen and saves nothing. Replace the date with the day you want to start from.
--       select * from public.import_hubspot_contacts('2026-12-01');
--     Look at source_value: if your hand-added contacts show a value other than CRM_UI, pass it as the second argument.
--     Check the outcome column. Only rows saying "would import" will be saved.
--
--  2. APPLY ONCE by hand when the dry run looks right:
--       select * from public.import_hubspot_contacts('2026-12-01', 'CRM_UI', true);
--
--  3. SCHEDULE (optional, off until you run it): every 15 minutes. Replace the date. To stop it, run the second line.
--       select cron.schedule('import-hubspot-contacts', '*/15 * * * *',
--         $job$ select count(*) from public.import_hubspot_contacts('2026-12-01', 'CRM_UI', true) $job$);
--       select cron.unschedule('import-hubspot-contacts');
-- ============================================================================
