// supabase/functions/sync-hubspot/index.ts: HTTP entry point (Deno / Supabase Edge Function).
//
// Called by a Supabase Database Webhook on every INSERT / UPDATE / DELETE of public.contact_inquiries
// (see supabase/sql/3_hubspot_connection.sql and docs/MIGRATING.md), and by a scheduled retry.
//
// Request body (sent by the webhook):  { type, table, schema, record, old_record }
// Scheduled retry:                      { "type": "RETRY" }
//
// Secrets (supabase secrets set ...): never in the frontend, never in git:
//   HUBSPOT_ACCESS_TOKEN            required  HubSpot Service Key / private-app token (falls back to HUBSPOT_SERVICE_KEY)
//   WEBHOOK_SECRET                  required  long random string; the webhook must send it in the x-webhook-secret header
//   HUBSPOT_LIFECYCLE_STAGE         optional  lifecycle stage for NEW contacts only (default "lead")
//   HUBSPOT_CONTACT_OWNER_ID        optional  owner for NEW contacts (a real HubSpot owner id)
//   HUBSPOT_DELETE_EXISTING_CONTACTS optional "true" to also delete HubSpot contacts that existed before the website created anything
//   HUBSPOT_CREATE_COMPANIES        optional  "true" = create a company when a valid domain matches none (needs companies.write)
//   HUBSPOT_ANALYTICS_PROPERTIES    optional  "true" = also fill the reportable inquiry_* contact properties (create them first: scripts/hubspot-create-properties.mjs)
//   HUBSPOT_TASKS_ENABLED           optional  "true" = the follow-up task is allowed; also needs the next two, else it stays queued
//   HUBSPOT_TASK_OWNER_ID           optional  HubSpot owner id the follow-up task is assigned to
//   HUBSPOT_TASK_DUE_DAYS           optional  task due N days after submission, at 10:00 America/Toronto
//   HUBSPOT_MAX_ATTEMPTS            optional  automatic attempts before "requires attention" (default 5)
//   HUBSPOT_DELETE_FROM_SUPABASE    optional  "true" = a contact deleted in HubSpot also deletes its inquiry and file here (off by default)
//   HUBSPOT_DELETE_GRACE_HOURS      optional  how long a contact must stay missing before anything is deleted (default 24)
//   ALERT_WEBHOOK_URL               optional  Slack/Teams/Chat incoming-webhook URL for the one-time "needs attention" alert
//   (SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are injected automatically)
//
// Logging: only ids and actions. Never emails or message text.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { handleInquiryEvent, reconcileDeletedContacts, retryDue, sanitize, type Db, type Deps, type Inquiry, type Storage, type WebhookPayload } from './core.ts';
import { createHubSpotApi } from './hubspot.ts';

