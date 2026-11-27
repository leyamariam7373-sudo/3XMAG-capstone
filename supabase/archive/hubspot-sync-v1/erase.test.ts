// erase.test.ts: privacy erasure ("erase a person") = anonymise, then normal delete.
// Run: npm run test:sync

import test from 'node:test';
import assert from 'node:assert/strict';
import { HubSpotError } from './core.ts';
import { createHubSpotApi } from './hubspot.ts';
import {
  erasePerson, sha256Hex,
  type EraseStore, type HubSpotEraseApi, type ErasableInquiry, type ErasureLogEntry,
} from './erase.ts';

// ── fakes ───────────────────────────────────────────────────────────────────
class EraseHub implements HubSpotEraseApi {
  contacts = new Map<string, { email: string; scrubbed: boolean }>();
  notes = new Map<string, { body: string }>();
  tasks = new Map<string, { subject: string }>();
  calls: string[] = [];
  failOn: string | null = null;
  async findContactByEmail(email: string) {
    const e = [...this.contacts].find(([, c]) => c.email === email);
    return e ? { id: e[0] } : null;
  }
  private maybeFail(what: string) { if (this.failOn === what) throw new HubSpotError(503, 'unavailable', true); }
  async scrubNote(id: string) { this.calls.push('scrub-note'); this.maybeFail('scrub-note'); const n = this.notes.get(id); if (!n) throw new HubSpotError(404, 'gone', false); n.body = '[erased]'; }
  async deleteNote(id: string) { this.calls.push('note'); if (!this.notes.delete(id)) throw new HubSpotError(404, 'gone', false); }
  async scrubTask(id: string) { this.calls.push('scrub-task'); const t = this.tasks.get(id); if (!t) throw new HubSpotError(404, 'gone', false); t.subject = 'Erased'; }
  async deleteTask(id: string) { this.calls.push('task'); if (!this.tasks.delete(id)) throw new HubSpotError(404, 'gone', false); }
  async scrubContact(id: string, placeholder: string) {
    this.calls.push('scrub-contact'); this.maybeFail('scrub-contact');
    const c = this.contacts.get(id); if (!c) throw new HubSpotError(404, 'gone', false);
    c.email = placeholder; c.scrubbed = true;
  }
  async deleteContact(id: string) { this.calls.push('contact'); this.maybeFail('contact'); if (!this.contacts.delete(id)) throw new HubSpotError(404, 'gone', false); }
}

class EraseDb implements EraseStore {
  rows: Array<ErasableInquiry & { email: string; sync_status: string }> = [];
  files = new Set<string>();
  log: ErasureLogEntry[] = [];
  order: string[] = [];
  async findInquiriesByEmail(email: string) { return this.rows.filter((r) => r.email.toLowerCase() === email); }
  async quarantine(ids: string[]) {
    this.order.push('quarantine');
    this.rows.forEach((r) => { if (ids.includes(r.id)) r.sync_status = 'skipped'; });
  }
  async removeFiles(paths: string[]) { this.order.push('files'); paths.forEach((p) => this.files.delete(p)); return paths.length; }
  async deleteInquiries(ids: string[]) {
    this.order.push('rows');
    const before = this.rows.length;
    this.rows = this.rows.filter((r) => !ids.includes(r.id));
    return before - this.rows.length;
  }
  async logErasure(e: ErasureLogEntry) { this.log.push(e); }
}

