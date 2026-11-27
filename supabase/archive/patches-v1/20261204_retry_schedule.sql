-- ============================================================================
-- Retry schedule: every 5 minutes, retry inquiries whose HubSpot sync failed, and create queued follow-up tasks.
-- Run in: Dashboard -> SQL Editor. Replace the THREE placeholders below first (they are NOT secrets in git):
--   PASTE_PROJECT_URL   e.g. https://abcd1234.supabase.co
--   PASTE_ANON_KEY      Project Settings -> API Keys (the public anon / publishable key)
--   PASTE_CRON_SECRET   the same value you set with: supabase secrets set CRON_SECRET=...
--
-- The cron secret is stored in Supabase Vault (encrypted) and read by the job at run time,
-- so it never appears in the job's text in cron.job.
-- Re-running this file is safe: it replaces the vault entry and the job.
-- ============================================================================

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- 1. Cron secret into Vault
delete from vault.secrets where name = 'hubspot_cron_secret';
select vault.create_secret(
  'PASTE_CRON_SECRET',
  'hubspot_cron_secret',
  'Authorises hubspot-sync retry/erase calls. Must equal the CRON_SECRET function secret.'
);

-- 2. The schedule (cron.schedule with an existing name updates that job)
select cron.schedule('hubspot-sync-retry', '*/5 * * * *', $job$
  select net.http_post(
    url     := 'PASTE_PROJECT_URL/functions/v1/hubspot-sync',
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'apikey',        'PASTE_ANON_KEY',
      'Authorization', 'Bearer PASTE_ANON_KEY',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'hubspot_cron_secret' limit 1)
    ),
    body    := '{"retryDue": true}'::jsonb
  );
$job$);

-- 3. Check the job exists
select jobname, schedule, active from cron.job;

-- 4. Prove the wiring right now (do not wait 5 minutes): call the function once, then read the response.
select net.http_post(
  url     := 'PASTE_PROJECT_URL/functions/v1/hubspot-sync',
  headers := jsonb_build_object(
    'Content-Type',  'application/json',
    'apikey',        'PASTE_ANON_KEY',
    'Authorization', 'Bearer PASTE_ANON_KEY',
    'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'hubspot_cron_secret' limit 1)
  ),
  body    := '{"retryDue": true}'::jsonb
) as request_id;

-- Run this separately a few seconds later. Expect status_code 200 and content like {"ok":true,"processed":0,...}.
-- 403 = the vault secret does not match the CRON_SECRET function secret.
-- select status_code, content from net._http_response order by id desc limit 1;

-- Later, to see the scheduled runs:
-- select status, start_time from cron.job_run_details order by start_time desc limit 5;
