// Unit tests for the inquiry -> HubSpot sync. Run: npm run test:sync
// Everything goes through in-memory fakes of HubSpot, the database (including the atomic claim) and storage, so the exact
// production logic runs without any network. The numbered "Acceptance N" tests mirror the CRM handover pack.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  handleInquiryEvent, retryDue, reconcileDeletedContacts, syncInquiry, HubSpotError, buildMessage, buildNoteBody, splitName, toContactProperties,
  changedSyncedFields, onlyBookkeepingChanged, sanitize, normalizeDomain, dueAtTenEastern, retryDelayMs, followupConfigured,
  type Inquiry, type Config, type Deps, type WebhookPayload,
} from './core.ts';
import { createHubSpotApi } from './hubspot.ts';

// ── fakes ───────────────────────────────────────────────────────────────────
type Props = Record<string, string>;

class FakeHubSpot {
  contacts = new Map<string, Props>();
  companies = new Map<string, Props>();
  notes = new Map<string, { body: string; contactId: string; companyId?: string }>();
  tasks = new Map<string, { ownerId: string; dueIso: string; contactId: string; companyId?: string }>();
  assoc = new Set<string>();
  calls: string[] = [];
  seq = 100;
  failWith: HubSpotError | null = null;       // fails every call
  failOnce: Record<string, HubSpotError> = {}; // fails the named method once
  searchLag = false;                           // search misses a contact that exists (index lag)
  private hit(name: string) {
    this.calls.push(name);
    if (this.failWith) throw this.failWith;
    const f = this.failOnce[name];
    if (f) { delete this.failOnce[name]; throw f; }
  }
  count(name: string) { return this.calls.filter((c) => c === name).length; }
  seed(props: Props) { const id = String(++this.seq); this.contacts.set(id, { ...props }); return id; }
  seedCompany(props: Props) { const id = String(++this.seq); this.companies.set(id, { ...props }); return id; }
  byEmail(email: string) { return [...this.contacts.entries()].find(([, p]) => p.email === email); }

  async findContactByEmail(email: string) {
    this.hit('findContact');
    if (this.searchLag) return null;
    const e = this.byEmail(email);
    return e ? { id: e[0], properties: { ...e[1] } } : null;
  }
  async createContact(props: Props) {
    this.hit('createContact');
    const e = this.byEmail(props.email);
    if (e) throw new HubSpotError(409, `Contact already exists. Existing ID: ${e[0]}`, false, e[0]);
    const id = String(++this.seq); this.contacts.set(id, { ...props }); return { id };
  }
  async updateContact(id: string, props: Props) {
    this.hit('updateContact');
    const c = this.contacts.get(id); if (!c) throw new HubSpotError(404, 'not found', false);
    Object.assign(c, props);
  }
  async deleteContact(id: string) {
    this.hit('deleteContact');
    if (!this.contacts.delete(id)) throw new HubSpotError(404, 'not found', false);
  }
  async findCompaniesByDomain(domain: string) {
    this.hit('findCompanies');
    return [...this.companies.entries()].filter(([, p]) => p.domain === domain).slice(0, 2).map(([id]) => ({ id }));
  }
  async createCompany(props: Props) { this.hit('createCompany'); const id = String(++this.seq); this.companies.set(id, { ...props }); return { id }; }
  async associateContactWithCompany(c: string, co: string) { this.hit('associate'); this.assoc.add(`${c}:${co}`); }
  async createNote(a: { body: string; timestampIso: string; contactId: string; companyId?: string }) {
    this.hit('createNote'); const id = String(++this.seq); this.notes.set(id, a); return { id };
  }
  async deleteNote(id: string) { this.hit('deleteNote'); if (!this.notes.delete(id)) throw new HubSpotError(404, 'gone', false); }
  async createTask(a: { subject: string; body: string; dueIso: string; ownerId: string; contactId: string; companyId?: string }) {
    this.hit('createTask'); const id = String(++this.seq); this.tasks.set(id, a); return { id };
  }
  async deleteTask(id: string) { this.hit('deleteTask'); if (!this.tasks.delete(id)) throw new HubSpotError(404, 'gone', false); }
  failExistCheck = false;
  async contactsExist(ids: string[]) {
    this.hit('contactsExist');
    if (this.failExistCheck) throw new HubSpotError(503, 'down', true);
    return new Set(ids.filter((id) => this.contacts.has(id)));
  }
}

const MIN = 60_000;
class FakeDb {
  rows = new Map<string, Inquiry & Record<string, any>>();
  t = Date.parse('2026-11-27T15:00:00Z');
  seq = 0;
  add(over: Partial<Inquiry> & Record<string, any> = {}) {
    const id = over.id ?? `00000000-0000-4000-8000-${String(++this.seq).padStart(12, '0')}`;
    const row = {
      id, name: 'Sarah Chen', email: 'sarah@example.com', phone: '555-0100', notes: 'We need a survey.', organization: 'Northern Mining',
      company_domain: 'northernmining.example', created_at: new Date(this.t).toISOString(), marketing_consent: false,
      hubspot_contact_id: null, hubspot_created_by_sync: false, sync_status: 'pending', sync_attempts: 0, next_retry_at: null,
      locked_at: null, ...over,
    };
    this.rows.set(id, row as any);
    return row as Inquiry & Record<string, any>;
  }
  async getInquiry(id: string) { const r = this.rows.get(id); return r ? { ...r } : null; }
  async patch(id: string, f: Record<string, unknown>) { const r = this.rows.get(id); if (r) Object.assign(r, f); }
  private take(r: any) { r.sync_status = 'processing'; r.sync_attempts = (r.sync_attempts ?? 0) + 1; r.locked_at = new Date(this.t).toISOString(); return { ...r }; }
  private lockFree(r: any) { return !r.locked_at || Date.parse(r.locked_at) < this.t - 10 * MIN; }
  async claim(id: string, force: boolean) {
    const r = this.rows.get(id);
    if (!r || r.sync_status === 'synced' || !this.lockFree(r)) return null;
    if (!force && r.next_retry_at && Date.parse(r.next_retry_at) > this.t) return null;
    return this.take(r);
  }
  async claimDue(limit: number) {
    const out: any[] = [];
    for (const r of this.rows.values()) {
      if (out.length >= limit || !this.lockFree(r)) continue;
      const due = (r.sync_status === 'failed' && (!r.next_retry_at || Date.parse(r.next_retry_at) <= this.t))
        || (r.sync_status === 'pending' && Date.parse(r.created_at!) < this.t - 2 * MIN)
        || r.sync_status === 'processing';
      if (due) out.push(this.take(r));
    }
    return out;
  }
  async listLinkedInquiries() { return [...this.rows.values()].filter((r) => r.hubspot_contact_id).map((r) => ({ id: r.id, email: r.email, hubspot_contact_id: r.hubspot_contact_id!, hubspot_missing_since: r.hubspot_missing_since ?? null, kmz_file_path: r.kmz_file_path ?? null })); }
  async deleteInquiry(id: string) { this.rows.delete(id); }
  async countOtherInquiriesForContact(c: string, ex: string) { return [...this.rows.values()].filter((r) => r.hubspot_contact_id === c && r.id !== ex).length; }
  async contactCreatedBySync(c: string) { return [...this.rows.values()].some((r) => r.hubspot_contact_id === c && r.hubspot_created_by_sync); }
}

