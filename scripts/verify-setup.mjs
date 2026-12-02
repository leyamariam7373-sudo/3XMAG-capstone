// scripts/verify-setup.mjs: check that a Supabase project is configured correctly for the 3XMAG inquiry pipeline.
//
//   node scripts/verify-setup.mjs
//
// Reads VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY from .env (or SUPABASE_URL / SUPABASE_ANON_KEY).
// Optional, for the deeper checks (it cleans up everything it creates; nothing is stored in files):
//   SUPABASE_SERVICE_ROLE_KEY   enables the inquiry, file-upload and end-to-end HubSpot checks
//   HUBSPOT_ACCESS_TOKEN        enables the HubSpot credential check (HUBSPOT_SERVICE_KEY also accepted)
//
// Prints PASS / FAIL / WARN / INFO per check. Exit code 1 if anything FAILs.
// The checks that write data (an inquiry, a tiny KML file) run ONLY with the service key, because only then can they be
// deleted again afterwards. If the database webhook is connected, the test inquiry also creates and removes one fictional
// HubSpot contact (verify-setup-...@example.com).

import fs from 'node:fs';
import crypto from 'node:crypto';

function envFromFile() {
  try {
    return Object.fromEntries(
      fs.readFileSync('.env', 'utf8').split(/\r?\n/)
        .filter((l) => l.includes('=') && !l.trim().startsWith('#'))
        .map((l) => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')]; }),
    );
  } catch { return {}; }
}
const f = envFromFile();
const URL_ = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || f.VITE_SUPABASE_URL || '').replace(/\/$/, '');
const ANON = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || f.VITE_SUPABASE_ANON_KEY || '';
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const HS = process.env.HUBSPOT_ACCESS_TOKEN || process.env.HUBSPOT_SERVICE_KEY || '';

let failed = false;
const out = (tag, name, info = '') => { console.log(`${tag.padEnd(5)} ${name}${info ? ' - ' + info : ''}`); if (tag === 'FAIL') failed = true; };
const pass = (n, i) => out('PASS', n, i);
const fail = (n, i) => out('FAIL', n, i);
const warn = (n, i) => out('WARN', n, i);
const info = (n, i) => out('INFO', n, i);

console.log(`Checking project: ${URL_ ? new URL(URL_).host : '(none)'}\n`);
if (!URL_ || !ANON) { console.error('Missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY (check .env).'); process.exit(1); }