const BUCKET = 'inquiry-files';
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** Constant-time string comparison, so the secret cannot be guessed from response timing. */
function safeEqual(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'POST only' }, 405);

  // Fail closed: without a configured secret nothing is processed.
  const secret = Deno.env.get('WEBHOOK_SECRET');
  if (!secret) return json({ ok: false, error: 'WEBHOOK_SECRET is not configured' }, 500);
  if (!safeEqual(req.headers.get('x-webhook-secret') ?? '', secret)) return json({ ok: false, error: 'forbidden' }, 403);

  const token = Deno.env.get('HUBSPOT_ACCESS_TOKEN') || Deno.env.get('HUBSPOT_SERVICE_KEY');
  if (!token) return json({ ok: false, error: 'HubSpot token is not configured' }, 500);

  let payload: WebhookPayload;
  try { payload = await req.json(); } catch { return json({ ok: false, error: 'invalid JSON' }, 400); }

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  const db: Db = {
    async getInquiry(id) {
      const { data, error } = await admin.from('contact_inquiries').select('*').eq('id', id).maybeSingle();
      if (error) throw new Error('database read failed');
      return (data as Inquiry) ?? null;
    },
    async patch(id, fields) {
      // undefined values are dropped by JSON; null clears a column
      const { error } = await admin.from('contact_inquiries').update(fields).eq('id', id);
      if (error) throw new Error('database write failed');
    },
    async claim(id, force) {
      const { data, error } = await admin.rpc('claim_inquiry_for_sync', { p_id: id, p_force: force });
      if (error) throw new Error('database claim failed');
      return ((data as Inquiry[]) ?? [])[0] ?? null;
    },
    async claimDue(limit) {
      const { data, error } = await admin.rpc('claim_due_inquiries', { p_limit: limit });
      if (error) throw new Error('database claim failed');
      return (data as Inquiry[]) ?? [];
    },
    async countOtherInquiriesForContact(contactId, excludeId) {
      const { count, error } = await admin.from('contact_inquiries').select('id', { count: 'exact', head: true })
        .eq('hubspot_contact_id', contactId).neq('id', excludeId);
      if (error) throw new Error('database read failed');
      return count ?? 0;
    },
    async listLinkedInquiries() {
      const { data, error } = await admin.from('contact_inquiries')
        .select('id, email, hubspot_contact_id, hubspot_missing_since, kmz_file_path').not('hubspot_contact_id', 'is', null);
      if (error) throw new Error('database read failed');
      return data ?? [];
    },
    async deleteInquiry(id) {
      const { error } = await admin.from('contact_inquiries').delete().eq('id', id);
      if (error) throw new Error('database delete failed');
    },
    async contactCreatedBySync(contactId) {
      const { count, error } = await admin.from('contact_inquiries').select('id', { count: 'exact', head: true })
        .eq('hubspot_contact_id', contactId).eq('hubspot_created_by_sync', true);
      if (error) throw new Error('database read failed');
      return (count ?? 0) > 0;
    },
  };
  const storage: Storage = {
    async removeFile(path) {
      const { error } = await admin.storage.from(BUCKET).remove([path]);
      if (error) throw new Error('file removal failed');
    },
  };
  const alertUrl = Deno.env.get('ALERT_WEBHOOK_URL');
  const deps: Deps = {
    hubspot: createHubSpotApi(token),
    db, storage,
    cfg: {
      lifecycleStage: Deno.env.get('HUBSPOT_LIFECYCLE_STAGE') || 'lead',
      contactOwnerId: Deno.env.get('HUBSPOT_CONTACT_OWNER_ID') || undefined,
      deleteExistingContacts: Deno.env.get('HUBSPOT_DELETE_EXISTING_CONTACTS') === 'true',
      createCompanies: Deno.env.get('HUBSPOT_CREATE_COMPANIES') === 'true',
      analyticsProperties: Deno.env.get('HUBSPOT_ANALYTICS_PROPERTIES') === 'true',
      tasksEnabled: Deno.env.get('HUBSPOT_TASKS_ENABLED') === 'true',
      taskOwnerId: Deno.env.get('HUBSPOT_TASK_OWNER_ID') || undefined,
      taskDueDays: Number.isFinite(Number(Deno.env.get('HUBSPOT_TASK_DUE_DAYS'))) && Deno.env.get('HUBSPOT_TASK_DUE_DAYS') ? Number(Deno.env.get('HUBSPOT_TASK_DUE_DAYS')) : undefined,
      maxAttempts: Number(Deno.env.get('HUBSPOT_MAX_ATTEMPTS')) || 5,
      // the link HubSpot staff click: always our own bucket, never a value typed by a visitor
      fileUrlFor: (path: string) => `${Deno.env.get('SUPABASE_URL')}/storage/v1/object/public/${BUCKET}/${encodeURIComponent(path)}`,
    },
    alert: alertUrl ? async (text: string) => {
      // Slack / Teams / Google Chat style incoming webhook. Carries an id and a reason, never personal data.
      const res = await fetch(alertUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });
      if (!res.ok) throw new Error('alert failed');
    } : undefined,
  };

  try {
    if ((payload as { type?: string }).type === 'RETRY') {
      const result = await retryDue(deps);
      console.log(JSON.stringify({ event: 'retry', ...result }));
      // OPTIONAL and off by default: deletions that start in HubSpot (see reconcileDeletedContacts)
      let deletions: unknown;
      if (Deno.env.get('HUBSPOT_DELETE_FROM_SUPABASE') === 'true') {
        try {
          deletions = await reconcileDeletedContacts(deps, { graceHours: Number(Deno.env.get('HUBSPOT_DELETE_GRACE_HOURS')) || 24 });
          console.log(JSON.stringify({ event: 'reconcile_deletions', ...(deletions as object) }));
        } catch (err) {
          deletions = { error: 'check failed, nothing was changed' };
          console.log(JSON.stringify({ event: 'reconcile_failed', error: sanitize((err as Error)?.message) }));
        }
      }
      return json({ ok: true, ...result, deletions });
    }
    const out = await handleInquiryEvent(payload, deps);
    console.log(JSON.stringify({ event: 'sync', type: payload.type, id: payload.record?.id ?? payload.old_record?.id, ...out }));
    return json({ ok: true, ...out });
  } catch (err) {
    // The row is already saved; the scheduled retry links it later. Never log personal data.
    console.log(JSON.stringify({ event: 'sync_failed', type: payload.type, id: payload.record?.id ?? payload.old_record?.id, error: sanitize((err as Error)?.message) }));
    return json({ ok: false, error: 'sync failed' }, 500);
  }
});