class FakeStorage {
  removed: string[] = []; failRemoval = false;
  async removeFile(p: string) { if (this.failRemoval) throw new Error('x'); this.removed.push(p); }
}

const baseCfg: Config = {
  lifecycleStage: 'lead', maxAttempts: 5,
  fileUrlFor: (p) => `https://abcd.supabase.co/storage/v1/object/public/inquiry-files/${encodeURIComponent(p)}`,
};

function world(cfgOver: Partial<Config> = {}) {
  const hubspot = new FakeHubSpot(), db = new FakeDb(), storage = new FakeStorage();
  const alerts: string[] = [];
  const deps: Deps = {
    hubspot, db, storage, cfg: { ...baseCfg, ...cfgOver }, now: () => db.t,
    alert: async (t) => { alerts.push(t); },
  };
  return { hubspot, db, storage, deps, alerts };
}

const insert = (row: Partial<Inquiry>): WebhookPayload => ({ type: 'INSERT', table: 'contact_inquiries', record: { ...row } });
const update = (o: Partial<Inquiry>, n: Partial<Inquiry>): WebhookPayload => ({ type: 'UPDATE', table: 'contact_inquiries', record: { ...n }, old_record: { ...o } });
const del = (o: Partial<Inquiry>): WebhookPayload => ({ type: 'DELETE', table: 'contact_inquiries', old_record: { ...o } });
const stored = (db: FakeDb, id: string) => db.rows.get(id)!;

// ── Acceptance 1-8 (CRM handover, page 6) ───────────────────────────────────

test('Acceptance 1: a new contact gets contact, company, ONE note, lifecycle stage and no deal', async () => {
  const { hubspot, db, deps } = world();
  const company = hubspot.seedCompany({ name: 'Northern Mining', domain: 'northernmining.example' });
  const row = db.add({ kmz_file_path: 'u-plan.kmz', kmz_file_name: 'plan.kmz' });
  const out = await handleInquiryEvent(insert(row), deps);

  assert.equal(out.status, 'synced');
  const [cid, props] = hubspot.byEmail('sarah@example.com')!;
  assert.equal(props.lifecyclestage, 'lead');
  assert.equal(props.firstname, 'Sarah');
  assert.ok(!('kmz_file_url' in props), 'no custom HubSpot property is needed');
  assert.equal(hubspot.notes.size, 1);
  const note = [...hubspot.notes.values()][0];
  assert.equal(note.contactId, cid);
  assert.equal(note.companyId, company);
  assert.ok(hubspot.assoc.has(`${cid}:${company}`));
  assert.match(note.body, /We need a survey\./);
  assert.match(note.body, /href="https:\/\/abcd\.supabase\.co\/storage\/v1\/object\/public\/inquiry-files\/u-plan\.kmz"/);
  const s = stored(db, row.id);
  assert.equal(s.sync_status, 'synced');
  assert.equal(s.hubspot_contact_id, cid);
  assert.equal(s.hubspot_created_by_sync, true);
  assert.ok(s.hubspot_note_id);
  assert.ok(!hubspot.calls.some((c) => /deal/i.test(c)), 'no deal is ever created');
});

test('Acceptance 2: an existing contact keeps its non-blank values and lifecycle stage; only blanks are filled', async () => {
  const { hubspot, db, deps } = world({ contactOwnerId: '555' });
  const cid = hubspot.seed({ email: 'sarah@example.com', firstname: 'Sarah', lastname: 'Chen-Existing', phone: '', jobtitle: 'CEO', lifecyclestage: 'customer', hubspot_owner_id: '999' });
  const row = db.add({ phone: '555-0100', job_title: 'Intern', name: 'Sarah Smith' });
  await handleInquiryEvent(insert(row), deps);
  const p = hubspot.contacts.get(cid)!;
  assert.equal(p.lastname, 'Chen-Existing', 'non-blank survives');
  assert.equal(p.jobtitle, 'CEO', 'non-blank survives');
  assert.equal(p.lifecyclestage, 'customer', 'lifecycle stage untouched');
  assert.equal(p.hubspot_owner_id, '999', 'owner untouched');
  assert.equal(p.phone, '555-0100', 'blank in HubSpot was filled');
  assert.equal(hubspot.contacts.size, 1, 'no duplicate');
  assert.equal(stored(db, row.id).hubspot_created_by_sync, false);
});

test('Acceptance 3: a repeat contact keeps ONE contact and gets a separate note for each inquiry', async () => {
  const { hubspot, db, deps } = world();
  const a = db.add({ notes: 'first request' }), b = db.add({ notes: 'second request' });
  await handleInquiryEvent(insert(a), deps);
  await handleInquiryEvent(insert(b), deps);
  assert.equal(hubspot.contacts.size, 1);
  assert.equal(hubspot.notes.size, 2);
  assert.notEqual(stored(db, a.id).hubspot_note_id, stored(db, b.id).hubspot_note_id);
  const bodies = [...hubspot.notes.values()].map((n) => n.body).join('|');
  assert.ok(bodies.includes('first request') && bodies.includes('second request'));
});

