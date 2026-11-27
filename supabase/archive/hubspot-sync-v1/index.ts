// supabase/functions/hubspot-sync/index.ts — HTTP entry point (Deno / Supabase Edge Function)
//
// Modes
//   POST { "inquiryId": "INQ-..." }            browser, right after the inquiry is stored.
//                                               Processes only pending/failed rows that are due.
//   POST { "retryDue": true }                  scheduler. Requires header x-cron-secret.
//   POST { "inquiryId": "...", "force": true } operator re-drive of a requires_attention row.
//                                               Requires header x-cron-secret.
//
// Secrets (supabase secrets set ...) — never in the frontend, never in git:
//   HUBSPOT_SERVICE_KEY           required  HubSpot Service Key
//   CRON_SECRET                   required for retryDue / force
//   HUBSPOT_LIFECYCLE_STAGE       optional  lifecycle stage for NEW contacts only (default "lead")
//   HUBSPOT_CONTACT_OWNER_ID      optional  owner for new contacts (a real HubSpot owner id)
//   HUBSPOT_CREATE_COMPANIES      optional  "true" to create a company when a valid domain has no match
//   HUBSPOT_TASKS_ENABLED         optional  "true" once the key is authorised to create tasks
//   HUBSPOT_TASK_OWNER_ID         optional  owner of follow-up tasks (a real HubSpot owner id)
//   HUBSPOT_TASK_DUE_DAYS         optional  due-date policy: days after submission
//   HUBSPOT_MAX_ATTEMPTS          optional  default 5
//   ALERT_WEBHOOK_URL             optional  Slack-style incoming webhook ({"text": ...}); one message per inquiry
//                                           that reaches requires_attention. Ids and counts only, no personal data.
//   (SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are injected automatically)
//
// Logging: only ids, statuses and counts. Never emails or message text.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { syncInquiry, syncFollowup, followupConfigured, type InquiryRow, type SyncConfig, type Store } from './core.ts';
import { createHubSpotApi } from './hubspot.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const num = (v: string | undefined) => (v !== undefined && v !== '' && Number.isFinite(Number(v)) ? Number(v) : undefined);

function loadConfig(): SyncConfig {
  const env = (k: string) => Deno.env.get(k);
  return {
    lifecycleStage: env('HUBSPOT_LIFECYCLE_STAGE') || 'lead',
    contactOwnerId: env('HUBSPOT_CONTACT_OWNER_ID') || undefined,
    createCompanies: env('HUBSPOT_CREATE_COMPANIES') === 'true',
    tasksEnabled: env('HUBSPOT_TASKS_ENABLED') === 'true',
    taskOwnerId: env('HUBSPOT_TASK_OWNER_ID') || undefined,
    taskDueDays: num(env('HUBSPOT_TASK_DUE_DAYS')),
    maxAttempts: num(env('HUBSPOT_MAX_ATTEMPTS')) ?? 5,
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ ok: false, error: 'POST only' }, 405);

  let payload: { inquiryId?: string; retryDue?: boolean; force?: boolean } = {};
  try { payload = await req.json(); } catch { /* validated below */ }

  const cronSecret = Deno.env.get('CRON_SECRET');
  const isOperator = Boolean(cronSecret) && req.headers.get('x-cron-secret') === cronSecret;
  if ((payload.retryDue || payload.force) && !isOperator) return json({ ok: false, error: 'forbidden' }, 403);
  if (!payload.retryDue && (typeof payload.inquiryId !== 'string' || !payload.inquiryId)) {
    return json({ ok: false, error: 'inquiryId is required' }, 400);
  }

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const store: Store = {
    async patch(id, fields) {
      const { error } = await db.from('inquiries').update(fields).eq('id', id);
      if (error) throw new Error(`db update failed (${error.code || 'unknown'})`);
    },
  };

  const key = Deno.env.get('HUBSPOT_SERVICE_KEY');
  const cfg = loadConfig();
  const api = key ? createHubSpotApi(key) : null;

  // Claim: the database decides who owns a row, so concurrent calls cannot double-process it.
  let claimed: InquiryRow[] = [];
  if (payload.retryDue) {
    const { data, error } = await db.rpc('claim_due_inquiries', { p_limit: 20 });
    if (error) return json({ ok: false, error: 'claim failed' }, 500);
    claimed = (data || []) as InquiryRow[];
  } else {
    const { data, error } = await db.rpc('claim_inquiry_for_sync', { p_id: payload.inquiryId, p_force: Boolean(payload.force) });
    if (error) return json({ ok: false, error: 'claim failed' }, 500);
    claimed = (data || []) as InquiryRow[];
  }

  // Nothing claimed: already synced / processing elsewhere / waiting for its retry time. Report state only.
  if (!payload.retryDue && claimed.length === 0) {
    const { data } = await db.from('inquiries').select('sync_status').eq('id', payload.inquiryId).maybeSingle();
    if (!data) return json({ ok: false, error: 'Inquiry not found' }, 404);
    return json({ ok: data.sync_status === 'synced', status: data.sync_status, claimed: false });
  }

  const results: Array<{ id: string; status: string }> = [];
  for (const row of claimed) {
    if (!api) {
      // No credential configured: keep the inquiry, mark it for attention, never lose it.
      await store.patch(row.id, { sync_status: 'requires_attention', sync_error: 'HubSpot service key is not configured', locked_at: null });
      results.push({ id: row.id, status: 'requires_attention' });
      continue;
    }
    const out = await syncInquiry(row, api, store, cfg);
    console.log(JSON.stringify({ event: 'inquiry_sync', id: row.id, status: out.status, attempts: out.attempts, company: out.companyStatus, followup: out.followup }));
    results.push({ id: row.id, status: out.status });
  }

  // Scheduler also drains the follow-up queue once task creation has been configured.
  let followupsCreated = 0;
  if (payload.retryDue && api && followupConfigured(cfg)) {
    const { data } = await db.from('inquiries').select('*')
      .eq('sync_status', 'synced').eq('followup_status', 'queued').not('hubspot_contact_id', 'is', null).limit(20);
    for (const row of (data || []) as InquiryRow[]) {
      try { if ((await syncFollowup(row, api, store, cfg)) === 'created') followupsCreated++; } catch { /* retried next run */ }
    }
  }

  // Alert once per inquiry that needs a human (ids only; never emails or message text).
  let alerted = 0;
  if (payload.retryDue) {
    const hook = Deno.env.get('ALERT_WEBHOOK_URL');
    const { data: stuck } = await db.from('inquiries')
      .select('id, sync_error').eq('sync_status', 'requires_attention').is('alerted_at', null).limit(20);
    if (stuck?.length) {
      let delivered = false;
      if (hook) {
        try {
          const lines = stuck.map((r: { id: string; sync_error: string | null }) => `- ${r.id}: ${String(r.sync_error || 'unknown').slice(0, 120)}`);
          const text = [
            `3XMAG website: ${stuck.length} inquiry sync(s) need attention`,
            ...lines,
            'See the runbook: docs/hubspot-sync-runbook.md',
          ].join('\n');
          const res = await fetch(hook, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text }),
          });
          delivered = res.ok;
        } catch { delivered = false; }
      }
      if (hook && delivered) {
        await db.from('inquiries').update({ alerted_at: new Date().toISOString() }).in('id', stuck.map((r: { id: string }) => r.id));
        alerted = stuck.length;
      }
    }
  }

  if (payload.retryDue) return json({ ok: true, processed: results.length, followupsCreated, alerted, results });
  const only = results[0];
  return json({ ok: only?.status === 'synced', status: only?.status, claimed: true });
});