function world() {
  const hub = new EraseHub();
  const db = new EraseDb();
  hub.contacts.set('c1', { email: 'jane@example.com', scrubbed: false });
  hub.contacts.set('c2', { email: 'other@example.com', scrubbed: false });
  hub.notes.set('n1', { body: 'Jane private message' }); hub.notes.set('n2', { body: 'second' }); hub.notes.set('n9', { body: 'other' });
  hub.tasks.set('t1', { subject: 'Follow up' });
  db.files.add('INQ-1/a.kmz');
  db.rows.push(
    { id: 'INQ-1', email: 'Jane@Example.com', sync_status: 'synced', hubspot_contact_id: 'c1', hubspot_note_id: 'n1', hubspot_task_id: 't1', attachments: [{ path: 'INQ-1/a.kmz' }] },
    { id: 'INQ-2', email: 'jane@example.com', sync_status: 'synced', hubspot_contact_id: 'c1', hubspot_note_id: 'n2', attachments: [] },
    { id: 'INQ-3', email: 'other@example.com', sync_status: 'synced', hubspot_contact_id: 'c2', hubspot_note_id: 'n9', attachments: [] },
  );
  return { hub, db };
}

// ── behaviour ───────────────────────────────────────────────────────────────
test('erase: dry run reports a plan and changes nothing', async () => {
  const { hub, db } = world();
  const r: any = await erasePerson({ email: 'JANE@example.com' }, hub, db);
  assert.equal(r.dryRun, true);
  assert.deepEqual(r.plan, { inquiries: 2, hubspotContacts: 1, hubspotNotes: 2, hubspotTasks: 1, files: 1 });
  assert.equal(db.rows.length, 3);
  assert.equal(hub.contacts.size, 2);
  assert.equal(hub.calls.length, 0);
  assert.equal(db.log.length, 0);
});

test('erase: confirmed erase removes the person everywhere and nobody else', async () => {
  const { hub, db } = world();
  const r: any = await erasePerson({ email: 'jane@example.com', confirm: true }, hub, db);
  assert.equal(r.complete, true);
  assert.deepEqual(r.deleted, { inquiries: 2, hubspotContacts: 1, hubspotNotes: 2, hubspotTasks: 1, files: 1 });
  assert.deepEqual([...hub.contacts.keys()], ['c2'], 'other person untouched in HubSpot');
  assert.deepEqual([...hub.notes.keys()], ['n9']);
  assert.deepEqual(db.rows.map((x) => x.id), ['INQ-3'], 'other person untouched in Supabase');
  assert.equal(db.files.size, 0);
});

test('erase: every HubSpot record is scrubbed BEFORE it is deleted; Supabase only after HubSpot', async () => {
  const { hub, db } = world();
  await erasePerson({ email: 'jane@example.com', confirm: true }, hub, db);
  assert.deepEqual(hub.calls, ['scrub-note', 'note', 'scrub-note', 'note', 'scrub-task', 'task', 'scrub-contact', 'contact']);
  assert.deepEqual(db.order, ['quarantine', 'files', 'rows']);
});

test('erase: never uses a permanent GDPR delete (the real address must stay usable)', () => {
  assert.ok(!('gdprDeleteContact' in createHubSpotApi('k')), 'no permanent-delete method may exist');
});

test('erase: the real email is freed, so the same person can submit again', async () => {
  const { hub, db } = world();
  // simulate the moment between scrub and delete: the real address must already be gone from HubSpot
  const realScrub = hub.scrubContact.bind(hub);
  let freedBeforeDelete = false;
  hub.scrubContact = async (id, ph) => { await realScrub(id, ph); freedBeforeDelete = (await hub.findContactByEmail('jane@example.com')) === null; };
  await erasePerson({ email: 'jane@example.com', confirm: true }, hub, db);
  assert.equal(freedBeforeDelete, true);
  assert.equal(await hub.findContactByEmail('jane@example.com'), null);
});