test('Acceptance 4: a duplicate submission (same webhook twice, or a retry) never makes a second note or task', async () => {
  const { hubspot, db, deps } = world({ tasksEnabled: true, taskOwnerId: '555', taskDueDays: 2 });
  const row = db.add();
  await handleInquiryEvent(insert(row), deps);
  const again = await handleInquiryEvent(insert(row), deps);
  assert.equal(again.action, 'noop');
  assert.equal((await retryDue(deps)).tried, 0);
  assert.equal(hubspot.contacts.size, 1);
  assert.equal(hubspot.notes.size, 1);
  assert.equal(hubspot.tasks.size, 1);
});

test('Acceptance 5: a reliable domain is matched and associated; a unique domain is created only when allowed', async () => {
  const w = world();
  const co = w.hubspot.seedCompany({ name: 'Northern Mining', domain: 'northernmining.example' });
  const row = w.db.add();
  await handleInquiryEvent(insert(row), w.deps);
  assert.equal(stored(w.db, row.id).company_status, 'matched');
  assert.equal(stored(w.db, row.id).hubspot_company_id, co);

  const off = world();
  const r1 = off.db.add();
  await handleInquiryEvent(insert(r1), off.deps);
  assert.equal(stored(off.db, r1.id).company_status, 'not_found');
  assert.equal(off.hubspot.companies.size, 0, 'no company created unless HUBSPOT_CREATE_COMPANIES');

  const on = world({ createCompanies: true });
  const r2 = on.db.add();
  await handleInquiryEvent(insert(r2), on.deps);
  assert.equal(stored(on.db, r2.id).company_status, 'created');
  assert.deepEqual([...on.hubspot.companies.values()][0], { name: 'Northern Mining', domain: 'northernmining.example' });
});

test('Acceptance 6: a missing, invalid, ambiguous or webmail domain never guesses a company; the inquiry still syncs', async () => {
  for (const [domain, status] of [[null, 'no_domain'], ['not a domain', 'invalid_domain'], ['gmail.com', 'ambiguous']] as const) {
    const { hubspot, db, deps } = world({ createCompanies: true });
    const row = db.add({ company_domain: domain, email: 'sarah@northernmining.example' });
    const out = await handleInquiryEvent(insert(row), deps);
    assert.equal(out.status, 'synced');
    assert.equal(stored(db, row.id).company_status, status);
    assert.equal(hubspot.count('findCompanies'), 0, 'no search without a usable domain');
    assert.equal(hubspot.companies.size, 0, 'the email domain is never used to guess a company');
  }
  const amb = world();
  amb.hubspot.seedCompany({ domain: 'twins.example' }); amb.hubspot.seedCompany({ domain: 'twins.example' });
  const r = amb.db.add({ company_domain: 'https://www.twins.example/about' });
  await handleInquiryEvent(insert(r), amb.deps);
  assert.equal(stored(amb.db, r.id).company_status, 'ambiguous');
  assert.equal(amb.hubspot.assoc.size, 0, 'two matches: nothing is associated');
});

test('Acceptance 7: consent false and consent true both create contact and note; nothing marketing-related is sent', async () => {
  for (const consent of [false, true]) {
    const { hubspot, db, deps } = world();
    const row = db.add({ marketing_consent: consent });
    const out = await handleInquiryEvent(insert(row), deps);
    assert.equal(out.marketing, consent ? 'opt_in_recorded_no_enrollment' : 'not_requested');
    assert.equal(hubspot.contacts.size, 1);
    assert.equal(hubspot.notes.size, 1);
    const props = JSON.stringify([...hubspot.contacts.values()]);
    assert.ok(!/consent|subscri|marketing|opt/i.test(props.replace(/Northern Mining/g, '')), 'consent evidence stays in Supabase');
  }
});

test('Acceptance 8: an API outage keeps the inquiry; the retry completes it WITHOUT duplicating what already exists', async () => {
  const { hubspot, db, deps } = world();
  const row = db.add();
  hubspot.failOnce.createNote = new HubSpotError(503, 'down', true);
  const first = await handleInquiryEvent(insert(row), deps);
  assert.equal(first.status, 'failed');
  let s = stored(db, row.id);
  assert.equal(s.sync_status, 'failed');
  assert.ok(s.hubspot_contact_id, 'the contact was already saved, so the retry reuses it');
  assert.ok(Date.parse(s.next_retry_at) > db.t, 'backoff scheduled');
  assert.equal(hubspot.notes.size, 0);

  assert.equal((await retryDue(deps)).tried, 0, 'not due yet');
  db.t += 6 * MIN;
  const r = await retryDue(deps);
  assert.deepEqual(r, { tried: 1, synced: 1, failed: 0, requiresAttention: 0 });
  assert.equal(hubspot.contacts.size, 1, 'no second contact');
  assert.equal(hubspot.notes.size, 1);
  s = stored(db, row.id);
  assert.equal(s.sync_status, 'synced');
  assert.equal(s.sync_error, null);
});

// ── follow-up task ──────────────────────────────────────────────────────────

test('task: created only when enabled + owner + due-days; due at 10:00 Eastern; associated to contact and company', async () => {
  const { hubspot, db, deps } = world({ tasksEnabled: true, taskOwnerId: '555', taskDueDays: 2 });
  const co = hubspot.seedCompany({ domain: 'northernmining.example' });
  const row = db.add();
  const out = await handleInquiryEvent(insert(row), deps);
  assert.equal(out.followup, 'created');
  const t = [...hubspot.tasks.values()][0];
  assert.equal(t.ownerId, '555');
  assert.equal(t.dueIso, '2026-11-29T15:00:00.000Z'); // 10:00 EST (UTC-5) two days after 2026-11-27
  assert.equal(t.companyId, co);
  assert.equal(stored(db, row.id).followup_status, 'created');
});

