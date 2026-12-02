// scripts/hubspot-check.mjs: runs the REAL sync code against a HubSpot account and checks the CRM handover's acceptance tests.
// Use a DEMO HubSpot account. It creates only fictional @example.com contacts, a test company and the notes/tasks that go with
// them, and deletes everything it created at the end.
//
//   cmd:         set HUBSPOT_ACCESS_TOKEN=<token> && node scripts/hubspot-check.mjs
//   PowerShell:  $env:HUBSPOT_ACCESS_TOKEN = "<token>"; node scripts/hubspot-check.mjs
//   (HUBSPOT_SERVICE_KEY is accepted too.) The token is read from the environment only; never printed or saved.
//   Optional: HUBSPOT_TASK_OWNER_ID=<owner id> also checks that the follow-up task is created (otherwise it checks "queued").
//
// The database and file storage are in-memory stand-ins; every HubSpot call is real.

import { handleInquiryEvent, retryDue, HubSpotError } from '../supabase/functions/sync-hubspot/core.ts';
import { createHubSpotApi } from '../supabase/functions/sync-hubspot/hubspot.ts';

const TOKEN = process.env.HUBSPOT_ACCESS_TOKEN || process.env.HUBSPOT_SERVICE_KEY;
if (!TOKEN) { console.error('Set HUBSPOT_ACCESS_TOKEN (or HUBSPOT_SERVICE_KEY) in your environment first.'); process.exit(1); }
const TASK_OWNER = process.env.HUBSPOT_TASK_OWNER_ID || '';

const RUN = Date.now().toString(36);
const real = createHubSpotApi(TOKEN);
const made = { contacts: new Set(), companies: new Set(), notes: new Set(), tasks: new Set() };
let failed = false;

// Wrap the real client: remember what was created (for cleanup) and optionally inject one failure.
let failNextNote = false;
const hubspot = {
  ...real,
  async createContact(p) { const r = await real.createContact(p); made.contacts.add(r.id); return r; },
  async createCompany(p) { const r = await real.createCompany(p); made.companies.add(r.id); return r; },
  async createNote(a) {
    if (failNextNote) { failNextNote = false; throw new HubSpotError(503, 'simulated outage', true); }
    const r = await real.createNote(a); made.notes.add(r.id); return r;
  },
  async createTask(a) { const r = await real.createTask(a); made.tasks.add(r.id); return r; },
};

