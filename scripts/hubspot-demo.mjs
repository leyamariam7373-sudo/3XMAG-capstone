// scripts/hubspot-demo.mjs — run against a SEPARATE demo HubSpot account only.
//
//   PowerShell:  $env:HUBSPOT_SERVICE_KEY = "<key>"; node scripts/hubspot-demo.mjs check
//   bash:        HUBSPOT_SERVICE_KEY=<key> node scripts/hubspot-demo.mjs check
//
// Commands
//   check     verify the key can search/create/delete contacts, companies and notes (tasks too if HUBSPOT_TASK_OWNER_ID is set)
//   pipeline  create "Sales Pipeline" with the 8 handover stages if missing; prints the destination stage ids
//   accept    run acceptance tests 1-8 against the live account with fictional example.com data, then delete what it created
//
// Optional env: HUBSPOT_TASK_OWNER_ID = a real owner id of a test user (to exercise task creation).
// The key is read from the environment only; it is never written to disk or printed.

import { syncInquiry, HubSpotError } from '../supabase/functions/hubspot-sync/core.ts';
import { createHubSpotApi } from '../supabase/functions/hubspot-sync/hubspot.ts';

const KEY = process.env.HUBSPOT_SERVICE_KEY;
if (!KEY) { console.error('Set HUBSPOT_SERVICE_KEY in your environment first.'); process.exit(1); }
const OWNER = process.env.HUBSPOT_TASK_OWNER_ID || '';
const RUN = Date.now().toString(36);
const created = { contacts: new Set(), companies: new Set(), notes: new Set(), tasks: new Set() };