test('erase: a scrub failure stops everything; Supabase rows stay (quarantined) and a re-run completes', async () => {
  const { hub, db } = world();
  hub.failOn = 'scrub-contact';
  const r: any = await erasePerson({ email: 'jane@example.com', confirm: true }, hub, db);
  assert.equal(r.complete, false);
  assert.ok(r.error);
  assert.equal(db.rows.filter((x) => x.email.toLowerCase() === 'jane@example.com').length, 2, 'rows kept');
  assert.ok(db.rows.filter((x) => x.id !== 'INQ-3').every((x) => x.sync_status === 'skipped'), 'quarantined so nothing re-syncs');
  assert.equal(db.files.size, 1, 'files kept');
  assert.equal(db.log[0].complete, false);

  hub.failOn = null; // recovery
  const again: any = await erasePerson({ email: 'jane@example.com', confirm: true }, hub, db);
  assert.equal(again.complete, true);
  assert.deepEqual(db.rows.map((x) => x.id), ['INQ-3']);
  assert.ok(!hub.contacts.has('c1'));
});

test('erase: already-deleted HubSpot records (404) count as success; re-running is harmless', async () => {
  const { hub, db } = world();
  hub.contacts.delete('c1');
  hub.notes.delete('n1');
  const r: any = await erasePerson({ email: 'jane@example.com', confirm: true }, hub, db);
  assert.equal(r.complete, true);
  assert.deepEqual(db.rows.map((x) => x.id), ['INQ-3']);
  const again: any = await erasePerson({ email: 'jane@example.com', confirm: true }, hub, db);
  assert.equal(again.complete, true);
  assert.deepEqual(again.deleted, { inquiries: 0, hubspotContacts: 0, hubspotNotes: 0, hubspotTasks: 0, files: 0 });
});

test('erase: a contact found only in HubSpot (no Supabase rows) is still erased', async () => {
  const { hub, db } = world();
  hub.contacts.set('c7', { email: 'ghost@example.com', scrubbed: false });
  const r: any = await erasePerson({ email: 'ghost@example.com', confirm: true }, hub, db);
  assert.equal(r.deleted.hubspotContacts, 1);
  assert.ok(!hub.contacts.has('c7'));
});

test('erase: an underscore in an email never matches a different person', async () => {
  const { hub, db } = world();
  db.rows.push(
    { id: 'INQ-4', email: 'a_b@example.com', sync_status: 'synced' },
    { id: 'INQ-5', email: 'aXb@example.com', sync_status: 'synced' },
  );
  const r: any = await erasePerson({ email: 'a_b@example.com', confirm: true }, hub, db);
  assert.equal(r.deleted.inquiries, 1);
  assert.ok(db.rows.some((x) => x.id === 'INQ-5'), 'aXb@example.com must survive');
});

test('erase: audit log holds a hash, never the address; invalid input is rejected', async () => {
  const { hub, db } = world();
  await erasePerson({ email: 'jane@example.com', confirm: true }, hub, db);
  const entry = db.log[0];
  assert.equal(entry.email_sha256, await sha256Hex('jane@example.com'));
  assert.ok(!JSON.stringify(entry).includes('jane'));
  assert.equal(entry.email_sha256.length, 64);
  const bad: any = await erasePerson({ email: 'not-an-email', confirm: true }, hub, db);
  assert.equal(bad.ok, false);
});

// ── the real HubSpot client: what actually goes over the wire ───────────────
type Req = { method: string; url: string; body: any };
function recordingFetch(handler: (r: Req) => { status: number; body?: unknown }) {
  const seen: Req[] = [];
  const impl = (async (url: string, init: any) => {
    const req = { method: init.method, url, body: init.body ? JSON.parse(init.body) : undefined };
    seen.push(req);
    const res = handler(req);
    return new Response(res.status === 204 ? null : JSON.stringify(res.body ?? {}), { status: res.status });
  }) as any;
  return { seen, impl };
}

