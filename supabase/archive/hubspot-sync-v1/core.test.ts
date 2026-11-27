// core.test.ts — acceptance tests 1-8 against an in-memory fake HubSpot + fake database.
//
// Run:  node --test supabase/functions/hubspot-sync/core.test.ts     (Node 22.18+ / 24)
//   or: deno test supabase/functions/hubspot-sync/
//
// These exercise the real production logic (core.ts, hubspot.ts) but NOT the real
// HubSpot service or Postgres. They do not replace a run against the demo HubSpot account.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  syncInquiry, syncFollowup, normalizeDomain, sanitize, retryDelayMs,
  HubSpotError, type HubSpotApi, type InquiryRow, type Store, type SyncConfig,
} from './core.ts';
import { createHubSpotApi } from './hubspot.ts';

// ── fakes ───────────────────────────────────────────────────────────────────

class FakeHubSpot implements HubSpotApi {
  contacts = new Map<string, { id: string; properties: Record<string, string> }>();
  companies = new Map<string, { id: string; properties: Record<string, string> }>();
  associations: Array<[string, string]> = [];
  notes: Array<{ id: string; body: string; contactId: string; companyId?: string }> = [];
  tasks: Array<{ id: string; contactId: string; ownerId: string; dueIso: string }> = [];
  down = false;
  calls = 0;
  private seq = 1000;
  private guard() { this.calls++; if (this.down) throw new HubSpotError(503, 'Service Unavailable', true); }

  async findContactByEmail(email: string) {
    this.guard();
    return [...this.contacts.values()].find((c) => c.properties.email === email) ?? null;
  }
  async createContact(props: Record<string, string>) {
    this.guard();
    const dup = [...this.contacts.values()].find((c) => c.properties.email === props.email);
    if (dup) throw new HubSpotError(409, `Contact already exists. Existing ID: ${dup.id}`, false, dup.id);
    const id = String(++this.seq);
    this.contacts.set(id, { id, properties: { ...props } });
    return { id };
  }
  async updateContact(id: string, props: Record<string, string>) {
    this.guard();
    Object.assign(this.contacts.get(id)!.properties, props);
  }
  async findCompaniesByDomain(domain: string) {
    this.guard();
    return [...this.companies.values()].filter((c) => c.properties.domain === domain).slice(0, 2).map((c) => ({ id: c.id }));
  }
  async createCompany(props: Record<string, string>) {
    this.guard();
    const id = String(++this.seq);
    this.companies.set(id, { id, properties: { ...props } });
    return { id };
  }
  async associateContactWithCompany(c: string, co: string) {
    this.guard();
    if (!this.associations.some(([a, b]) => a === c && b === co)) this.associations.push([c, co]);
  }
  async createNote(a: { body: string; timestampIso: string; contactId: string; companyId?: string }) {
    this.guard();
    const id = String(++this.seq);
    this.notes.push({ id, body: a.body, contactId: a.contactId, companyId: a.companyId });
    return { id };
  }
  async createTask(a: { subject: string; body: string; dueIso: string; ownerId: string; contactId: string }) {
    this.guard();
    const id = String(++this.seq);
    this.tasks.push({ id, contactId: a.contactId, ownerId: a.ownerId, dueIso: a.dueIso });
    return { id };
  }
  seedContact(props: Record<string, string>) {
    const id = String(++this.seq);
    this.contacts.set(id, { id, properties: props });
    return id;
  }
  seedCompany(name: string, domain: string) {
    const id = String(++this.seq);
    this.companies.set(id, { id, properties: { name, domain } });
    return id;
  }
}

/** In-memory `inquiries` table that mimics the unique index + claim_inquiry_for_sync SQL. */
class FakeDb implements Store {
  rows = new Map<string, InquiryRow & Record<string, any>>();
  now = () => Date.now();