test('task: any missing piece (flag, owner or due-days) leaves a visible QUEUED follow-up and creates nothing', async () => {
  for (const cfg of [{}, { tasksEnabled: true }, { tasksEnabled: true, taskOwnerId: '5' }, { taskOwnerId: '5', taskDueDays: 2 }] as Partial<Config>[]) {
    const { hubspot, db, deps } = world(cfg);
    const row = db.add();
    const out = await handleInquiryEvent(insert(row), deps);
    assert.equal(out.status, 'synced', 'the inquiry itself still syncs');
    assert.equal(out.followup, 'queued');
    assert.equal(stored(db, row.id).followup_status, 'queued');
    assert.equal(hubspot.tasks.size, 0);
  }
});

test('task: HubSpot refusing tasks (403) queues the follow-up instead of failing the inquiry', async () => {
  const { hubspot, db, deps } = world({ tasksEnabled: true, taskOwnerId: '5', taskDueDays: 1 });
  hubspot.failOnce.createTask = new HubSpotError(403, 'missing scope', false);
  const row = db.add();
  const out = await handleInquiryEvent(insert(row), deps);
  assert.equal(out.status, 'synced');
  assert.equal(out.followup, 'queued');
});

test('task due date: 10:00 Eastern across the DST switch (EDT = UTC-4, EST = UTC-5)', () => {
  assert.equal(dueAtTenEastern(Date.parse('2026-07-01T12:00:00Z'), 2), '2026-07-03T14:00:00.000Z');
  assert.equal(dueAtTenEastern(Date.parse('2026-12-01T12:00:00Z'), 2), '2026-12-03T15:00:00.000Z');
  assert.equal(dueAtTenEastern(Date.parse('2026-03-07T15:00:00Z'), 2), '2026-03-09T14:00:00.000Z'); // spans the March switch
  assert.equal(followupConfigured({ lifecycleStage: 'lead', maxAttempts: 5, tasksEnabled: true, taskOwnerId: '1', taskDueDays: 0 }), true);
});

// ── statuses, retries, alerts, locking ──────────────────────────────────────

test('backoff doubles from 5 minutes and is capped at 6 hours', () => {
  assert.deepEqual([1, 2, 3, 4].map(retryDelayMs), [5 * MIN, 10 * MIN, 20 * MIN, 40 * MIN]);
  assert.equal(retryDelayMs(30), 6 * 60 * MIN);
});

test('a permanent error (400) goes straight to requires_attention with one alert; it is not retried automatically', async () => {
  const { hubspot, db, deps, alerts } = world();
  hubspot.failWith = new HubSpotError(400, 'bad property for victim@example.com', false);
  const row = db.add();
  const out = await handleInquiryEvent(insert(row), deps);
  assert.equal(out.status, 'requires_attention');
  const s = stored(db, row.id);
  assert.equal(s.sync_status, 'requires_attention');
  assert.ok(!/@/.test(s.sync_error), 'the stored error never contains an email');
  assert.equal(s.next_retry_at, null);
  assert.equal(alerts.length, 1);
  assert.ok(!/@|Sarah/.test(alerts[0]), 'the alert carries no personal data');
  assert.ok(s.alerted_at);
  db.t += 24 * 60 * MIN;
  assert.equal((await retryDue(deps)).tried, 0);
});

test('retryable failures stop at the maximum attempts and then need attention', async () => {
  const { hubspot, db, deps, alerts } = world({ maxAttempts: 3 });
  hubspot.failWith = new HubSpotError(503, 'down', true);
  const row = db.add();
  await handleInquiryEvent(insert(row), deps);
  for (let i = 0; i < 4; i++) { db.t += 7 * 60 * MIN; await retryDue(deps); }
  const s = stored(db, row.id);
  assert.equal(s.sync_status, 'requires_attention');
  assert.equal(s.sync_attempts, 3);
  assert.equal(alerts.length, 1, 'alerted once, not on every attempt');
});

test('a failing alert webhook never fails the sync', async () => {
  const { hubspot, db, deps } = world();
  deps.alert = async () => { throw new Error('chat is down'); };
  hubspot.failWith = new HubSpotError(400, 'x', false);
  const out = await handleInquiryEvent(insert(db.add()), deps);
  assert.equal(out.status, 'requires_attention');
});

test('invalid data (bad email) goes to requires_attention without calling HubSpot', async () => {
  const { hubspot, db, deps } = world();
  const row = db.add({ email: 'not-an-email' });
  const out = await handleInquiryEvent(insert(row), deps);
  assert.equal(out.status, 'requires_attention');
  assert.equal(hubspot.calls.length, 0);
});

test('LOCK: an inquiry being processed cannot be claimed again until the lock expires (10 min)', async () => {
  const { hubspot, db, deps } = world();
  const row = db.add({ sync_status: 'processing', locked_at: new Date(db.t - 2 * MIN).toISOString(), sync_attempts: 1 });
  assert.equal((await handleInquiryEvent(insert(row), deps)).action, 'noop');
  assert.equal(hubspot.calls.length, 0);
  db.t += 9 * MIN; // lock is now 11 minutes old: a crashed run is recovered
  assert.equal((await handleInquiryEvent(insert(row), deps)).status, 'synced');
});

test('the scheduled retry also picks up a row whose webhook never arrived (pending > 2 minutes)', async () => {
  const { hubspot, db, deps } = world();
  db.add({ created_at: new Date(db.t - 3 * MIN).toISOString() });
  db.add({ created_at: new Date(db.t - 10_000).toISOString() }); // too fresh: its own webhook will handle it
  assert.equal((await retryDue(deps)).synced, 1);
  assert.equal(hubspot.contacts.size, 1);
});

test('409 after search-index lag: reuses the contact HubSpot names, never duplicates', async () => {
  const { hubspot, db, deps } = world();
  const cid = hubspot.seed({ email: 'sarah@example.com' });
  hubspot.searchLag = true;
  const row = db.add();
  await handleInquiryEvent(insert(row), deps);
  assert.equal(stored(db, row.id).hubspot_contact_id, cid);
  assert.equal(hubspot.contacts.size, 1);
});

