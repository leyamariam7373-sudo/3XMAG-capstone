-- ============================================================================
-- STEP 3 of 3: connect the database to HubSpot (webhook and 5-minute retry).
-- Run in: Dashboard -> SQL Editor, AFTER 1_setup.sql and AFTER deploying the sync-hubspot function.
-- Replace the THREE placeholders below first. PASTE_PROJECT_URL and PASTE_ANON_KEY appear several times: replace every one.
-- Never save or commit the real values:
--   PASTE_PROJECT_URL     e.g. https://abcd1234.supabase.co
--   PASTE_ANON_KEY        Project Settings -> API Keys (the public anon / publishable key)
--   PASTE_WEBHOOK_SECRET  the same value you set with: supabase secrets set WEBHOOK_SECRET=...
-- (Prefer clicking? Dashboard -> Database -> Webhooks does the same; see docs/MIGRATING.md. The header
--  x-webhook-secret is required either way.)
--
-- Re-running is safe: it replaces the trigger, the vault entry and the job. Use the same secret value as WEBHOOK_SECRET.
-- ============================================================================

create extension if not exists pg_net;
create extension if not exists pg_cron;

-- 1. The Database Webhook: every INSERT / UPDATE / DELETE on inquiries calls the function.
--    (Webhooks are asynchronous and do not retry; the schedule in step 3 is the safety net.)
-- (This uses pg_net directly, so it does not depend on the dashboard's "Database Webhooks" feature being enabled.)
create or replace function public.notify_sync_hubspot() returns trigger
language plpgsql security definer set search_path = public, extensions as $fn$
begin
  perform net.http_post(
    url     := 'PASTE_PROJECT_URL/functions/v1/sync-hubspot',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer PASTE_ANON_KEY',
      'x-webhook-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'hubspot_webhook_secret' limit 1)
    ),
    body    := jsonb_build_object(
      'type', TG_OP, 'table', TG_TABLE_NAME, 'schema', TG_TABLE_SCHEMA,
      'record',     case when TG_OP = 'DELETE' then null else to_jsonb(new) end,
      'old_record', case when TG_OP = 'INSERT' then null else to_jsonb(old) end
    ),
    timeout_milliseconds := 5000
  );
  return coalesce(new, old);
exception when others then
  return coalesce(new, old);   -- a sync problem must never block saving or deleting an inquiry
end $fn$;
revoke all on function public.notify_sync_hubspot() from public, anon, authenticated;

drop trigger if exists sync_hubspot_on_inquiry on public.contact_inquiries;
create trigger sync_hubspot_on_inquiry
  after insert or update or delete on public.contact_inquiries
  for each row execute function public.notify_sync_hubspot();

-- 2. The secret again, in Vault (encrypted), so the schedule below does not carry it in its text.
delete from vault.secrets where name = 'hubspot_webhook_secret';
select vault.create_secret('PASTE_WEBHOOK_SECRET', 'hubspot_webhook_secret', 'Must equal the WEBHOOK_SECRET function secret.');

-- 3. Safety net: every 5 minutes, link inquiries that never got a HubSpot contact (an outage, a failed call).
select cron.schedule('sync-hubspot-retry', '*/5 * * * *', $job$
  select net.http_post(
    url     := 'PASTE_PROJECT_URL/functions/v1/sync-hubspot',
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'Authorization', 'Bearer PASTE_ANON_KEY',
      'x-webhook-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'hubspot_webhook_secret' limit 1)
    ),
    body    := '{"type": "RETRY"}'::jsonb
  );
$job$);

-- Check: the trigger and the job exist.
select tgname from pg_trigger where tgname = 'sync_hubspot_on_inquiry' and not tgisinternal;
select jobname, schedule, active from cron.job where jobname = 'sync-hubspot-retry';

-- Prove the retry wiring now, then (a few seconds later, run separately) read the answer. Expect 200 and {"ok":true,"tried":0,...}
-- select net.http_post(url := 'PASTE_PROJECT_URL/functions/v1/sync-hubspot',
--   headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer PASTE_ANON_KEY',
--     'x-webhook-secret', (select decrypted_secret from vault.decrypted_secrets where name='hubspot_webhook_secret' limit 1)),
--   body := '{"type":"RETRY"}'::jsonb);
-- select status_code, content from net._http_response order by id desc limit 1;