  insert(row: Partial<InquiryRow> & { id: string; submission_id: string }) {
    if ([...this.rows.values()].some((r) => r.submission_id === row.submission_id)) {
      return { duplicate: true }; // uq_inquiries_submission_id
    }
    this.rows.set(row.id, {
      email: 'new.person@example.com', full_name: 'Test Person', comments: 'Hello',
      sync_status: 'pending', sync_attempts: 0, next_retry_at: null, followup_status: 'queued',
      company_status: null, ...row,
    } as any);
    return { duplicate: false };
  }
  async patch(id: string, fields: Record<string, unknown>) { Object.assign(this.rows.get(id)!, fields); }
  /** Same rules as claim_inquiry_for_sync(). */
  claim(id: string, force = false) {
    const r = this.rows.get(id);
    if (!r) return null;
    const due = !r.next_retry_at || new Date(r.next_retry_at).getTime() <= this.now();
    const ok = (['pending', 'failed'].includes(r.sync_status) && due) ||
      (r.sync_status === 'processing' && r.locked_at && this.now() - new Date(r.locked_at).getTime() > 600_000) ||
      (force && r.sync_status === 'requires_attention');
    if (!ok) return null;
    r.sync_status = 'processing'; r.locked_at = new Date(this.now()).toISOString(); r.sync_attempts += 1;
    return { ...r };
  }
}

const cfg = (over: Partial<SyncConfig> = {}): SyncConfig => ({
  lifecycleStage: 'lead', createCompanies: false, tasksEnabled: false, maxAttempts: 5, ...over,
});

async function run(db: FakeDb, hs: FakeHubSpot, id: string, c: SyncConfig = cfg(), force = false) {
  const claimed = db.claim(id, force);
  if (!claimed) return null;
  return syncInquiry(claimed, hs, db, c, db.now);
}

let n = 0;
const mk = (db: FakeDb, over: Record<string, unknown> = {}) => {
  const k = ++n;
  const row = { id: `INQ-T${k}`, submission_id: `00000000-0000-4000-8000-${String(k).padStart(12, '0')}`, ...over } as any;
  db.insert(row);
  return row.id as string;
};

// ── Test 1: new contact ─────────────────────────────────────────────────────
test('1. new contact: one inquiry, one contact, one note; task queued when not configured', async () => {
  const db = new FakeDb(), hs = new FakeHubSpot();
  const id = mk(db, { email: 'Brand.New@Example.com', full_name: 'Dr. Sarah Chen', job_title: 'Geologist' });
  const out = await run(db, hs, id);
  assert.equal(out!.status, 'synced');
  assert.equal(hs.contacts.size, 1);
  const c = [...hs.contacts.values()][0].properties;
  assert.equal(c.email, 'brand.new@example.com');
  assert.equal(c.firstname, 'Dr.'); assert.equal(c.lastname, 'Sarah Chen');
  assert.equal(c.jobtitle, 'Geologist');
  assert.equal(c.lifecyclestage, 'lead');
  assert.equal(hs.notes.length, 1);
  assert.equal(db.rows.get(id)!.followup_status, 'queued');
  assert.equal(hs.tasks.length, 0);
});

test('1b. new contact with task policy configured: exactly one task created', async () => {
  const db = new FakeDb(), hs = new FakeHubSpot();
  const id = mk(db);
  const out = await run(db, hs, id, cfg({ tasksEnabled: true, taskOwnerId: '555', taskDueDays: 2 }));
  assert.equal(out!.followup, 'created');
  assert.equal(hs.tasks.length, 1);
  assert.equal(hs.tasks[0].ownerId, '555');
  assert.equal(db.rows.get(id)!.followup_status, 'created');
});

test('1c. task policy incomplete (no owner or no due days) keeps follow-up queued', async () => {
  const db = new FakeDb(), hs = new FakeHubSpot();
  const a = mk(db), b = mk(db, { email: 'b@example.com' });
  await run(db, hs, a, cfg({ tasksEnabled: true, taskOwnerId: '555' }));            // no due policy
  await run(db, hs, b, cfg({ tasksEnabled: true, taskDueDays: 2 }));                // no owner
  assert.equal(hs.tasks.length, 0);
  assert.equal(db.rows.get(a)!.followup_status, 'queued');
});

