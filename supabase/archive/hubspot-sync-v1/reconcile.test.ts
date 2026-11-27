// reconcile.test.ts: HubSpot deletion -> anonymise in Supabase, with every safety guard.
// Run: npm run test:sync

import test from 'node:test';
import assert from 'node:assert/strict';
import { HubSpotError } from './core.ts';
import { createHubSpotApi } from './hubspot.ts';
import { reconcileDeletedContacts, DEFAULT_GRACE_MS, type ReconcileApi, type ReconcileStore, type ReconcileCandidate } from './reconcile.ts';

type Row = ReconcileCandidate & { anonymised: boolean; checks: number; name: string; files: string[] };

class FakeHub implements ReconcileApi {
  existing = new Set<string>();           // contact ids that exist
  byEmail = new Map<string, string>();    // email -> contact id (search)
  failWith: HubSpotError | Error | null = null;
  existsCalls: string[] = [];
  async contactExists(id: string) {
    this.existsCalls.push(id);
    if (this.failWith) throw this.failWith;
    return this.existing.has(id);
  }
  async findContactByEmail(email: string) {
    if (this.failWith) throw this.failWith;
    const id = this.byEmail.get(email);
    return id ? { id, properties: {} } : null;
  }
}

class FakeStore implements ReconcileStore {
  rows: Row[] = [];
  removedFiles: string[] = [];
  async candidates(limit: number) {
    return this.rows.filter((r) => !r.anonymised).sort((a, b) => a.checks - b.checks).slice(0, limit).map((r) => ({ ...r }));
  }
  private each(ids: string[], fn: (r: Row) => void) { this.rows.filter((r) => ids.includes(r.id)).forEach(fn); }
  async markChecked(ids: string[]) { this.each(ids, (r) => { r.checks++; }); }
  async clearMissing(ids: string[]) { this.each(ids, (r) => { r.hubspot_missing_since = null; }); }
  async markMissing(ids: string[], since: string) { this.each(ids, (r) => { r.hubspot_missing_since = since; }); }
  async relink(ids: string[], id: string) { this.each(ids, (r) => { r.hubspot_contact_id = id; r.hubspot_missing_since = null; }); }
  async anonymise(rows: ReconcileCandidate[]) {
    let n = 0;
    this.each(rows.map((r) => r.id), (r) => {
      r.anonymised = true; r.name = '[erased]'; r.email = `erased-${r.id.toLowerCase()}@example.com`;
      this.removedFiles.push(...r.files); r.files = []; n++;
    });
    return n;
  }
}

const T0 = Date.parse('2026-11-26T12:00:00Z');
function world() {
  const hub = new FakeHub();
  const store = new FakeStore();
  hub.existing.add('c-alive');
  store.rows.push(
    { id: 'A1', email: 'alive@example.com', hubspot_contact_id: 'c-alive', anonymised: false, checks: 0, name: 'Alive', files: [] },
    { id: 'G1', email: 'gone@example.com', hubspot_contact_id: 'c-gone', anonymised: false, checks: 0, name: 'Gone', files: ['G1/a.kmz'] },
    { id: 'G2', email: 'gone@example.com', hubspot_contact_id: 'c-gone', anonymised: false, checks: 0, name: 'Gone', files: [] },
  );
  return { hub, store };
}
const get = (store: FakeStore, id: string) => store.rows.find((r) => r.id === id)!;

test('reconcile: an existing contact leaves its inquiries untouched', async () => {
  const { hub, store } = world();
  const stats = await reconcileDeletedContacts(hub, store, { now: () => T0 });
  assert.equal(get(store, 'A1').anonymised, false);
  assert.equal(get(store, 'A1').name, 'Alive');
  assert.equal(stats.stillThere, 1);
});

test('reconcile: a missing contact is only MARKED on first sighting, not anonymised', async () => {
  const { hub, store } = world();
  const stats = await reconcileDeletedContacts(hub, store, { now: () => T0 });
  assert.equal(get(store, 'G1').anonymised, false);
  assert.equal(get(store, 'G1').hubspot_missing_since, new Date(T0).toISOString());
  assert.equal(get(store, 'G2').hubspot_missing_since, new Date(T0).toISOString());
  assert.equal(stats.newlyMissing, 2);
  assert.equal(stats.anonymised, 0);
});