test('SECURITY: the webhook body is never trusted; the row is re-read, so a forged body writes nothing', async () => {
  const { hubspot, db, deps } = world();
  const real = db.add();
  await handleInquiryEvent(insert({ ...real, email: 'attacker@example.com', name: 'Forged' }), deps);
  assert.ok(hubspot.byEmail('sarah@example.com'));
  assert.ok(!hubspot.byEmail('attacker@example.com'));
  assert.equal((await handleInquiryEvent(insert({ id: 'does-not-exist' }), deps)).action, 'noop');
});

// ── updates and the loop guard ──────────────────────────────────────────────

test('LOOP GUARD: the function\'s own bookkeeping writes (ids, status, attempts...) never trigger more work', async () => {
  const { hubspot, db, deps } = world();
  const row = db.add();
  await handleInquiryEvent(insert(row), deps);
  const before = hubspot.calls.length;
  const a = { ...stored(db, row.id), hubspot_note_id: null, sync_status: 'processing' };
  const b = { ...stored(db, row.id) };
  assert.equal(onlyBookkeepingChanged(a, b), true);
  assert.equal((await handleInquiryEvent(update(a, b), deps)).action, 'ignored');
  assert.equal(hubspot.calls.length, before);
});

test('UPDATE of a synced inquiry pushes changed fields to the contact (the note is not rewritten)', async () => {
  const { hubspot, db, deps } = world();
  const row = db.add();
  await handleInquiryEvent(insert(row), deps);
  const old = { ...stored(db, row.id) };
  const edited = { ...old, phone: '555-9999' };
  db.rows.set(row.id, edited as any);
  assert.equal((await handleInquiryEvent(update(old, edited), deps)).action, 'updated');
  assert.equal(hubspot.contacts.get(old.hubspot_contact_id!)!.phone, '555-9999');
  assert.equal(hubspot.notes.size, 1);
});

test('UPDATE when the HubSpot contact was deleted there: the pipeline runs again with fresh ids', async () => {
  const { hubspot, db, deps } = world();
  const row = db.add();
  await handleInquiryEvent(insert(row), deps);
  const old = { ...stored(db, row.id) };
  hubspot.contacts.delete(old.hubspot_contact_id!);
  const edited = { ...old, phone: '1' };
  db.rows.set(row.id, edited as any);
  await handleInquiryEvent(update(old, edited), deps);
  const s = stored(db, row.id);
  assert.notEqual(s.hubspot_contact_id, old.hubspot_contact_id);
  assert.equal(s.sync_status, 'synced');
  assert.ok(hubspot.byEmail('sarah@example.com'));
});

// ── deletion ────────────────────────────────────────────────────────────────

test('DELETE removes the file, note, task and (website-created) contact', async () => {
  const { hubspot, db, storage, deps } = world({ tasksEnabled: true, taskOwnerId: '5', taskDueDays: 1 });
  const row = db.add({ kmz_file_path: 'u-a.kmz' });
  await handleInquiryEvent(insert(row), deps);
  const linked = { ...stored(db, row.id) };
  db.rows.delete(row.id);
  const out = await handleInquiryEvent(del(linked), deps);
  assert.deepEqual([out.file, out.note, out.task, out.contact], ['removed', 'deleted', 'deleted', 'deleted']);
  assert.deepEqual(storage.removed, ['u-a.kmz']);
  assert.equal(hubspot.contacts.size + hubspot.notes.size + hubspot.tasks.size, 0);
});

test('SAFETY: deleting an inquiry never deletes a contact that existed in HubSpot before the website; its note and task still go', async () => {
  const { hubspot, db, deps } = world({ tasksEnabled: true, taskOwnerId: '5', taskDueDays: 1 });
  const customer = hubspot.seed({ email: 'sarah@example.com', lifecyclestage: 'customer' });
  const row = db.add();
  await handleInquiryEvent(insert(row), deps);
  const linked = { ...stored(db, row.id) };
  db.rows.delete(row.id);
  const out = await handleInquiryEvent(del(linked), deps);
  assert.match(out.contact!, /kept/);
  assert.ok(hubspot.contacts.has(customer));
  assert.equal(hubspot.notes.size, 0);
  assert.equal(hubspot.tasks.size, 0);
});

test('HUBSPOT_DELETE_EXISTING_CONTACTS lets deletion remove a pre-existing contact too', async () => {
  const { hubspot, db, deps } = world({ deleteExistingContacts: true });
  const customer = hubspot.seed({ email: 'sarah@example.com' });
  const row = db.add();
  await handleInquiryEvent(insert(row), deps);
  const linked = { ...stored(db, row.id) }; db.rows.delete(row.id);
  await handleInquiryEvent(del(linked), deps);
  assert.ok(!hubspot.contacts.has(customer));
});

test('SAFETY: with several inquiries from one person the contact goes only when the LAST one is deleted', async () => {
  const { hubspot, db, deps } = world();
  const a = db.add(), b = db.add({ notes: 'second' });
  await handleInquiryEvent(insert(a), deps);
  await handleInquiryEvent(insert(b), deps);
  const la = { ...stored(db, a.id) }, lb = { ...stored(db, b.id) };
  assert.equal(lb.hubspot_created_by_sync, true, 'the second inquiry inherits "created by the website"');
  db.rows.delete(a.id);
  assert.match((await handleInquiryEvent(del(la), deps)).contact!, /other inquiries/);
  assert.equal(hubspot.contacts.size, 1);
  assert.equal(hubspot.notes.size, 1, 'only this inquiry\'s note went');
  db.rows.delete(b.id);
  assert.equal((await handleInquiryEvent(del(lb), deps)).contact, 'deleted');
  assert.equal(hubspot.contacts.size, 0);
});

