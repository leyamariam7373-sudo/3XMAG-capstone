// scripts/verify-setup.mjs — check that a Supabase project is configured correctly for 3XMAG.
//
//   node scripts/verify-setup.mjs
//
// Reads VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY from .env (or SUPABASE_URL / SUPABASE_ANON_KEY).
// Optional, for deeper checks and automatic clean-up of its own test rows (never stored in files):
//   SUPABASE_SERVICE_ROLE_KEY   enables the inquiry-privacy test and bucket check
//   HUBSPOT_SERVICE_KEY         enables the HubSpot credential check
//
// Prints PASS / FAIL / WARN / INFO per check. It tries to write ONE temporary row named "verify-setup"
// (to prove the public key is blocked) and removes it again if the write unexpectedly succeeds.
// It prints which project it is checking before touching anything. Exit code 1 if anything FAILs.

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
const HS = process.env.HUBSPOT_SERVICE_KEY || '';

let failed = false;
const out = (tag, name, info = '') => { console.log(`${tag.padEnd(5)} ${name}${info ? ' - ' + info : ''}`); if (tag === 'FAIL') failed = true; };
const pass = (n, i) => out('PASS', n, i);
const fail = (n, i) => out('FAIL', n, i);
const warn = (n, i) => out('WARN', n, i);
const info = (n, i) => out('INFO', n, i);

console.log(`Checking project: ${URL_ ? new URL(URL_).host : '(none)'}
`);
if (!URL_ || !ANON) { console.error('Missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY (check .env).'); process.exit(1); }

// New-style keys (sb_publishable_ / sb_secret_) are not JWTs: send them in apikey only.
const hdr = (key) => ({ apikey: key, 'Content-Type': 'application/json', ...(key.startsWith('sb_') ? {} : { Authorization: `Bearer ${key}` }) });
const anon = (path, init = {}) => fetch(`${URL_}${path}`, { ...init, headers: { ...hdr(ANON), ...(init.headers || {}) } });
const svc = (path, init = {}) => fetch(`${URL_}${path}`, { ...init, headers: { ...hdr(SERVICE), ...(init.headers || {}) } });
const json = async (r) => { try { return await r.json(); } catch { return null; } };