test('reconcile: still missing inside the grace period -> not anonymised', async () => {
  const { hub, store } = world();
  await reconcileDeletedContacts(hub, store, { now: () => T0 });
  const stats = await reconcileDeletedContacts(hub, store, { now: () => T0 + DEFAULT_GRACE_MS - 1000 });
  assert.equal(get(store, 'G1').anonymised, false);
  assert.equal(stats.anonymised, 0);
  assert.equal(get(store, 'G1').hubspot_missing_since, new Date(T0).toISOString(), 'first-sighting time is kept, not reset');
});

test('reconcile: still missing after the grace period -> anonymised, files removed, others untouched', async () => {
  const { hub, store } = world();
  await reconcileDeletedContacts(hub, store, { now: () => T0 });
  const stats = await reconcileDeletedContacts(hub, store, { now: () => T0 + DEFAULT_GRACE_MS + 1000 });
  assert.equal(stats.anonymised, 2);
  for (const id of ['G1', 'G2']) {
    const r = get(store, id);
    assert.equal(r.anonymised, true);
    assert.equal(r.name, '[erased]');
    assert.match(r.email, /^erased-g[12]@example\.com$/);
  }
  assert.deepEqual(store.removedFiles, ['G1/a.kmz']);
  assert.equal(get(store, 'A1').anonymised, false, 'a person whose contact exists is never touched');
});

test('reconcile: if the person still exists by email (merge / re-created) the rows are RE-LINKED, never anonymised', async () => {
  const { hub, store } = world();
  hub.byEmail.set('gone@example.com', 'c-survivor');
  const stats = await reconcileDeletedContacts(hub, store, { now: () => T0 });
  assert.equal(get(store, 'G1').hubspot_contact_id, 'c-survivor');
  assert.equal(get(store, 'G1').anonymised, false);
  assert.equal(stats.relinked, 2);
  // even long after, a re-linked row stays alive
  hub.existing.add('c-survivor');
  await reconcileDeletedContacts(hub, store, { now: () => T0 + 10 * DEFAULT_GRACE_MS });
  assert.equal(get(store, 'G1').anonymised, false);
});

test('reconcile: a contact that reappears clears the missing marker', async () => {
  const { hub, store } = world();
  await reconcileDeletedContacts(hub, store, { now: () => T0 });
  assert.ok(get(store, 'G1').hubspot_missing_since);
  hub.existing.add('c-gone'); // restored from HubSpot's recycle bin
  await reconcileDeletedContacts(hub, store, { now: () => T0 + 5 * 60_000 });
  assert.equal(get(store, 'G1').hubspot_missing_since, null);
  await reconcileDeletedContacts(hub, store, { now: () => T0 + 10 * DEFAULT_GRACE_MS });
  assert.equal(get(store, 'G1').anonymised, false);
});

test('reconcile: outages, rate limits and auth errors are NEVER treated as deletions', async () => {
  for (const err of [
    new HubSpotError(503, 'unavailable', true),
    new HubSpotError(429, 'rate limited', true),
    new HubSpotError(401, 'invalid key', false),
    new HubSpotError(403, 'missing scope', false),
    new Error('network down'),
  ]) {
    const { hub, store } = world();
    // pretend the rows were already marked missing long ago, the most dangerous case
    get(store, 'G1').hubspot_missing_since = new Date(T0 - 10 * DEFAULT_GRACE_MS).toISOString();
    get(store, 'G2').hubspot_missing_since = new Date(T0 - 10 * DEFAULT_GRACE_MS).toISOString();
    hub.failWith = err;
    const stats = await reconcileDeletedContacts(hub, store, { now: () => T0 });
    assert.equal(store.rows.every((r) => !r.anonymised), true, `${err.message}: nothing may be anonymised`);
    assert.ok(stats.skippedOnError >= 1);
  }
});

test('reconcile: inquiries sharing one contact cost a single HubSpot lookup', async () => {
  const { hub, store } = world();
  await reconcileDeletedContacts(hub, store, { now: () => T0 });
  assert.equal(hub.existsCalls.filter((c) => c === 'c-gone').length, 1);
});

test('client contactExists: true on 200, false ONLY on 404, throws on everything else', async () => {
  const mk = (status: number) => createHubSpotApi('k', {
    fetchImpl: (async () => new Response(status === 200 ? '{"id":"1"}' : '{"message":"x"}', { status })) as any,
    sleep: async () => {}, maxInProcessRetries: 0,
  });
  assert.equal(await mk(200).contactExists('1'), true);
  assert.equal(await mk(404).contactExists('1'), false);
  for (const status of [401, 403, 429, 500, 503]) {
    await assert.rejects(mk(status).contactExists('1'), (e: any) => e instanceof HubSpotError, `status ${status} must throw`);
  }
});