test('DELETE: things already gone in HubSpot (404) are fine; a HubSpot outage surfaces; a failing file removal does not block HubSpot', async () => {
  const w = world();
  const gone = w.db.add({ hubspot_contact_id: 'x', hubspot_note_id: 'n', hubspot_task_id: 't', hubspot_created_by_sync: true });
  w.db.rows.delete(gone.id);
  const out = await handleInquiryEvent(del(gone), w.deps);
  assert.deepEqual([out.contact, out.note, out.task], ['already gone', 'already gone', 'already gone']);

  const w2 = world();
  const r2 = w2.db.add({ kmz_file_path: 'f.kmz' });
  await handleInquiryEvent(insert(r2), w2.deps);
  const l2 = { ...stored(w2.db, r2.id) }; w2.db.rows.delete(r2.id);
  w2.storage.failRemoval = true;
  const o2 = await handleInquiryEvent(del(l2), w2.deps);
  assert.equal(o2.file, 'failed');
  assert.equal(o2.contact, 'deleted');

  const w3 = world();
  const r3 = w3.db.add();
  await handleInquiryEvent(insert(r3), w3.deps);
  const l3 = { ...stored(w3.db, r3.id) }; w3.db.rows.delete(r3.id);
  w3.hubspot.failWith = new HubSpotError(503, 'down', true);
  await assert.rejects(handleInquiryEvent(del(l3), w3.deps));
});

test('events for other tables or unknown types are ignored', async () => {
  const { hubspot, deps } = world();
  assert.equal((await handleInquiryEvent({ type: 'INSERT', table: 'map_projects', record: { id: 'x' } }, deps)).action, 'ignored');
  assert.equal((await handleInquiryEvent({ type: 'TRUNCATE' as any, table: 'contact_inquiries' }, deps)).action, 'ignored');
  assert.equal(hubspot.calls.length, 0);
});

test('contacts copied IN from HubSpot are never sent back: insert, update and delete are all ignored, HubSpot is not called', async () => {
  const { hubspot, deps } = world();
  const row = { id: 'h1', name: 'Copied Person', email: 'copied@example.com', source: 'hubspot', hubspot_contact_id: '555', hubspot_created_by_sync: false, sync_status: 'synced' };
  assert.equal((await handleInquiryEvent(insert(row), deps)).action, 'ignored');
  assert.equal((await handleInquiryEvent(update(row, { ...row, phone: '555-0100' }), deps)).action, 'ignored');
  assert.equal((await handleInquiryEvent(del(row), deps)).action, 'ignored');
  assert.equal(hubspot.calls.length, 0);
});

// ── HubSpot -> Supabase deletions ───────────────────────────────────────────

const HOUR = 3_600_000;
function linked() {
  const w = world();
  const cid = w.hubspot.seed({ email: 'gone@example.com' });
  const row = w.db.add({ email: 'gone@example.com', hubspot_contact_id: cid, sync_status: 'synced', kmz_file_path: 'f.kmz' });
  const other = w.db.add({ email: 'stay@example.com', hubspot_contact_id: w.hubspot.seed({ email: 'stay@example.com' }), sync_status: 'synced' });
  return { ...w, cid, row, other };
}
const later = (w: { db: FakeDb }, ms: number) => { w.db.t += ms; };

test('a contact deleted in HubSpot is first only MARKED; nothing is deleted straight away', async () => {
  const w = linked();
  w.hubspot.contacts.delete(w.cid);
  const first = await reconcileDeletedContacts({ ...w.deps, now: () => w.db.t });
  assert.equal(first.held, 1); assert.equal(first.deleted, 0);
  assert.ok(w.db.rows.get(w.row.id)!.hubspot_missing_since);
  assert.ok(w.db.rows.has(w.row.id));
  assert.deepEqual(w.storage.removed, []);
});

test('after the waiting period the inquiry AND its file are deleted; other inquiries are untouched', async () => {
  const w = linked();
  const deps = { ...w.deps, now: () => w.db.t };
  w.hubspot.contacts.delete(w.cid);
  await reconcileDeletedContacts(deps);
  later(w, 23 * HOUR);
  assert.equal((await reconcileDeletedContacts(deps)).deleted, 0, 'still inside the 24 hour wait');
  later(w, 2 * HOUR);
  const out = await reconcileDeletedContacts(deps);
  assert.equal(out.deleted, 1); assert.equal(out.filesRemoved, 1);
  assert.ok(!w.db.rows.has(w.row.id)); assert.ok(w.db.rows.has(w.other.id));
  assert.deepEqual(w.storage.removed, ['f.kmz']);
});

test('SAFETY: a contact restored from the HubSpot recycle bin clears the mark and nothing is deleted', async () => {
  const w = linked();
  const deps = { ...w.deps, now: () => w.db.t };
  const props = w.hubspot.contacts.get(w.cid)!;
  w.hubspot.contacts.delete(w.cid);
  await reconcileDeletedContacts(deps);
  w.hubspot.contacts.set(w.cid, props);
  later(w, 30 * HOUR);
  const out = await reconcileDeletedContacts(deps);
  assert.equal(out.restored, 1); assert.equal(out.deleted, 0);
  assert.equal(w.db.rows.get(w.row.id)!.hubspot_missing_since, null);
});

test('SAFETY: a merged contact (old id gone, same email still in HubSpot) is re-linked, never deleted', async () => {
  const w = linked();
  const deps = { ...w.deps, now: () => w.db.t };
  w.hubspot.contacts.delete(w.cid);
  const survivor = w.hubspot.seed({ email: 'gone@example.com' });
  await reconcileDeletedContacts(deps);
  later(w, 30 * HOUR);
  const out = await reconcileDeletedContacts(deps);
  assert.equal(out.relinked, 1); assert.equal(out.deleted, 0);
  assert.equal(w.db.rows.get(w.row.id)!.hubspot_contact_id, survivor);
});

test('SAFETY: if HubSpot cannot be checked, nothing at all changes', async () => {
  const w = linked();
  const deps = { ...w.deps, now: () => w.db.t };
  w.hubspot.contacts.delete(w.cid);
  w.hubspot.failExistCheck = true;
  await assert.rejects(reconcileDeletedContacts(deps));
  assert.equal(w.db.rows.get(w.row.id)!.hubspot_missing_since ?? null, null);
  assert.ok(w.db.rows.has(w.row.id));
});