test('client scrubContact: replaces email, blanks only properties that hold a value, honours extras', async () => {
  const { seen, impl } = recordingFetch((r) =>
    r.method === 'GET'
      ? { status: 200, body: { properties: { email: 'jane@example.com', firstname: 'Jane', lastname: '', phone: '555', custom_note: 'secret', jobtitle: null } } }
      : { status: 200, body: {} });
  const api = createHubSpotApi('k', { fetchImpl: impl, sleep: async () => {}, eraseExtraProperties: ['custom_note'] });
  await api.scrubContact('42', 'erased-x@example.com');
  const patch = seen.find((r) => r.method === 'PATCH')!;
  assert.equal(patch.body.properties.email, 'erased-x@example.com');
  assert.equal(patch.body.properties.firstname, '');
  assert.equal(patch.body.properties.phone, '');
  assert.equal(patch.body.properties.custom_note, '', 'extra property blanked');
  assert.ok(!('lastname' in patch.body.properties), 'already-empty properties are left alone');
  assert.ok(!('jobtitle' in patch.body.properties));
});

test('client scrubContact: a rejected (read-only) property falls back to one-by-one; email must still succeed', async () => {
  const { seen, impl } = recordingFetch((r) => {
    if (r.method === 'GET') return { status: 200, body: { properties: { firstname: 'Jane', hs_additional_emails: 'x@y.com' } } };
    const keys = Object.keys(r.body.properties);
    if (keys.length > 1) return { status: 400, body: { message: 'read-only property' } }; // the bulk PATCH fails
    if (keys[0] === 'hs_additional_emails') return { status: 400, body: { message: 'read-only' } }; // best effort
    return { status: 200, body: {} };
  });
  const api = createHubSpotApi('k', { fetchImpl: impl, sleep: async () => {}, maxInProcessRetries: 0 });
  await api.scrubContact('42', 'erased-y@example.com');
  const singles = seen.filter((r) => r.method === 'PATCH' && Object.keys(r.body.properties).length === 1).map((r) => Object.keys(r.body.properties)[0]);
  assert.ok(singles.includes('email') && singles.includes('firstname'));
});

test('client: erasure uses PATCH then DELETE on normal endpoints and never the gdpr-delete endpoint', async () => {
  const { seen, impl } = recordingFetch((r) => (r.method === 'GET' ? { status: 200, body: { properties: {} } } : { status: r.method === 'DELETE' ? 204 : 200 }));
  const api = createHubSpotApi('k', { fetchImpl: impl, sleep: async () => {} });
  await api.scrubNote('n1'); await api.deleteNote('n1');
  await api.scrubTask('t1'); await api.deleteTask('t1');
  await api.scrubContact('c1', 'erased-z@example.com'); await api.deleteContact('c1');
  assert.ok(seen.every((r) => !r.url.includes('gdpr')), 'no gdpr endpoint is ever called');
  assert.deepEqual(seen.filter((r) => r.method === 'DELETE').map((r) => r.url.split('/objects/')[1]), ['notes/n1', 'tasks/t1', 'contacts/c1']);
  const noteScrub = seen.find((r) => r.method === 'PATCH' && r.url.includes('/notes/'))!;
  assert.equal(noteScrub.body.properties.hs_note_body, '[erased]');
});

test('erase: the placeholder email is one HubSpot accepts (live run found .invalid is rejected) and is random', async () => {
  const { hub, db } = world();
  const seen: string[] = [];
  const real = hub.scrubContact.bind(hub);
  hub.scrubContact = async (id, ph) => { seen.push(ph); await real(id, ph); };
  hub.contacts.set('c8', { email: 'second@example.com', scrubbed: false });
  db.rows.push({ id: 'INQ-8', email: 'second@example.com', sync_status: 'synced', hubspot_contact_id: 'c8' });
  await erasePerson({ email: 'jane@example.com', confirm: true }, hub, db);
  await erasePerson({ email: 'second@example.com', confirm: true }, hub, db);
  assert.equal(seen.length, 2);
  for (const ph of seen) assert.match(ph, /^erased-[0-9a-f-]{36}@example\.com$/);
  assert.notEqual(seen[0], seen[1], 'placeholders are random, not derived from the person');
  assert.ok(!seen.join('').includes('jane') && !seen.join('').includes('second'), 'placeholder leaks nothing about the person');
});
