// supabase/functions/hubspot-sync/index.ts — HTTP entry point (Deno / Supabase Edge Function)
//
// Modes
//   POST { "inquiryId": "INQ-..." }            browser, right after the inquiry is stored.
//                                               Processes only pending/failed rows that are due.
//   POST { "retryDue": true }                  scheduler. Requires header x-cron-secret.
//   POST { "inquiryId": "...", "force": true } operator re-drive of a requires_attention row.
//                                               Requires header x-cron-secret.
//   POST { "erase": { "email": "...", "confirm": true } }
//                                               operator-only privacy erasure of one person in HubSpot AND Supabase.
//                                               Dry run unless confirm is true. Requires header x-cron-secret.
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
//   HUBSPOT_ERASE_EXTRA_PROPERTIES optional comma-separated extra HubSpot contact properties to blank on an erasure
//                                           (custom properties your team uses that hold personal data)
//   ALERT_WEBHOOK_URL             optional  Slack-style incoming webhook ({"text": ...}); one message per inquiry
//                                           that reaches requires_attention. Ids and counts only, no personal data.
//   (SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are injected automatically)
//
// HubSpot -> Supabase deletion reconciliation runs inside every { retryDue: true } call (see reconcile.ts).
// Logging: only ids, statuses and counts. Never emails or message text.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { syncInquiry, syncFollowup, followupConfigured, type InquiryRow, type SyncConfig, type Store } from './core.ts';
import { createHubSpotApi } from './hubspot.ts';
import { erasePerson, type EraseStore } from './erase.ts';
import { reconcileDeletedContacts, type ReconcileStore } from './reconcile.ts';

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

// Supabase-backed store for HubSpot-deletion reconciliation (HubSpot -> Supabase only).
function reconcileStore(db: ReturnType<typeof createClient>): ReconcileStore {
  const BUCKET = 'inquiry-attachments';
  const update = async (ids: string[], fields: Record<string, unknown>) => {
    const { error } = await db.from('inquiries').update(fields).in('id', ids);
    if (error) throw new Error('reconcile update failed');
  };
  return {
    async candidates(limit) {
      const { data, error } = await db.from('inquiries')
        .select('id, email, hubspot_contact_id, hubspot_missing_since, attachments')
        .eq('sync_status', 'synced').is('anonymised_at', null).not('hubspot_contact_id', 'is', null)
        .order('reconciled_at', { ascending: true, nullsFirst: true }).limit(limit);
      if (error) throw new Error('reconcile lookup failed');
      return data || [];
    },
    markChecked: (ids) => update(ids, { reconciled_at: new Date().toISOString() }),
    clearMissing: (ids) => update(ids, { hubspot_missing_since: null }),
    markMissing: (ids, sinceIso) => update(ids, { hubspot_missing_since: sinceIso }),
    relink: (ids, contactId) => update(ids, { hubspot_contact_id: contactId, hubspot_missing_since: null }),
    async anonymise(rows) {
      const paths = rows.flatMap((r) => (r.attachments || []).map((a) => a?.path).filter((p): p is string => Boolean(p)));
      if (paths.length) {
        const { error } = await db.storage.from(BUCKET).remove(paths);
        if (error) throw new Error('file removal failed');
      }
      let n = 0;
      for (const r of rows) {
        // Personal data goes; business fields (sector, location, budget, dates, sync metadata) stay for statistics.
        const { error } = await db.from('inquiries').update({
          full_name: '[erased]', email: `erased-${r.id.toLowerCase()}@example.com`,
          phone: null, job_title: null, organization: null, company_domain: null,
          comments: null, existing_datasets: null, aoi_file_name: null, attachments: [],
          hubspot_contact_id: null, hubspot_company_id: null, hubspot_note_id: null, hubspot_task_id: null,
          hubspot_missing_since: null, sync_status: 'skipped', anonymised_at: new Date().toISOString(),
        }).eq('id', r.id);
        if (error) throw new Error('anonymise failed');
        n++;
      }
      return n;
    },
  };
}