test('SAFETY: if none of several linked contacts can be found (wrong account or token), nothing changes', async () => {
  const w = world();
  for (let i = 0; i < 3; i++) w.db.add({ email: `p${i}@example.com`, hubspot_contact_id: `9${i}`, sync_status: 'synced' });
  const out = await reconcileDeletedContacts({ ...w.deps, now: () => w.db.t });
  assert.match(out.note, /wrong HubSpot account/);
  assert.equal(out.held + out.deleted, 0);
});

test('SAFETY: at most 5 inquiries are deleted in one run', async () => {
  const w = world();
  w.hubspot.seed({ email: 'keep@example.com' });
  for (let i = 0; i < 8; i++) w.db.add({ email: `p${i}@example.com`, hubspot_contact_id: `7${i}`, sync_status: 'synced', hubspot_missing_since: new Date(w.db.t - 48 * HOUR).toISOString() });
  const keep = [...w.hubspot.contacts.keys()][0];
  w.db.add({ email: 'keep@example.com', hubspot_contact_id: keep, sync_status: 'synced' });
  const out = await reconcileDeletedContacts({ ...w.deps, now: () => w.db.t });
  assert.equal(out.deleted, 5);
  assert.match(out.note, /more than 5/);
});

// ── reportable properties for HubSpot dashboards (opt-in) ──────────────────

const FORM = { industry: 'Mining & Energy', project_type: 'Mineral exploration', project_location: 'Veracruz, Mexico', timeline: 'Within 3 months', budget_range: '$50k-$100k', services_of_interest: ['UAV magnetometry', 'Technical interpretation'], page_path: '/contact', utm_source: 'newsletter', marketing_consent: true };

test('OFF by default: no inquiry_* property is sent, so a HubSpot without them keeps working', async () => {
  const { hubspot, db, deps } = world();
  const row = db.add({ email: 'a@example.com', ...FORM });
  await handleInquiryEvent(insert(row), deps);
  const sent = [...hubspot.contacts.values()][0];
  assert.ok(!Object.keys(sent).some((k) => k.startsWith('inquiry_')));
});

test('ON: a new contact carries the reportable properties, and never the consent or anything personal', async () => {
  const { hubspot, db, deps } = world({ analyticsProperties: true });
  const row = db.add({ email: 'a@example.com', ...FORM });
  await handleInquiryEvent(insert(row), deps);
  const sent = [...hubspot.contacts.values()][0];
  assert.equal(sent.inquiry_industry, 'Mining & Energy');
  assert.equal(sent.inquiry_project_location, 'Veracruz, Mexico');
  assert.equal(sent.inquiry_services, 'UAV magnetometry; Technical interpretation');
  assert.equal(sent.inquiry_source_page, '/contact');
  assert.equal(sent.inquiry_utm_source, 'newsletter');
  assert.ok(!Object.keys(sent).some((k) => /consent|marketing/i.test(k)), 'no consent or marketing property');
  assert.ok(!Object.entries(sent).some(([k, v]) => k.startsWith('inquiry_') && /@/.test(String(v))), 'no email in them');
});

test('ON: an existing contact keeps its own details (fill blanks only) but its inquiry properties show the LATEST inquiry', async () => {
  const { hubspot, db, deps } = world({ analyticsProperties: true });
  const id = hubspot.seed({ email: 'a@example.com', firstname: 'Typed', lastname: 'ByStaff', phone: '555-9999', inquiry_industry: 'Old industry' });
  const row = db.add({ email: 'a@example.com', name: 'Someone Else', phone: '555-0000', ...FORM });
  await handleInquiryEvent(insert(row), deps);
  const contact = hubspot.contacts.get(id)!;
  assert.equal(contact.firstname, 'Typed');
  assert.equal(contact.phone, '555-9999');
  assert.equal(contact.inquiry_industry, 'Mining & Energy');
});

// ── mapping and helpers ─────────────────────────────────────────────────────

test('SECURITY: the HubSpot link comes from the validated file path, never from the visitor-typed URL column', async () => {
  const { hubspot, db, deps } = world();
  const row = db.add({ kmz_file_path: 'real-file.kmz', kmz_public_url: 'https://phishing.example/steal-your-login' });
  await handleInquiryEvent(insert(row), deps);
  const dump = JSON.stringify([...hubspot.contacts.values(), ...hubspot.notes.values()]);
  assert.ok(dump.includes('inquiry-files/real-file.kmz'));
  assert.ok(!dump.includes('phishing'));
  const none = world();
  await handleInquiryEvent(insert(none.db.add({ kmz_file_path: null, kmz_public_url: 'https://phishing.example/x' })), none.deps);
  assert.ok(!JSON.stringify([...none.hubspot.contacts.values(), ...none.hubspot.notes.values()]).includes('phishing'));
});

test('blank form values are never sent as properties', () => {
  const p = toContactProperties({ id: '1', name: 'Cher', email: 'C@Example.com', phone: '  ', notes: '' }, { forCreate: true, cfg: baseCfg });
  assert.equal(p.email, 'c@example.com');
  assert.ok(!('phone' in p) && !('company' in p) && !('kmz_file_url' in p) && !('hubspot_owner_id' in p));
  assert.equal(p.lifecyclestage, 'lead');
});

test('the note carries message, time, page, campaign, project details and the file link; HTML is escaped', () => {
  const body = buildNoteBody({
    id: 'ID-1', name: 'A', email: 'a@example.com', notes: '<script>x</script>', created_at: '2026-11-27T15:00:00Z',
    page_path: '/contact', utm_source: 'newsletter', utm_campaign: 'fall', industry: 'Mining', services_of_interest: ['LiDAR', 'UAV'],
    kmz_file_path: 'u-a.kmz', kmz_file_name: 'a.kmz',
  }, baseCfg);
  for (const t of ['Website inquiry', 'ID-1', '/contact', 'source: newsletter', 'campaign: fall', 'Industry: Mining', 'LiDAR, UAV', 'a.kmz', 'America/Toronto']) {
    assert.ok(body.includes(t), `missing: ${t}`);
  }
  assert.ok(!body.includes('<script>'));
});