async function main() {
  // 1. Reachability + anon read of public website data
  let r;
  try { r = await anon('/rest/v1/categories?select=id'); } catch { fail('Supabase reachable', 'could not connect; check VITE_SUPABASE_URL'); return; }
  if (r.status === 401) { fail('Supabase reachable', 'anon key rejected (HTTP 401); check VITE_SUPABASE_ANON_KEY'); return; }
  const cats = await json(r);
  if (r.ok && Array.isArray(cats)) pass('tables exist; public can read categories', `${cats.length} categories`);
  else fail('tables exist; public can read categories', `HTTP ${r.status}; has the baseline migration been run?`);

  for (const t of ['projects', 'site_content']) {
    const rr = await anon(`/rest/v1/${t}?select=*&limit=1`);
    rr.ok ? pass(`public can read ${t}`) : fail(`public can read ${t}`, `HTTP ${rr.status}`);
  }

  // 2. Public key must NOT be able to write website tables
  const probe = `verify-setup-${crypto.randomBytes(4).toString('hex')}`;
  const w = await anon('/rest/v1/projects', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ id: probe, title: 'verify-setup', method: 'x' }) });
  if (w.ok) {
    fail('public key cannot WRITE projects', 'the write SUCCEEDED, so row-level security is too open. Run the baseline policies.');
    // The write worked, so a delete with the same public key works too: remove our own test row.
    const del = SERVICE ? await svc(`/rest/v1/projects?id=eq.${probe}`, { method: 'DELETE' }) : await anon(`/rest/v1/projects?id=eq.${probe}`, { method: 'DELETE' });
    del.ok ? info('clean-up', 'removed the test project row') : warn('clean-up', `delete project id ${probe} manually`);
  } else pass('public key cannot write projects', `blocked (HTTP ${w.status})`);

  const rev = await anon('/rest/v1/content_revisions?select=id&limit=1');
  const revRows = await json(rev);
  (!rev.ok || (Array.isArray(revRows) && revRows.length === 0)) ? pass('content_revisions not readable by public') : fail('content_revisions not readable by public', 'rows were returned');

  // 3. Inquiries: public may insert but never read (personal data)
  if (SERVICE) {
    const id = `VERIFY-${probe}`;
    const ins = await anon('/rest/v1/inquiries', {
      method: 'POST', headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ id, submission_id: crypto.randomUUID(), full_name: 'verify-setup', email: 'verify-setup@example.com', sync_status: 'skipped' }),
    });
    if (!ins.ok) fail('public can submit an inquiry', `HTTP ${ins.status}: ${(await ins.text()).slice(0, 120)}`);
    else {
      pass('public can submit an inquiry');
      const read = await json(await anon(`/rest/v1/inquiries?id=eq.${id}&select=email`));
      Array.isArray(read) && read.length === 0 ? pass('public CANNOT read inquiries (privacy)') : fail('public CANNOT read inquiries (privacy)', 'the public key can read inquiry rows!');
      await svc(`/rest/v1/inquiries?id=eq.${id}`, { method: 'DELETE' });
    }
  } else {
    warn('inquiry privacy test skipped', 'set SUPABASE_SERVICE_ROLE_KEY to run it (it inserts then deletes one test row)');
  }

  // 4. Server-only functions must not be callable by the public key
  const claim = await anon('/rest/v1/rpc/claim_inquiry_for_sync', { method: 'POST', body: JSON.stringify({ p_id: 'x', p_force: false }) });
  [401, 403, 404].includes(claim.status) ? pass('claim functions are server-only', `HTTP ${claim.status}`) : fail('claim functions are server-only', `HTTP ${claim.status}; public key can call them`);

  const health = await anon('/rest/v1/rpc/inquiry_sync_health', { method: 'POST', body: '{}' });
  const hj = await json(health);
  health.ok && hj && typeof hj.total === 'number' ? pass('dashboard health function works', `${hj.total} inquiries, ${hj.requires_attention} need attention`) : fail('dashboard health function works', `HTTP ${health.status}`);

  // 5. Edge function deployed
  const fn = await anon('/functions/v1/hubspot-sync', { method: 'POST', body: '{}' });
  if (fn.status === 400) pass('hubspot-sync function is deployed');
  else if (fn.status === 404) fail('hubspot-sync function is deployed', 'not found; run: npx supabase functions deploy hubspot-sync --use-api');
  else warn('hubspot-sync function is deployed', `unexpected HTTP ${fn.status}`);
  const forb = await anon('/functions/v1/hubspot-sync', { method: 'POST', body: JSON.stringify({ retryDue: true }) });
  forb.status === 403 ? pass('retry endpoint rejects callers without the cron secret') : warn('retry endpoint protection', `HTTP ${forb.status} (expected 403)`);

  // 6. Sign-ups must be disabled (otherwise anyone becomes an admin)
  const email = `${probe}@example.com`;
  const su = await anon('/auth/v1/signup', { method: 'POST', body: JSON.stringify({ email, password: crypto.randomBytes(12).toString('hex') + 'Aa1!' }) });
  if (su.ok) {
    fail('public sign-ups are disabled', 'sign-up SUCCEEDED, so anyone can register as an admin. Turn off "Allow new users to sign up".');
    const created = await json(su);
    const uid = created?.user?.id || created?.id;
    if (SERVICE && uid) { await svc(`/auth/v1/admin/users/${uid}`, { method: 'DELETE' }); info('clean-up', 'removed the test user'); }
    else warn('clean-up', `delete the test user ${email} in Authentication -> Users`);
  } else pass('public sign-ups are disabled', `rejected (HTTP ${su.status})`);

  // 7. Buckets (service key only)
  if (SERVICE) {
    const b = await json(await svc('/storage/v1/bucket'));
    const names = Array.isArray(b) ? b.map((x) => x.name) : [];
    for (const n of ['inquiry-attachments', 'site-images']) names.includes(n) ? pass(`storage bucket ${n}`) : fail(`storage bucket ${n}`, 'missing');
  }

  // 8. HubSpot credential (optional)
  if (HS) {
    const h = await fetch('https://api.hubapi.com/crm/v3/objects/contacts?limit=1', { headers: { Authorization: `Bearer ${HS}` } });
    h.ok ? pass('HubSpot key accepted (contacts read)') : fail('HubSpot key accepted', `HTTP ${h.status}`);
  } else info('HubSpot key check skipped', 'set HUBSPOT_SERVICE_KEY to test it; also run: node scripts/hubspot-demo.mjs check');

  // 9. Things that cannot be checked from outside
  info('retry schedule', "run in the SQL Editor: select jobname, schedule, active from cron.job;  (expect hubspot-sync-retry)");
  info('function secrets', 'run: npx supabase secrets list  (expect HUBSPOT_SERVICE_KEY and CRON_SECRET)');
  info('admin user', 'sign in at /admin to confirm at least one admin exists');
}

await main();
console.log(failed ? '\nSome checks FAILED.' : '\nNo failures.');
process.exit(failed ? 1 : 0);