// Supabase-backed store for privacy erasure.
function eraseStore(db: ReturnType<typeof createClient>): EraseStore {
  const BUCKET = 'inquiry-attachments';
  return {
    async findInquiriesByEmail(email) {
      // ilike treats % and _ as wildcards (and _ is common in emails), so escape them and then
      // re-check for an exact match in code: a wildcard must never select someone else's rows.
      const escaped = email.replace(/[\\%_]/g, (c) => '\\' + c);
      const { data, error } = await db.from('inquiries')
        .select('id, email, hubspot_contact_id, hubspot_note_id, hubspot_task_id, attachments')
        .ilike('email', escaped);
      if (error) throw new Error('lookup failed');
      return (data || []).filter((r: { email: string }) => r.email.trim().toLowerCase() === email);
    },
    async quarantine(ids) {
      const { error } = await db.from('inquiries').update({ sync_status: 'skipped', locked_at: null, next_retry_at: null }).in('id', ids);
      if (error) throw new Error('quarantine failed');
    },
    async removeFiles(paths) {
      const { data, error } = await db.storage.from(BUCKET).remove(paths);
      if (error) throw new Error('file removal failed');
      return data?.length ?? 0;
    },
    async deleteInquiries(ids) {
      const { data, error } = await db.from('inquiries').delete().in('id', ids).select('id');
      if (error) throw new Error('row deletion failed');
      return data?.length ?? 0;
    },
    async logErasure(entry) {
      const { error } = await db.from('erasure_log').insert([entry]);
      if (error) console.log(JSON.stringify({ event: 'erasure_log_failed' }));
    },
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ ok: false, error: 'POST only' }, 405);

  let payload: { inquiryId?: string; retryDue?: boolean; force?: boolean; erase?: { email?: string; confirm?: boolean } } = {};
  try { payload = await req.json(); } catch { /* validated below */ }

  const cronSecret = Deno.env.get('CRON_SECRET');
  const isOperator = Boolean(cronSecret) && req.headers.get('x-cron-secret') === cronSecret;
  // ── Privacy erasure (operator only) ──
  if (payload.erase) {
    if (!isOperator) return json({ ok: false, error: 'forbidden' }, 403);
    const hsKey = Deno.env.get('HUBSPOT_SERVICE_KEY');
    if (!hsKey) return json({ ok: false, error: 'HubSpot service key is not configured' }, 500);
    const extraErase = (Deno.env.get('HUBSPOT_ERASE_EXTRA_PROPERTIES') || '').split(',').map((x) => x.trim()).filter(Boolean);
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const result = await erasePerson({ email: payload.erase.email, confirm: payload.erase.confirm === true }, createHubSpotApi(hsKey, { eraseExtraProperties: extraErase }), eraseStore(admin));
    console.log(JSON.stringify({ event: 'erase', ok: result.ok, dryRun: 'dryRun' in result ? result.dryRun : undefined, complete: 'complete' in result ? result.complete : undefined }));
    return json(result, result.ok ? 200 : 400);
  }

  if ((payload.retryDue || payload.force) && !isOperator) return json({ ok: false, error: 'forbidden' }, 403);
  if (!payload.retryDue && (typeof payload.inquiryId !== 'string' || !payload.inquiryId)) {
    return json({ ok: false, error: 'inquiryId is required' }, 400);
  }

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const store: Store = {
    // Files are read with the service role: the bucket is private, so nobody else can.
    async readAttachment(path) {
      const { data, error } = await db.storage.from('inquiry-attachments').download(path);
      if (error || !data) throw new Error('attachment not readable');
      return new Uint8Array(await data.arrayBuffer());
    },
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

  // HubSpot -> Supabase: anonymise inquiries whose HubSpot contact was deleted (guarded; see reconcile.ts).
  let reconciled: unknown = null;
  if (payload.retryDue && api) {
    try {
      reconciled = await reconcileDeletedContacts(api, reconcileStore(db));
      console.log(JSON.stringify({ event: 'reconcile', ...(reconciled as Record<string, number>) }));
    } catch {
      console.log(JSON.stringify({ event: 'reconcile_unavailable' })); // e.g. patch not applied yet; never blocks retries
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

  if (payload.retryDue) return json({ ok: true, processed: results.length, followupsCreated, alerted, reconciled, results });
  const only = results[0];
  return json({ ok: only?.status === 'synced', status: only?.status, claimed: true });
});