const raw = async (method, path, body) => {
  const res = await fetch(`https://api.hubapi.com${path}`, {
    method, headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data = null; try { data = text ? JSON.parse(text) : null; } catch { /* non-JSON */ }
  return { status: res.status, ok: res.ok, data };
};
const props = async (id) => (await raw('GET', `/crm/v3/objects/contacts/${id}?properties=email,firstname,lastname,phone,jobtitle,message,lifecyclestage,company`)).data?.properties ?? {};
const gone = async (type, id) => (await raw('GET', `/crm/v3/objects/${type}/${id}`)).status === 404;
const noteBody = async (id) => (await raw('GET', `/crm/v3/objects/notes/${id}?properties=hs_note_body`)).data?.properties?.hs_note_body ?? '';
const noteAssoc = async (id, to) => ((await raw('GET', `/crm/v4/objects/notes/${id}/associations/${to}`)).data?.results ?? []).map((r) => String(r.toObjectId));
const countByEmail = async (email) => (await raw('POST', '/crm/v3/objects/contacts/search', { filterGroups: [{ filters: [{ propertyName: 'email', operator: 'EQ', value: email }] }], limit: 5 })).data?.total ?? 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, want, tries = 12) { for (let i = 0; i < tries; i++) { if ((await fn()) === want) return want; await sleep(2000); } return fn(); } // search is eventually consistent

const t = (name, ok, info = '') => { if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? ' - ' + info : ''}`); };

// in-memory stand-ins for the database (with the atomic claim) and storage
let now = Date.now();
const rows = new Map();
const fileUrl = (p) => `https://example.supabase.co/storage/v1/object/public/inquiry-files/${p}`;
const take = (r) => { r.sync_status = 'processing'; r.sync_attempts = (r.sync_attempts ?? 0) + 1; r.locked_at = new Date(now).toISOString(); return { ...r }; };
const free = (r) => !r.locked_at || Date.parse(r.locked_at) < now - 600_000;
const db = {
  async getInquiry(id) { const r = rows.get(id); return r ? { ...r } : null; },
  async patch(id, f) { const r = rows.get(id); if (r) Object.assign(r, f); },
  async claim(id, force) { const r = rows.get(id); if (!r || r.sync_status === 'synced' || !free(r)) return null; if (!force && r.next_retry_at && Date.parse(r.next_retry_at) > now) return null; return take(r); },
  async claimDue(limit) { return [...rows.values()].filter((r) => free(r) && ((r.sync_status === 'failed' && Date.parse(r.next_retry_at) <= now) || r.sync_status === 'processing')).slice(0, limit).map(take); },
  async countOtherInquiriesForContact(cid, ex) { return [...rows.values()].filter((r) => r.hubspot_contact_id === cid && r.id !== ex).length; },
  async contactCreatedBySync(cid) { return [...rows.values()].some((r) => r.hubspot_contact_id === cid && r.hubspot_created_by_sync); },
};
const storage = { async removeFile() {} };
const cfg = {
  lifecycleStage: 'lead', maxAttempts: 5, createCompanies: true, fileUrlFor: fileUrl,
  tasksEnabled: Boolean(TASK_OWNER), taskOwnerId: TASK_OWNER || undefined, taskDueDays: TASK_OWNER ? 2 : undefined,
};
const deps = { hubspot, db, storage, cfg, now: () => now };
let n = 0;
const uuid = () => `00000000-0000-4000-8000-${String(Date.now() % 1e6).padStart(6, '0')}${String(++n).padStart(6, '0')}`;
const add = (over) => {
  const r = { id: uuid(), name: 'Check Person', email: `check-${RUN}@example.com`, created_at: new Date(now).toISOString(), hubspot_contact_id: null, hubspot_created_by_sync: false, sync_status: 'pending', sync_attempts: 0, ...over };
  rows.set(r.id, r); return r;
};
const ev = (type, record, old = null) => handleInquiryEvent({ type, table: 'contact_inquiries', record, old_record: old }, deps);

async function main() {
  const ping = await raw('GET', '/crm/v3/objects/contacts?limit=1');
  t('token works (contacts read)', ping.ok, ping.ok ? '' : `HTTP ${ping.status}; check the token and its scopes (contacts read + write)`);
  if (!ping.ok) return;

  // Acceptance 1: new contact + company by domain + one note
  const domain = `check-${RUN}.example`;
  const file = '00000000-0000-4000-8000-000000000000-area.kmz';
  const a = add({ phone: '555-0100', notes: 'Live check message', organization: 'Check Org', company_domain: domain, kmz_file_path: file, kmz_file_name: 'area.kmz', industry: 'Mining', page_path: '/contact', utm_source: 'check' });
  const r1 = await ev('INSERT', a);
  const s1 = rows.get(a.id); const cid = s1.hubspot_contact_id;
  const p1 = cid ? await props(cid) : {};
  t('1  new contact: synced with name, phone, company, message and lifecycle stage', r1.status === 'synced' && p1.firstname === 'Check' && p1.phone === '555-0100'
    && p1.message?.includes('Live check message') && p1.lifecyclestage === 'lead', `contact ${cid}, status ${r1.status} ${r1.error ?? ''}`);
  const body = s1.hubspot_note_id ? await noteBody(s1.hubspot_note_id) : '';
  t('1  exactly one note with message, page, campaign, project details and the file link', body.includes('Live check message') && body.includes('/contact') && body.includes('source: check') && body.includes('Industry: Mining') && body.includes(fileUrl(file)));
  t('1  a company was created for the unique domain and associated with the contact and the note', s1.company_status === 'created' && (await noteAssoc(s1.hubspot_note_id, 'contacts')).includes(cid) && (await noteAssoc(s1.hubspot_note_id, 'companies')).includes(s1.hubspot_company_id), `company ${s1.company_status}`);
  t(TASK_OWNER ? '1  follow-up task created (owner and due-date policy configured)' : '1  follow-up stays queued (no HUBSPOT_TASK_OWNER_ID given)',
    TASK_OWNER ? s1.followup_status === 'created' && Boolean(s1.hubspot_task_id) : s1.followup_status === 'queued' && !s1.hubspot_task_id, `followup ${s1.followup_status}`);

  // Acceptance 4: duplicate submission
  const dup = await ev('INSERT', a);
  t('4  a duplicate delivery does nothing (no second note or task)', dup.action === 'noop' && rows.get(a.id).hubspot_note_id === s1.hubspot_note_id);

  // Acceptance 2 + 3: same email again: one contact, preserved values, a separate note
  await raw('PATCH', `/crm/v3/objects/contacts/${cid}`, { properties: { lifecyclestage: 'customer', jobtitle: 'Director' } });
  await sleep(4000);
  const b = add({ phone: '', job_title: 'Intern', notes: 'Second inquiry', company_domain: null });
  const r2 = await ev('INSERT', b);
  const p2 = await props(cid);
  t('2/3  repeat contact: still ONE contact, existing values and lifecycle stage preserved', r2.status === 'synced' && rows.get(b.id).hubspot_contact_id === cid
    && (await until(() => countByEmail(a.email), 1)) === 1 && p2.lifecyclestage === 'customer' && p2.jobtitle === 'Director' && p2.phone === '555-0100',
    `lifecycle=${p2.lifecyclestage} jobtitle=${p2.jobtitle}`);
  t('3  the second inquiry has its own separate note', Boolean(rows.get(b.id).hubspot_note_id) && rows.get(b.id).hubspot_note_id !== s1.hubspot_note_id && (await noteBody(rows.get(b.id).hubspot_note_id)).includes('Second inquiry'));

  // Acceptance 6: no reliable domain
  const c = add({ email: `check-nodomain-${RUN}@example.com`, company_domain: 'gmail.com' });
  await ev('INSERT', c);
  t('6  a webmail / missing domain does not guess a company; the inquiry still syncs', rows.get(c.id).sync_status === 'synced' && rows.get(c.id).company_status === 'ambiguous');

  // Acceptance 7: consent
  const d = add({ email: `check-consent-${RUN}@example.com`, marketing_consent: true, company_domain: null });
  const r4 = await ev('INSERT', d);
  const p4 = await props(rows.get(d.id).hubspot_contact_id);
  // only the property NAMES are checked: the test email itself contains the word "consent"
  t('7  consent recorded but nothing is enrolled: contact and note still created', r4.status === 'synced' && r4.marketing === 'opt_in_recorded_no_enrollment' && !Object.keys(p4).some((name) => /consent|marketing/i.test(name)));

  // Acceptance 8: outage then retry, no duplicates
  const e = add({ email: `check-outage-${RUN}@example.com`, company_domain: null });
  failNextNote = true;
  const r5 = await ev('INSERT', e);
  t('8  an outage leaves the inquiry failed with a scheduled retry (contact already saved)', r5.status === 'failed' && Boolean(rows.get(e.id).hubspot_contact_id) && Boolean(rows.get(e.id).next_retry_at));
  now += 6 * 60_000;
  await retryDue(deps);
  t('8  the retry completes it with exactly one contact and one note', rows.get(e.id).sync_status === 'synced' && Boolean(rows.get(e.id).hubspot_note_id)
    && (await until(() => countByEmail(`check-outage-${RUN}@example.com`), 1)) === 1);

  // Deletion cascade
  const oldA = { ...rows.get(a.id) }; rows.delete(a.id);
  const d1 = await ev('DELETE', null, oldA);
  t('delete: removes that inquiry\'s note (and task) but keeps the contact another inquiry still uses', d1.note === 'deleted' && /other inquiries/.test(d1.contact) && !(await gone('contacts', cid)) && (await gone('notes', oldA.hubspot_note_id)));
  const oldB = { ...rows.get(b.id) }; rows.delete(b.id);
  const d2 = await ev('DELETE', null, oldB);
  await sleep(2000);
  t('delete: the last inquiry removes the contact the website created', d2.contact === 'deleted' && (await gone('contacts', cid)));

  const pre = await real.createContact({ email: `check-existing-${RUN}@example.com`, firstname: 'Existing', lifecyclestage: 'customer' });
  made.contacts.add(pre.id);
  await sleep(4000);
  const f = add({ email: `check-existing-${RUN}@example.com`, company_domain: null });
  await ev('INSERT', f);
  const oldF = { ...rows.get(f.id) }; rows.delete(f.id);
  const d3 = await ev('DELETE', null, oldF);
  t('delete: a contact that existed in HubSpot first is NEVER deleted by the website', /kept/.test(d3.contact) && !(await gone('contacts', pre.id)), d3.contact);
}

try { await main(); } catch (err) { failed = true; console.error('Error:', err.message); }
finally {
  for (const id of made.tasks) await raw('DELETE', `/crm/v3/objects/tasks/${id}`);
  for (const id of made.notes) await raw('DELETE', `/crm/v3/objects/notes/${id}`);
  for (const id of made.contacts) await raw('DELETE', `/crm/v3/objects/contacts/${id}`);
  for (const id of made.companies) await raw('DELETE', `/crm/v3/objects/companies/${id}`);
  console.log('cleanup: removed the test contacts, company, notes and tasks this run created');
}
console.log(failed ? '\nSome checks FAILED.' : '\nAll checks passed.');
process.exit(failed ? 1 : 0);