test('1d. task permission denied (403) does not fail the inquiry; follow-up stays queued', async () => {
  const db = new FakeDb(), hs = new FakeHubSpot();
  hs.createTask = async () => { throw new HubSpotError(403, 'missing scope', false); };
  const id = mk(db);
  const out = await run(db, hs, id, cfg({ tasksEnabled: true, taskOwnerId: '555', taskDueDays: 1 }));
  assert.equal(out!.status, 'synced');
  assert.equal(out!.followup, 'queued');
});

// ── Test 2: existing contact ────────────────────────────────────────────────
test('2. existing contact reused; non-blank values and lifecycle stage preserved; blanks filled', async () => {
  const db = new FakeDb(), hs = new FakeHubSpot();
  const existing = hs.seedContact({
    email: 'jane@example.com', firstname: 'Jane', lastname: 'Roe', jobtitle: 'Director',
    lifecyclestage: 'customer', phone: '', company: '',
  });
  const id = mk(db, {
    email: 'Jane@Example.com', full_name: 'Janet Different', job_title: 'Intern', phone: '555-0100', organization: 'Example Co',
  });
  const out = await run(db, hs, id, cfg({ contactOwnerId: '777' }));
  assert.equal(out!.status, 'synced');
  assert.equal(hs.contacts.size, 1, 'no duplicate contact');
  const p = hs.contacts.get(existing)!.properties;
  assert.equal(p.firstname, 'Jane', 'non-blank firstname preserved');
  assert.equal(p.lastname, 'Roe');
  assert.equal(p.jobtitle, 'Director', 'non-blank job title preserved');
  assert.equal(p.lifecyclestage, 'customer', 'lifecycle stage never reset');
  assert.equal(p.phone, '555-0100', 'blank CRM phone filled from form');
  assert.equal(p.company, 'Example Co');
  assert.equal(p.hubspot_owner_id, '777', 'blank owner filled');
  assert.equal(db.rows.get(id)!.hubspot_contact_id, existing);
  assert.equal(hs.notes.length, 1);
});

test('2b. blank form values never erase CRM values', async () => {
  const db = new FakeDb(), hs = new FakeHubSpot();
  const existing = hs.seedContact({ email: 'k@example.com', firstname: 'Kim', lastname: 'Lee', phone: '123', jobtitle: 'CTO', lifecyclestage: 'opportunity' });
  const id = mk(db, { email: 'k@example.com', full_name: 'Kim Lee', phone: '', job_title: '', organization: '' });
  await run(db, hs, id);
  const p = hs.contacts.get(existing)!.properties;
  assert.equal(p.phone, '123'); assert.equal(p.jobtitle, 'CTO'); assert.equal(p.lifecyclestage, 'opportunity');
});

// ── Test 3: multiple inquiries, same email ──────────────────────────────────
test('3. two inquiries from one email: one contact, two inquiry rows, two notes', async () => {
  const db = new FakeDb(), hs = new FakeHubSpot();
  const a = mk(db, { email: 'same@example.com', comments: 'first' });
  const b = mk(db, { email: 'same@example.com', comments: 'second' });
  await run(db, hs, a); await run(db, hs, b);
  assert.equal(hs.contacts.size, 1);
  assert.equal(db.rows.size, 2);
  assert.equal(hs.notes.length, 2);
  assert.notEqual(hs.notes[0].id, hs.notes[1].id);
  assert.ok(hs.notes[0].body.includes('first') && hs.notes[1].body.includes('second'), 'messages not merged');
  assert.equal(db.rows.get(a)!.hubspot_contact_id, db.rows.get(b)!.hubspot_contact_id);
});