// New-style keys (sb_publishable_ / sb_secret_) are not JWTs: send them in apikey only.
const hdr = (key) => ({ apikey: key, 'Content-Type': 'application/json', ...(key.startsWith('sb_') ? {} : { Authorization: `Bearer ${key}` }) });
const anon = (path, init = {}) => fetch(`${URL_}${path}`, { ...init, headers: { ...hdr(ANON), ...(init.headers || {}) } });
const svc = (path, init = {}) => fetch(`${URL_}${path}`, { ...init, headers: { ...hdr(SERVICE), ...(init.headers || {}) } });
const json = async (r) => { try { return await r.json(); } catch { return null; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const uuid = () => crypto.randomUUID();

async function main() {
  // 1. Reachability + public read of website data
  let r;
  try { r = await anon('/rest/v1/project_categories?select=id'); } catch { fail('Supabase reachable', 'could not connect; check VITE_SUPABASE_URL'); return; }
  if (r.status === 401) { fail('Supabase reachable', 'anon key rejected (HTTP 401); check VITE_SUPABASE_ANON_KEY'); return; }
  const cats = await json(r);
  r.ok && Array.isArray(cats) ? pass('website tables exist; public can read project_categories', `${cats.length} categories`)
    : fail('website tables exist; public can read project_categories', `HTTP ${r.status}; has supabase/sql/1_setup.sql been run?`);
  const sc = await anon('/rest/v1/website_content?select=key&limit=1');
  sc.ok ? pass('public can read website_content') : fail('public can read website_content', `HTTP ${sc.status}`);
  // Projects and case studies: visitors receive the public fields of active projects, never the table itself.
  for (const fn of ['public_projects', 'public_case_studies']) {
    const rpc = await anon(`/rest/v1/rpc/${fn}`, { method: 'POST', body: '{}' });
    rpc.ok ? pass(`public can read ${fn.replace('public_', '').replace('_', ' ')}`) : fail(`public can call ${fn}`, `HTTP ${rpc.status}; run supabase/sql/1_setup.sql`);
  }
  const direct = await anon('/rest/v1/map_projects?select=*&limit=1');
  const rowsSeen = direct.ok ? await json(direct) : [];
  Array.isArray(rowsSeen) && rowsSeen.length === 0
    ? pass('public cannot read the map_projects table (drafts stay private)')
    : fail('public cannot read the map_projects table', 'rows are visible with the public key; run supabase/sql/1_setup.sql');

  // 2. Public key must NOT be able to write website tables
  const probe = `verify-setup-${crypto.randomBytes(4).toString('hex')}`;
  const w = await anon('/rest/v1/map_projects', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ id: probe, title: 'verify-setup', method: 'x' }) });
  if (w.ok) {
    fail('public key cannot WRITE projects', 'the write SUCCEEDED, so row-level security is too open. Re-run supabase/sql/1_setup.sql.');
    const del = SERVICE ? await svc(`/rest/v1/map_projects?id=eq.${probe}`, { method: 'DELETE' }) : await anon(`/rest/v1/map_projects?id=eq.${probe}`, { method: 'DELETE' });
    del.ok ? info('clean-up', 'removed the test project row') : warn('clean-up', `delete project id ${probe} manually`);
  } else pass('public key cannot write map_projects', `blocked (HTTP ${w.status})`);

  // 3. The inquiries table
  const shape = await anon('/rest/v1/contact_inquiries?select=id,kmz_file_path,kmz_public_url,hubspot_contact_id&limit=1');
  if (shape.status === 404 || shape.status === 400) {
    fail('contact_inquiries table has the new shape', `HTTP ${shape.status}; run supabase/sql/1_setup.sql`);
  } else {
    const rows = await json(shape);
    (Array.isArray(rows) && rows.length === 0) || !shape.ok
      ? pass('contact_inquiries table exists and the public key cannot read it')
      : fail('the public key cannot read contact_inquiries', 'inquiry rows were returned: personal data is exposed');
  }

  const health = await anon('/rest/v1/rpc/inquiry_sync_health', { method: 'POST', body: '{}' });
  const hj = await json(health);
  health.ok && hj && typeof hj.total === 'number' && 'synced' in hj && 'requiresAttention' in hj && 'followupsQueued' in hj
    ? pass('dashboard health function works', `${hj.total} inquiries: ${hj.synced} synced, ${hj.failed} failed, ${hj.requiresAttention} need attention, ${hj.stalled} stalled, ${hj.followupsQueued} follow-ups queued`)
    : fail('dashboard health function works', `HTTP ${health.status}; run supabase/sql/1_setup.sql`);

  // 4. The public file bucket: listable by nobody, writable only in the allowed way
  const listed = await anon('/storage/v1/object/list/inquiry-files', { method: 'POST', body: JSON.stringify({ prefix: '', limit: 5 }) });
  const listedRows = await json(listed);
  !listed.ok || (Array.isArray(listedRows) && listedRows.length === 0)
    ? pass('nobody can LIST the inquiry-files bucket with the public key')
    : fail('nobody can LIST the inquiry-files bucket', 'the public key can list files; there must be no select policy on the bucket');

  const oldList = await anon('/storage/v1/object/list/inquiry-attachments', { method: 'POST', body: JSON.stringify({ prefix: '', limit: 5 }) });
  const oldRows = await json(oldList);
  !oldList.ok || (Array.isArray(oldRows) && oldRows.length === 0)
    ? pass('the old inquiry-attachments bucket is closed (or does not exist)')
    : fail('the old inquiry-attachments bucket is still listable', 'run supabase/sql/1_setup.sql (it makes that bucket private)');

  if (SERVICE) {
    const upload = (name, body = 'x') => anon(`/storage/v1/object/inquiry-files/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body });
    const rm = (name) => svc(`/storage/v1/object/inquiry-files/${name}`, { method: 'DELETE' });

    const exe = `${uuid()}-verify.exe`;
    const e = await upload(exe);
    if (e.ok) { fail('upload of a disallowed file type is refused', 'an .exe was accepted'); await rm(exe); } else pass('upload of a disallowed file type is refused', `HTTP ${e.status}`);

    const guessable = 'verify-area.kml';
    const g = await upload(guessable);
    if (g.ok) { fail('file names must start with a random UUID', 'a guessable name was accepted'); await rm(guessable); } else pass('file names must start with a random UUID', `HTTP ${g.status}`);

    const good = `${uuid()}-verify-setup.kml`;
    const ok = await upload(good, '<kml xmlns="http://www.opengis.net/kml/2.2"/>');
    if (!ok.ok) fail('a visitor can upload a KML file', `HTTP ${ok.status}: ${(await ok.text()).slice(0, 120)}`);
    else {
      pass('a visitor can upload a KML file');
      const pub = await fetch(`${URL_}/storage/v1/object/public/inquiry-files/${good}`);
      pub.ok ? pass('the permanent public link works (no login, no expiry)') : fail('the permanent public link works', `HTTP ${pub.status}; the bucket must be public`);
      await rm(good);
    }
  } else {
    warn('file upload tests skipped', 'set SUPABASE_SERVICE_ROLE_KEY to run them: they upload tiny test files and delete them again');
  }

  // 5. The inquiry rules, and the end-to-end HubSpot link (service key: so everything can be cleaned up)
  if (SERVICE) {
    const id = uuid();
    const email = `verify-setup-${id.slice(0, 8)}@example.com`;
    const good = { id, name: 'Verify Setup', email, notes: 'automated setup check' };
    const ins = await anon('/rest/v1/contact_inquiries', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(good) });
    if (!ins.ok) fail('a visitor can submit an inquiry', `HTTP ${ins.status}: ${(await ins.text()).slice(0, 140)}`);
    else {
      pass('a visitor can submit an inquiry');
      const read = await json(await anon(`/rest/v1/contact_inquiries?id=eq.${id}&select=email`));
      Array.isArray(read) && read.length === 0 ? pass('the public key CANNOT read inquiries back (privacy)') : fail('the public key CANNOT read inquiries back', 'the row was readable');

      // Is the database webhook connected, and is HubSpot reachable from the function?
      let state = null;
      for (let i = 0; i < 10 && state?.sync_status !== 'synced'; i++) {
        await sleep(2500);
        const row = await json(await svc(`/rest/v1/contact_inquiries?id=eq.${id}&select=hubspot_contact_id,hubspot_note_id,sync_status,sync_attempts,sync_error,followup_status,company_status`));
        state = row?.[0] || null;
        if (state?.sync_status === 'requires_attention') break;
      }
      state?.sync_status === 'synced' && state.hubspot_contact_id && state.hubspot_note_id
        ? pass('END TO END: the webhook fired; HubSpot contact and note created, status synced', `contact ${state.hubspot_contact_id}, note ${state.hubspot_note_id}, follow-up ${state.followup_status}, company ${state.company_status}`)
        : warn(`end to end: not synced within 25 seconds (status: ${state?.sync_status ?? 'unknown'})`,
            state?.sync_error || 'the database webhook is not connected, a secret is missing, or the HubSpot token lacks a scope (docs/MIGRATING.md)');

      // Deleting the row should (via the webhook) delete the contact the sync created.
      const del = await svc(`/rest/v1/contact_inquiries?id=eq.${id}`, { method: 'DELETE' });
      del.ok ? info('clean-up', 'removed the test inquiry (the webhook removes its HubSpot contact)') : warn('clean-up', `delete inquiry ${id} manually`);
    }

    const bad = await anon('/rest/v1/contact_inquiries', { method: 'POST', body: JSON.stringify({ id: uuid(), name: 'x', email: 'not-an-email' }) });
    if (bad.ok) fail('malformed inquiries are rejected by the database', 'an invalid email was accepted');
    else pass('malformed inquiries are rejected by the database', `HTTP ${bad.status}`);

    const forgedId = uuid();
    const forged = await anon('/rest/v1/contact_inquiries', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ id: forgedId, name: 'Forged', email: 'forged@example.com', hubspot_contact_id: '1', hubspot_created_by_sync: true }) });
    if (forged.ok) { fail('a visitor cannot pre-fill the HubSpot link columns', 'a forged link was accepted'); await svc(`/rest/v1/contact_inquiries?id=eq.${forgedId}`, { method: 'DELETE' }); }
    else pass('a visitor cannot pre-fill the HubSpot link columns', `HTTP ${forged.status}`);

    const forgedSyncId = uuid();
    const forgedSync = await anon('/rest/v1/contact_inquiries', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ id: forgedSyncId, name: 'Forged', email: 'forged2@example.com', sync_status: 'synced', hubspot_note_id: 'x' }) });
    if (forgedSync.ok) { fail('a visitor cannot pre-fill the sync status or note id', 'a forged "synced" row was accepted: it would never reach HubSpot'); await svc(`/rest/v1/contact_inquiries?id=eq.${forgedSyncId}`, { method: 'DELETE' }); }
    else pass('a visitor cannot pre-fill the sync status or note id', `HTTP ${forgedSync.status}`);

    const claim = await anon('/rest/v1/rpc/claim_due_inquiries', { method: 'POST', body: JSON.stringify({ p_limit: 1 }) });
    claim.ok ? fail('the public key cannot call the claim functions', 'claim_due_inquiries is callable by anyone') : pass('the public key cannot call the claim functions', `HTTP ${claim.status}`);

    const badPath = await anon('/rest/v1/contact_inquiries', { method: 'POST', body: JSON.stringify({ id: uuid(), name: 'x', email: 'x@example.com', kmz_file_path: '../../etc/passwd' }) });
    badPath.ok ? fail('file paths are validated by the database', 'a hostile path was accepted') : pass('file paths are validated by the database', `HTTP ${badPath.status}`);
  } else {
    warn('inquiry tests skipped', 'set SUPABASE_SERVICE_ROLE_KEY to run them (submit, privacy, validation, forged links, end-to-end HubSpot link)');
  }

  // 6. Edge Functions
  const sync = await anon('/functions/v1/sync-hubspot', { method: 'POST', body: JSON.stringify({ type: 'INSERT', record: { id: uuid() } }) });
  if (sync.status === 404) fail('sync-hubspot function is deployed', 'not found; run: supabase functions deploy sync-hubspot');
  else if (sync.status === 403) pass('sync-hubspot is deployed and refuses calls without the webhook secret');
  else if (sync.status === 500) warn('sync-hubspot is deployed but not configured', 'set the secrets WEBHOOK_SECRET and HUBSPOT_ACCESS_TOKEN');
  else warn('sync-hubspot protection', `unexpected HTTP ${sync.status} (expected 403)`);

  const hook = await fetch(`${URL_}/functions/v1/hubspot-webhook`, { method: 'POST', body: '[]' });
  const hookBody = await json(hook);
  if (hook.status === 404) info('hubspot-webhook is not deployed', 'optional: only needed to delete inquiries when a contact is deleted in HubSpot');
  else if (hook.status === 401 && hookBody?.error === 'invalid signature') pass('hubspot-webhook is deployed and rejects unsigned requests');
  else if (hook.status === 401) warn('hubspot-webhook is blocked by the JWT check', 'redeploy with: supabase functions deploy hubspot-webhook --no-verify-jwt');
  else fail('hubspot-webhook rejects unsigned requests', `HTTP ${hook.status}; it must answer 401 to a request without a HubSpot signature`);

  // 7. Sign-ups must be disabled (otherwise anyone becomes an admin)
  const email = `${probe}@example.com`;
  const su = await anon('/auth/v1/signup', { method: 'POST', body: JSON.stringify({ email, password: crypto.randomBytes(12).toString('hex') + 'Aa1!' }) });
  if (su.ok) {
    fail('public sign-ups are disabled', 'sign-up SUCCEEDED, so anyone can register as an admin. Turn off "Allow new users to sign up".');
    const created = await json(su);
    const userId = created?.user?.id || created?.id;
    if (SERVICE && userId) { await svc(`/auth/v1/admin/users/${userId}`, { method: 'DELETE' }); info('clean-up', 'removed the test user'); }
    else warn('clean-up', `delete the test user ${email} in Authentication -> Users`);
  } else pass('public sign-ups are disabled', `rejected (HTTP ${su.status})`);

  // 8. Buckets (service key only)
  if (SERVICE) {
    const b = await json(await svc('/storage/v1/bucket'));
    const names = Array.isArray(b) ? b.map((x) => x.name) : [];
    for (const n of ['inquiry-files', 'site-images']) names.includes(n) ? pass(`storage bucket ${n}`) : fail(`storage bucket ${n}`, 'missing');
  }

  // 9. HubSpot credential (optional)
  if (HS) {
    const h = await fetch('https://api.hubapi.com/crm/v3/objects/contacts?limit=1', { headers: { Authorization: `Bearer ${HS}` } });
    h.ok ? pass('HubSpot token accepted (contacts read)') : fail('HubSpot token accepted', `HTTP ${h.status}`);
  } else info('HubSpot checks skipped', 'set HUBSPOT_ACCESS_TOKEN to test the token; also run: node scripts/hubspot-check.mjs');

  // 10. Things that cannot be checked from outside
  info('database webhook', "run in the SQL Editor: select tgname from pg_trigger where tgname = 'sync_hubspot_on_inquiry';  (or see Database > Webhooks)");
  info('retry schedule', "run in the SQL Editor: select jobname, schedule, active from cron.job;  (expect sync-hubspot-retry)");
  info('function secrets', 'run: supabase secrets list  (expect HUBSPOT_ACCESS_TOKEN or HUBSPOT_SERVICE_KEY, and WEBHOOK_SECRET)');
  info('admin user', 'sign in at /admin to confirm at least one admin exists');
}

await main();
console.log(failed ? '\nSome checks FAILED.' : '\nNo failures.');
process.exit(failed ? 1 : 0);