test('the Message property carries the notes then the structured project details', () => {
  const msg = buildMessage({ id: 'ID-1', name: 'A B', email: 'a@example.com', notes: 'Hello', industry: 'Mining', budget_range: '$50k' });
  assert.ok(msg.startsWith('Hello'));
  assert.ok(msg.includes('Industry: Mining') && msg.includes('Budget: $50k') && msg.includes('Website inquiry ID-1'));
});

test('names, domains, changed fields and sanitising', () => {
  assert.deepEqual(splitName('  Dr. Sarah   Chen '), { firstname: 'Dr.', lastname: 'Sarah Chen' });
  assert.equal(normalizeDomain('HTTPS://www.Example.com/path?x=1').domain, 'example.com');
  assert.equal(normalizeDomain('gmail.com').status, 'ambiguous');
  const o = { id: '1', name: 'A', email: 'a@e.com', services_of_interest: ['x'] } as Inquiry;
  assert.deepEqual(changedSyncedFields(o, { ...o, services_of_interest: ['x'] }), []);
  assert.deepEqual(changedSyncedFields(o, { ...o, services_of_interest: ['x', 'y'] }), ['services_of_interest']);
  assert.deepEqual(changedSyncedFields(o, { ...o, hubspot_contact_id: '9' }), []);
  assert.equal(sanitize('bad value for victim@example.com here'), 'bad value for [email] here');
});

test('syncInquiry directly: a claimed row with a stored note id never creates another note', async () => {
  const { hubspot, db, deps } = world();
  const row = db.add({ sync_status: 'processing', sync_attempts: 2, hubspot_contact_id: '77', hubspot_note_id: '88', company_status: 'no_domain' });
  hubspot.contacts.set('77', { email: 'sarah@example.com' });
  const out = await syncInquiry({ ...row }, deps);
  assert.equal(out.status, 'synced');
  assert.equal(out.noteCreated, false);
  assert.equal(hubspot.count('createNote'), 0);
});

// ── the real client: what goes over the wire ────────────────────────────────

function recorder(handler: (req: { method: string; url: string; body: any }) => { status: number; body?: unknown; headers?: Record<string, string> }) {
  const seen: Array<{ method: string; url: string; body: any; auth: string }> = [];
  const fetchImpl = (async (url: string, init: any) => {
    const req = { method: init.method, url, body: init.body ? JSON.parse(init.body) : undefined };
    seen.push({ ...req, auth: init.headers.Authorization });
    const r = handler(req);
    return new Response(r.status === 204 ? null : JSON.stringify(r.body ?? {}), { status: r.status, headers: r.headers });
  }) as any;
  return { seen, api: createHubSpotApi('secret-token', { fetchImpl, sleep: async () => {}, maxInProcessRetries: 2 }) };
}

test('client: contacts, companies, notes and tasks use the right endpoints, bearer token and association ids', async () => {
  const { seen, api } = recorder((r) => (r.method === 'DELETE' || r.method === 'PUT' ? { status: 204 } : { status: 200, body: { id: '42', results: [{ id: '7', properties: { phone: '1' } }] } }));
  assert.deepEqual(await api.createContact({ email: 'a@example.com' }), { id: '42' });
  await api.updateContact('42', { phone: '1' });
  assert.deepEqual(await api.findContactByEmail('a@example.com'), { id: '7', properties: { phone: '1' } });
  assert.deepEqual(await api.findCompaniesByDomain('x.example'), [{ id: '7' }]);
  await api.createCompany({ name: 'X', domain: 'x.example' });
  await api.associateContactWithCompany('42', '9');
  await api.createNote({ body: 'b', timestampIso: '2026-01-01T00:00:00.000Z', contactId: '42', companyId: '9' });
  await api.createTask({ subject: 's', body: 'b', dueIso: '2026-01-02T00:00:00.000Z', ownerId: '5', contactId: '42', companyId: '9' });
  await api.deleteNote('1'); await api.deleteTask('2'); await api.deleteContact('42');
  assert.deepEqual(seen.map((s) => `${s.method} ${s.url.replace('https://api.hubapi.com', '')}`), [
    'POST /crm/v3/objects/contacts',
    'PATCH /crm/v3/objects/contacts/42',
    'POST /crm/v3/objects/contacts/search',
    'POST /crm/v3/objects/companies/search',
    'POST /crm/v3/objects/companies',
    'PUT /crm/v4/objects/contacts/42/associations/default/companies/9',
    'POST /crm/v3/objects/notes',
    'POST /crm/v3/objects/tasks',
    'DELETE /crm/v3/objects/notes/1',
    'DELETE /crm/v3/objects/tasks/2',
    'DELETE /crm/v3/objects/contacts/42',
  ]);
  assert.ok(seen.every((s) => s.auth === 'Bearer secret-token'));
  const note = seen[6].body, task = seen[7].body;
  assert.deepEqual(note.associations.map((a: any) => a.types[0].associationTypeId), [202, 190]);
  assert.deepEqual(task.associations.map((a: any) => a.types[0].associationTypeId), [204, 192]);
  assert.equal(task.properties.hubspot_owner_id, '5');
  assert.equal(task.properties.hs_task_status, 'NOT_STARTED');
});

test('client: a 409 exposes the existing id; a 404 is a non-retryable error', async () => {
  const dup = recorder(() => ({ status: 409, body: { message: 'Contact already exists. Existing ID: 901' } }));
  await assert.rejects(dup.api.createContact({ email: 'x' }), (e: any) => e.status === 409 && e.existingId === '901' && !e.retryable);
  const nf = recorder(() => ({ status: 404, body: { message: 'nope' } }));
  await assert.rejects(nf.api.deleteContact('1'), (e: any) => e.status === 404 && !e.retryable);
});

test('client: 429 honours Retry-After and 5xx is retried; persistent failure is a retryable error', async () => {
  let calls = 0;
  const { api } = recorder(() => { calls++; return calls === 1 ? { status: 429, headers: { 'Retry-After': '1' } } : { status: 200, body: { id: '5' } }; });
  assert.deepEqual(await api.createContact({ email: 'a' }), { id: '5' });
  assert.equal(calls, 2);
  const down = recorder(() => ({ status: 503 }));
  await assert.rejects(down.api.createContact({ email: 'a' }), (e: any) => e.retryable === true);
});