// ── Test 4: duplicate submission ────────────────────────────────────────────
test('4. same submission id: DB rejects the duplicate insert; reprocessing creates nothing new', async () => {
  const db = new FakeDb(), hs = new FakeHubSpot();
  const id = mk(db);
  const sid = db.rows.get(id)!.submission_id!;
  assert.equal(db.insert({ id: 'INQ-OTHER', submission_id: sid }).duplicate, true, 'unique submission_id');
  assert.equal(db.rows.size, 1);

  const cfgTask = cfg({ tasksEnabled: true, taskOwnerId: '1', taskDueDays: 1 });
  await run(db, hs, id, cfgTask);
  const snapshot = [hs.contacts.size, hs.notes.length, hs.tasks.length];
  assert.equal(await run(db, hs, id, cfgTask), null, 'synced row cannot be claimed again');
  assert.equal(await run(db, hs, id, cfgTask), null);
  assert.deepEqual([hs.contacts.size, hs.notes.length, hs.tasks.length], snapshot);
  assert.deepEqual(snapshot, [1, 1, 1]);
});

test('4b. concurrent processing: only one worker wins the claim', async () => {
  const db = new FakeDb(), hs = new FakeHubSpot();
  const id = mk(db);
  const [a, b] = [db.claim(id), db.claim(id)];
  assert.ok(a && !b, 'second claim is refused while processing');
  await syncInquiry(a!, hs, db, cfg(), db.now);
  assert.equal(hs.notes.length, 1);
});

test('4c. crash mid-sync resumes without duplicating the contact or note', async () => {
  const db = new FakeDb(), hs = new FakeHubSpot();
  const id = mk(db);
  let failNote = true;
  const realNote = hs.createNote.bind(hs);
  hs.createNote = async (a) => { if (failNote) { failNote = false; throw new HubSpotError(503, 'blip', true); } return realNote(a); };
  const first = await run(db, hs, id);
  assert.equal(first!.status, 'failed');
  db.now = () => Date.now() + 3_600_000; // let the retry time arrive
  const second = await run(db, hs, id);
  assert.equal(second!.status, 'synced');
  assert.equal(hs.contacts.size, 1);
  assert.equal(hs.notes.length, 1);
});

// ── Test 5/6: company association ───────────────────────────────────────────
test('5. reliable domain: existing company matched and associated; no duplicate company', async () => {
  const db = new FakeDb(), hs = new FakeHubSpot();
  const co = hs.seedCompany('Aurora Minerals', 'aurora-minerals.example.com');
  const id = mk(db, { company_domain: 'https://www.Aurora-Minerals.example.com/about', organization: 'Aurora Minerals Inc.' });
  const out = await run(db, hs, id, cfg({ createCompanies: true }));
  assert.equal(out!.companyStatus, 'matched');
  assert.equal(hs.companies.size, 1, 'no duplicate company');
  assert.equal(db.rows.get(id)!.hubspot_company_id, co);
  assert.deepEqual(hs.associations, [[db.rows.get(id)!.hubspot_contact_id, co]]);
  assert.equal(hs.notes[0].companyId, co, 'note also associated with the company');
});

test('5b. unknown domain: company created only when the integration rule allows it', async () => {
  const off = new FakeDb(), hsOff = new FakeHubSpot();
  await run(off, hsOff, mk(off, { company_domain: 'newco.example.com', organization: 'NewCo' }), cfg({ createCompanies: false }));
  assert.equal(hsOff.companies.size, 0);

  const on = new FakeDb(), hsOn = new FakeHubSpot();
  const id = mk(on, { company_domain: 'newco.example.com', organization: 'NewCo' });
  const out = await run(on, hsOn, id, cfg({ createCompanies: true }));
  assert.equal(out!.companyStatus, 'created');
  assert.equal(hsOn.companies.size, 1);
  assert.equal([...hsOn.companies.values()][0].properties.domain, 'newco.example.com');
});

test('5c. ambiguous domain (two companies) is not associated', async () => {
  const db = new FakeDb(), hs = new FakeHubSpot();
  hs.seedCompany('A', 'dup.example.com'); hs.seedCompany('B', 'dup.example.com');
  const id = mk(db, { company_domain: 'dup.example.com' });
  const out = await run(db, hs, id, cfg({ createCompanies: true }));
  assert.equal(out!.companyStatus, 'ambiguous');
  assert.equal(hs.associations.length, 0);
  assert.equal(hs.companies.size, 2);
});