async function raw(method, path, body) {
  const res = await fetch(`https://api.hubapi.com${path}`, {
    method,
    headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { message: text.slice(0, 120) }; }
  return { status: res.status, ok: res.ok, data };
}

// API wrapper that records every id it creates so cleanup removes exactly those records.
function trackedApi(fetchImpl = fetch) {
  const api = createHubSpotApi(KEY, { fetchImpl, sleep: async () => {} });
  const wrap = (fn, bucket) => async (...a) => { const r = await fn(...a); created[bucket].add(r.id); return r; };
  return {
    ...api,
    createContact: wrap(api.createContact, 'contacts'),
    createCompany: wrap(api.createCompany, 'companies'),
    createNote: wrap(api.createNote, 'notes'),
    createTask: wrap(api.createTask, 'tasks'),
  };
}

async function cleanup() {
  for (const [type, ids] of [['notes', created.notes], ['tasks', created.tasks], ['contacts', created.contacts], ['companies', created.companies]]) {
    for (const id of ids) await raw('DELETE', `/crm/v3/objects/${type}/${id}`);
  }
  console.log(`cleanup: removed ${created.contacts.size} contacts, ${created.companies.size} companies, ${created.notes.size} notes, ${created.tasks.size} tasks`);
}

// ── check ───────────────────────────────────────────────────────────────────
async function check() {
  const report = [];
  const step = async (name, fn) => {
    try { await fn(); report.push([name, 'OK']); } catch (e) { report.push([name, `FAIL ${e.message}`]); }
  };
  const need = (r) => { if (!r.ok) throw new Error(`${r.status} ${r.data?.category || ''}`); return r; };
  let cid, coid;
  await step('contacts: search', async () => need(await raw('POST', '/crm/v3/objects/contacts/search', { filterGroups: [], limit: 1 })));
  await step('companies: search', async () => need(await raw('POST', '/crm/v3/objects/companies/search', { filterGroups: [], limit: 1 })));
  await step('contacts: create', async () => {
    cid = need(await raw('POST', '/crm/v3/objects/contacts', { properties: { email: `check-${RUN}@example.com`, firstname: 'Check' } })).data.id;
    created.contacts.add(cid);
  });
  await step('companies: create', async () => {
    coid = need(await raw('POST', '/crm/v3/objects/companies', { properties: { name: `Check ${RUN}`, domain: `check-${RUN}.example.com` } })).data.id;
    created.companies.add(coid);
  });
  await step('contact-company association', async () => {
    if (!cid || !coid) throw new Error('prerequisite failed');
    need(await raw('PUT', `/crm/v4/objects/contacts/${cid}/associations/default/companies/${coid}`));
  });
  await step('note: create (associated to contact + company)', async () => {
    if (!cid || !coid) throw new Error('prerequisite failed');
    await trackedApi().createNote({ body: 'check', timestampIso: new Date().toISOString(), contactId: cid, companyId: coid });
  });
  if (OWNER) {
    await step('task: create', async () => {
      await trackedApi().createTask({ subject: 'check', body: 'check', dueIso: new Date(Date.now() + 864e5).toISOString(), ownerId: OWNER, contactId: cid });
    });
  } else report.push(['task: create', 'SKIPPED (set HUBSPOT_TASK_OWNER_ID to a test owner id)']);
  await cleanup();
  for (const [n, r] of report) console.log(`${r.startsWith('OK') ? 'PASS' : r.startsWith('SKIP') ? 'skip' : 'FAIL'}  ${n}: ${r}`);
  if (report.some(([, r]) => r.startsWith('FAIL'))) process.exitCode = 1;
}

// ── pipeline ────────────────────────────────────────────────────────────────
const STAGES = [
  ['Prospecting', 0.1], ['Discovery Meeting', 0.2], ['Proposal', 0.5], ['Contract Sent', 0.9],
  ['Closed Won', 1], ['Closed Lost', 0], ['Onboarding: Mobilization', 1], ['Project Delivery', 1],
];
async function pipeline() {
  const list = await raw('GET', '/crm/v3/pipelines/deals');
  if (!list.ok) throw new Error(`cannot list pipelines (${list.status}); the key needs deals/pipeline scopes`);
  let p = list.data.results.find((x) => x.label === 'Sales Pipeline');
  if (p) console.log('Sales Pipeline already exists; not modified.');
  else {
    const r = await raw('POST', '/crm/v3/pipelines/deals', {
      label: 'Sales Pipeline',
      displayOrder: 1,
      stages: STAGES.map(([label, prob], i) => ({
        label, displayOrder: i,
        metadata: { probability: String(prob), ...(i >= 4 && i <= 5 ? { isClosed: 'true' } : {}) },
      })),
    });
    if (!r.ok) throw new Error(`create failed: ${r.status} ${r.data?.message || ''}`);
    p = r.data;
    console.log('Created Sales Pipeline.');
  }
  console.log('Destination stage ids (use these; never production ids):');
  for (const s of [...p.stages].sort((a, b) => a.displayOrder - b.displayOrder)) {
    console.log(`  ${s.displayOrder + 1}. ${s.label}  prob=${s.metadata?.probability}  id=${s.id}`);
  }
  console.log('Note: Closed Won / Mobilization / Delivery are all 100%; verify won-reporting before trusting reports.');
}

// ── accept (tests 1-8, live) ────────────────────────────────────────────────
class Db {
  rows = new Map();
  now = () => Date.now();
  add(over) {
    const k = this.rows.size + 1;
    const r = {
      id: `ACC-${RUN}-${k}`, submission_id: `acc-${RUN}-${k}`, full_name: 'Demo Person', comments: 'Fictional acceptance test.',
      sync_status: 'pending', sync_attempts: 0, next_retry_at: null, followup_status: 'queued', company_status: null, ...over,
    };
    this.rows.set(r.id, r);
    return r.id;
  }
  async patch(id, f) { Object.assign(this.rows.get(id), f); }
  claim(id) {
    const r = this.rows.get(id);
    const due = !r.next_retry_at || new Date(r.next_retry_at).getTime() <= this.now();
    if (!(['pending', 'failed'].includes(r.sync_status) && due)) return null;
    r.sync_status = 'processing';
    r.sync_attempts++;
    return { ...r };
  }
}
const cfg = (o = {}) => ({ lifecycleStage: 'lead', createCompanies: false, tasksEnabled: false, maxAttempts: 5, ...o });
const countContacts = async (email) => (await raw('POST', '/crm/v3/objects/contacts/search', {
  filterGroups: [{ filters: [{ propertyName: 'email', operator: 'EQ', value: email }] }], limit: 5,
})).data.total;
const getContact = async (id) => (await raw('GET', `/crm/v3/objects/contacts/${id}?properties=firstname,jobtitle,lifecyclestage,phone`)).data.properties;
const noteCount = async (id) => ((await raw('GET', `/crm/v4/objects/contacts/${id}/associations/notes`)).data?.results || []).length;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// HubSpot search/association reads lag a few seconds behind writes, so poll.
async function waitFor(fn, want, tries = 12) {
  for (let i = 0; i < tries; i++) { if ((await fn()) === want) return want; await sleep(2000); }
  return fn();
}

async function accept() {
  const results = [];
  const t = (name, ok, info = '') => { results.push([name, ok]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? ' - ' + info : ''}`); };
  const api = trackedApi();
  const db = new Db();
  const run = async (id, c = cfg(), a = api) => {
    const row = db.claim(id);
    return row ? syncInquiry(row, a, db, c, db.now) : null;
  };
  const em = (n) => `${n}-${RUN}@example.com`;

  // 1 new contact
  let id = db.add({ email: em('t1'), full_name: 'Test One', job_title: 'Geologist' });
  let out = await run(id);
  const c1 = db.rows.get(id).hubspot_contact_id;
  t('1 new contact: synced, contact + one note', out?.status === 'synced' && (await waitFor(() => noteCount(c1), 1)) === 1, `contact ${c1}`);

  // 2 existing contact keeps non-blank values and lifecycle
  const seed = await api.createContact({ email: em('t2'), firstname: 'Seeded', jobtitle: 'Director', lifecyclestage: 'customer' });
  await waitFor(() => countContacts(em('t2')), 1);
  id = db.add({ email: em('t2'), full_name: 'Different Name', job_title: 'Intern', phone: '555-0100' });
  out = await run(id);
  const p2 = await getContact(seed.id);
  t('2 existing contact: reused, values + lifecycle preserved, blank phone filled',
    out?.status === 'synced' && db.rows.get(id).hubspot_contact_id === seed.id &&
    p2.firstname === 'Seeded' && p2.jobtitle === 'Director' && p2.lifecyclestage === 'customer' && p2.phone === '555-0100',
    JSON.stringify(p2));

  // 3 two inquiries, same email
  const a = db.add({ email: em('t3'), comments: 'first' });
  const b = db.add({ email: em('t3'), comments: 'second' });
  await run(a);
  await sleep(5000);
  await run(b);
  const c3 = db.rows.get(a).hubspot_contact_id;
  t('3 multiple inquiries: one contact, two notes',
    db.rows.get(b).hubspot_contact_id === c3 && (await waitFor(() => countContacts(em('t3')), 1)) === 1 && (await waitFor(() => noteCount(c3), 2)) === 2);

  // 4 duplicate submission
  const before = await noteCount(c1);
  t('4 duplicate submission: reprocess refused, no new note', db.claim(id) === null && (await noteCount(c1)) === before);

  // 5 company association
  const dom = `acme-${RUN}.example.com`;
  const co = await api.createCompany({ name: 'Acme Demo', domain: dom });
  const companyCount = async () => (await raw('POST', '/crm/v3/objects/companies/search', {
    filterGroups: [{ filters: [{ propertyName: 'domain', operator: 'EQ', value: dom }] }], limit: 5,
  })).data.total;
  // The search index can lag well behind writes; wait until the seeded company is searchable.
  const indexed = (await waitFor(companyCount, 1, 30)) === 1;
  id = db.add({ email: em('t5'), organization: 'Acme Demo Inc', company_domain: `https://www.${dom}/x` });
  out = await run(id, cfg({ createCompanies: true }));
  const assoc = (await raw('GET', `/crm/v4/objects/contacts/${db.rows.get(id).hubspot_contact_id}/associations/companies`)).data?.results || [];
  const dupCos = await companyCount();
  t('5 company association: matched by domain, associated, no duplicate',
    out?.companyStatus === 'matched' && assoc.some((x) => String(x.toObjectId) === co.id) && dupCos === 1,
    `indexed=${indexed} status=${out?.companyStatus} seeded=${co.id} associated=[${assoc.map((x) => x.toObjectId).join(',')}] companiesWithDomain=${dupCos}`);

  // 6 missing domain
  id = db.add({ email: em('t6'), organization: 'No Domain Co', company_domain: '' });
  out = await run(id, cfg({ createCompanies: true }));
  t('6 missing domain: no company created or associated',
    out?.status === 'synced' && out.companyStatus === 'no_domain' && !db.rows.get(id).hubspot_company_id);

  // 7 consent false
  id = db.add({ email: em('t7'), marketing_consent: false });
  out = await run(id);
  t('7 consent false: stored, no enrollment', out?.status === 'synced' && out.marketing === 'not_requested' && db.rows.get(id).marketing_consent === false);

  // 8 outage then recovery
  const down = trackedApi(async () => { throw new Error('simulated outage'); });
  id = db.add({ email: em('t8'), comments: 'outage test' });
  out = await run(id, cfg(), down);
  const kept = db.rows.get(id);
  const failedOk = out?.status === 'failed' && kept.comments === 'outage test' && Boolean(kept.next_retry_at);
  db.now = () => Date.now() + 3600e3;
  out = await run(id);
  const c8 = db.rows.get(id).hubspot_contact_id;
  t('8 API failure: failed + kept, retry succeeds with one contact/note',
    failedOk && out?.status === 'synced' && (await waitFor(() => noteCount(c8), 1)) === 1);

  if (OWNER) {
    db.now = () => Date.now();
    id = db.add({ email: em('t1b'), full_name: 'Task Test' });
    out = await run(id, cfg({ tasksEnabled: true, taskOwnerId: OWNER, taskDueDays: 2 }));
    t('1b task created when owner + due policy configured', out?.followup === 'created');
  } else console.log('skip  1b task creation (set HUBSPOT_TASK_OWNER_ID)');

  await cleanup();
  console.log(`\n${results.filter(([, ok]) => ok).length}/${results.length} passed`);
  if (results.some(([, ok]) => !ok)) process.exitCode = 1;
}

const cmd = process.argv[2];
try {
  if (cmd === 'check') await check();
  else if (cmd === 'pipeline') await pipeline();
  else if (cmd === 'accept') await accept();
  else console.log('usage: node scripts/hubspot-demo.mjs <check|pipeline|accept>');
} catch (e) {
  console.error('Error:', e instanceof HubSpotError ? `HubSpot ${e.status} ${e.message}` : e.message);
  await cleanup().catch(() => {});
  process.exitCode = 1;
}