test('6. missing / invalid / webmail domain: no association, contact + inquiry still processed', async () => {
  for (const [domain, expected] of [[null, 'no_domain'], ['', 'no_domain'], ['not a domain', 'invalid_domain'], ['gmail.com', 'ambiguous']] as const) {
    const db = new FakeDb(), hs = new FakeHubSpot();
    hs.seedCompany('Org', 'example.com');
    const id = mk(db, { company_domain: domain, organization: 'Org Inc' });
    const out = await run(db, hs, id, cfg({ createCompanies: true }));
    assert.equal(out!.status, 'synced');
    assert.equal(out!.companyStatus, expected, String(domain));
    assert.equal(hs.associations.length, 0);
    assert.equal(hs.companies.size, 1, 'no company created from a missing/unreliable domain');
    assert.equal(hs.contacts.size, 1);
    assert.equal(hs.notes.length, 1);
  }
});

test('6b. domain is never guessed from the email address', () => {
  assert.equal(normalizeDomain(undefined).status, 'no_domain');
  const db = new FakeDb(), hs = new FakeHubSpot();
  hs.seedCompany('Org', 'example.com');
  const id = mk(db, { email: 'person@example.com', company_domain: null });
  return run(db, hs, id, cfg({ createCompanies: true })).then((o) => {
    assert.equal(o!.companyStatus, 'no_domain');
    assert.equal(hs.associations.length, 0);
  });
});

// ── Test 7: consent ─────────────────────────────────────────────────────────
test('7. opt-in false: stored, never enrolled; opt-in true is recorded but still no enrollment', async () => {
  const db = new FakeDb(), hs = new FakeHubSpot();
  const no = mk(db, { marketing_consent: false });
  const yes = mk(db, { email: 'yes@example.com', marketing_consent: true });
  const a = await run(db, hs, no), b = await run(db, hs, yes);
  assert.equal(a!.marketing, 'not_requested');
  assert.equal(b!.marketing, 'opt_in_recorded_no_enrollment');
  assert.equal(db.rows.get(no)!.marketing_consent, false, 'consent evidence retained');
  // The API surface has no subscription / marketing / email-send capability at all:
  const surface = Object.getOwnPropertyNames(FakeHubSpot.prototype).filter((m) => /subscri|marketing|send|enrol|deal/i.test(m));
  assert.deepEqual(surface, []);
});

// ── Test 8: API failure & recovery ──────────────────────────────────────────
test('8. HubSpot down: inquiry kept, status failed with retry time; later retry succeeds without duplicates', async () => {
  const db = new FakeDb(), hs = new FakeHubSpot();
  const id = mk(db, { comments: 'Private message body' });
  hs.down = true;
  const out = await run(db, hs, id);
  assert.equal(out!.status, 'failed');
  const row = db.rows.get(id)!;
  assert.equal(row.sync_status, 'failed');
  assert.ok(row.next_retry_at, 'retry scheduled');
  assert.equal(row.comments, 'Private message body', 'inquiry data intact');
  assert.equal(row.locked_at, null);

  assert.equal(db.claim(id), null, 'not retried before its retry time');

  hs.down = false;
  db.now = () => Date.now() + 3_600_000;
  const again = await run(db, hs, id);
  assert.equal(again!.status, 'synced');
  assert.equal(hs.contacts.size, 1); assert.equal(hs.notes.length, 1);
});

test('8b. repeated failures escalate to requires_attention; operator can force a re-drive', async () => {
  const db = new FakeDb(), hs = new FakeHubSpot();
  const id = mk(db);
  hs.down = true;
  for (let i = 0; i < 5; i++) { db.now = () => Date.now() + (i + 1) * 7 * 3_600_000; await run(db, hs, id); }
  assert.equal(db.rows.get(id)!.sync_status, 'requires_attention');
  assert.equal(db.rows.get(id)!.next_retry_at, null);
  db.now = () => Date.now() + 100 * 3_600_000;
  assert.equal(db.claim(id), null, 'not auto-retried once it requires attention');
  hs.down = false;
  const out = await run(db, hs, id, cfg(), true);
  assert.equal(out!.status, 'synced');
});

test('8c. non-retryable errors (auth / bad request) go straight to requires_attention', async () => {
  const db = new FakeDb(), hs = new FakeHubSpot();
  hs.findContactByEmail = async () => { throw new HubSpotError(401, 'invalid credentials', false); };
  const id = mk(db);
  const out = await run(db, hs, id);
  assert.equal(out!.status, 'requires_attention');
});

test('8d. invalid submission is flagged, not retried, and nothing is sent', async () => {
  const db = new FakeDb(), hs = new FakeHubSpot();
  const id = mk(db, { email: 'not-an-email' });
  const out = await run(db, hs, id);
  assert.equal(out!.status, 'requires_attention');
  assert.equal(hs.calls, 0);
});

test('8e. stored errors never contain email addresses', async () => {
  const db = new FakeDb(), hs = new FakeHubSpot();
  hs.createContact = async () => { throw new HubSpotError(400, 'Property values were not valid for victim@example.com', false); };
  const id = mk(db);
  await run(db, hs, id);
  assert.ok(!/@/.test(String(db.rows.get(id)!.sync_error)));
  assert.equal(sanitize('x a@b.co y'), 'x [email] y');
});

// ── no deals / follow-up queue / backoff ────────────────────────────────────
test('no deal API is exposed or called; queued follow-up is created later once configured', async () => {
  const db = new FakeDb(), hs = new FakeHubSpot();
  const id = mk(db);
  await run(db, hs, id);
  assert.equal(db.rows.get(id)!.followup_status, 'queued');
  const row = { ...db.rows.get(id)! };
  const result = await syncFollowup(row, hs, db, cfg({ tasksEnabled: true, taskOwnerId: '9', taskDueDays: 3 }));
  assert.equal(result, 'created');
  assert.equal(await syncFollowup({ ...db.rows.get(id)! }, hs, db, cfg({ tasksEnabled: true, taskOwnerId: '9', taskDueDays: 3 })), 'created');
  assert.equal(hs.tasks.length, 1, 'idempotent');
});

test('backoff schedule is exponential and capped', () => {
  assert.deepEqual([1, 2, 3].map(retryDelayMs), [300_000, 600_000, 1_200_000]);
  assert.equal(retryDelayMs(30), 6 * 3_600_000);
});

// ── HTTP client: rate limits / temporary failures ───────────────────────────
test('client retries 429 (honouring Retry-After) and 5xx, then succeeds', async () => {
  const sleeps: number[] = [];
  const seq = [
    new Response('{}', { status: 429, headers: { 'Retry-After': '2' } }),
    new Response('{"message":"oops"}', { status: 502 }),
    new Response(JSON.stringify({ results: [{ id: '42', properties: { email: 'a@example.com' } }] }), { status: 200 }),
  ];
  const api = createHubSpotApi('test-key', { fetchImpl: (async () => seq.shift()!) as any, sleep: async (ms) => { sleeps.push(ms); } });
  const hit = await api.findContactByEmail('a@example.com');
  assert.equal(hit!.id, '42');
  assert.equal(sleeps[0], 2000);
  assert.equal(sleeps.length, 2);
});

test('client: persistent 503 becomes a retryable error; 400 is not retryable; auth header is Bearer', async () => {
  let seenAuth = '';
  const always503 = createHubSpotApi('secret-key', {
    fetchImpl: (async (_u: string, init: any) => { seenAuth = init.headers.Authorization; return new Response('{}', { status: 503 }); }) as any,
    sleep: async () => {}, maxInProcessRetries: 2,
  });
  await assert.rejects(always503.findContactByEmail('a@example.com'), (e: any) => e instanceof HubSpotError && e.retryable);
  assert.equal(seenAuth, 'Bearer secret-key');

  const bad = createHubSpotApi('k', { fetchImpl: (async () => new Response('{"message":"bad"}', { status: 400 })) as any, sleep: async () => {} });
  await assert.rejects(bad.createContact({ email: 'x' }), (e: any) => e instanceof HubSpotError && !e.retryable);
});

test('client: 409 duplicate contact exposes the existing id', async () => {
  const api = createHubSpotApi('k', { fetchImpl: (async () => new Response('{"message":"Contact already exists. Existing ID: 901"}', { status: 409 })) as any, sleep: async () => {} });
  await assert.rejects(api.createContact({ email: 'x' }), (e: any) => e.status === 409 && e.existingId === '901');
});

test('race: create hits 409 (search index lag) -> reuses the existing contact, no duplicate', async () => {
  const db = new FakeDb(), hs = new FakeHubSpot();
  const existing = hs.seedContact({ email: 'lag@example.com', firstname: 'Lag' });
  hs.findContactByEmail = async () => null; // search index has not caught up
  const id = mk(db, { email: 'lag@example.com' });
  const out = await run(db, hs, id);
  assert.equal(out!.status, 'synced');
  assert.equal(db.rows.get(id)!.hubspot_contact_id, existing);
  assert.equal(hs.contacts.size, 1);
});

// ── note content: page path + campaign source (handover: "retain page path and campaign source") ──
test('note body carries submission id, page path, UTM source and message; escapes HTML', async () => {
  const { buildNoteBody } = await import('./core.ts');
  const body = buildNoteBody({
    id: 'INQ-X', submission_id: 'abc-123', comments: 'Hello <script>alert(1)</script>\nsecond line',
    page_path: '/contact', utm_source: 'newsletter', utm_medium: 'email', utm_campaign: 'spring',
    created_at: '2026-11-24T05:23:04Z', industry: 'Mining', project_location: 'Ottawa',
  } as any);
  for (const expected of ['abc-123', 'Page: /contact', 'source: newsletter', 'medium: email', 'campaign: spring', 'Industry: Mining', 'Location: Ottawa', 'second line']) {
    assert.ok(body.includes(expected), `missing: ${expected}`);
  }
  assert.ok(!body.includes('<script>'), 'message must be HTML-escaped');
  const none = buildNoteBody({ id: 'INQ-Y', created_at: '2026-11-24T05:23:04Z' } as any);
  assert.ok(none.includes('direct / not provided') && none.includes('No message provided'));
});

test('services are not duplicated under the area/scope label', async () => {
  const { buildNoteBody } = await import('./core.ts');
  const body = buildNoteBody({ id: 'INQ-Z', created_at: '2026-11-24T05:23:04Z', services_of_interest: ['Forestry LiDAR'], scope_size: null } as any);
  assert.ok(body.includes('Services: Forestry LiDAR'));
  assert.ok(!body.includes('Area / scope'));
});

// ── task due date: 10:00 US/Eastern ─────────────────────────────────────────
test('task due date is 10:00 a.m. Eastern, N days later, across DST changes', async () => {
  const { dueAtTenEastern } = await import('./core.ts');
  // 2026-11-24 05:23 UTC (= Nov 24 00:23 EST) + 2 days -> Nov 26 10:00 EST = 15:00 UTC
  assert.equal(dueAtTenEastern(Date.parse('2026-11-24T05:23:04Z'), 2), '2026-11-26T15:00:00.000Z');
  // submitted late evening Eastern still lands on the right Eastern calendar day
  assert.equal(dueAtTenEastern(Date.parse('2026-11-24T22:38:00Z'), 2), '2026-11-26T15:00:00.000Z');
  // summer (EDT, UTC-4): 10:00 EDT = 14:00 UTC
  assert.equal(dueAtTenEastern(Date.parse('2026-07-10T12:00:00Z'), 1), '2026-07-11T14:00:00.000Z');
  // DST ends 2026-11-01: a task due on Nov 2 is 10:00 EST (15:00 UTC), not EDT
  assert.equal(dueAtTenEastern(Date.parse('2026-10-31T12:00:00Z'), 2), '2026-11-02T15:00:00.000Z');
  // DST starts 2026-03-08: due Mar 9 is 10:00 EDT (14:00 UTC)
  assert.equal(dueAtTenEastern(Date.parse('2026-03-07T12:00:00Z'), 2), '2026-03-09T14:00:00.000Z');
});
