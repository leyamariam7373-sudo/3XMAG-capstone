// core.test.ts: HubSpot signature verification and contact-deletion handling.
// Run: npm run test:sync

import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { decodeHubSpotUri, signatureV3, verifyHubSpotRequest, handleContactDeletions, safeEqual, type InquiryStore, type FileStore } from './core.ts';

const SECRET = 'client-secret-for-tests';
const URL_ = 'https://abcd1234.supabase.co/functions/v1/hubspot-webhook';
const NOW = 1_800_000_000_000;

// An independent oracle (Node's own HMAC) so the test does not just compare the code with itself.
const oracle = (method: string, uri: string, body: string, ts: string) =>
  createHmac('sha256', SECRET).update(method + uri + body + ts).digest('base64');

const signed = async (body: string, over: Record<string, unknown> = {}) => {
  const timestamp = String(NOW - 1000);
  return { secret: SECRET, method: 'POST', uri: URL_, body, timestamp, signature: oracle('POST', URL_, body, timestamp), nowMs: NOW, ...over } as any;
};

// ── signature ───────────────────────────────────────────────────────────────
test('signature v3 matches an independent HMAC-SHA256 implementation', async () => {
  const body = '[{"subscriptionType":"contact.deletion","objectId":123}]';
  assert.equal(await signatureV3(SECRET, 'POST', URL_, body, '1800000000000'), oracle('POST', URL_, body, '1800000000000'));
});

test('a correctly signed, fresh request is accepted', async () => {
  assert.deepEqual(await verifyHubSpotRequest(await signed('[]')), { ok: true });
});

test('a tampered body, wrong secret, wrong URL or wrong method is rejected', async () => {
  const good = await signed('[{"objectId":1}]');
  assert.equal((await verifyHubSpotRequest({ ...good, body: '[{"objectId":2}]' })).ok, false, 'body changed after signing');
  assert.equal((await verifyHubSpotRequest({ ...good, secret: 'someone-elses-secret' })).ok, false);
  assert.equal((await verifyHubSpotRequest({ ...good, uri: 'https://evil.example/functions/v1/hubspot-webhook' })).ok, false);
  assert.equal((await verifyHubSpotRequest({ ...good, method: 'GET' })).ok, false);
});

test('a missing, empty or garbage signature is rejected', async () => {
  const good = await signed('[]');
  for (const bad of [null, '', 'AAAA', 'not base64 at all']) {
    assert.equal((await verifyHubSpotRequest({ ...good, signature: bad })).ok, false);
  }
  assert.equal((await verifyHubSpotRequest({ ...good, timestamp: null })).ok, false);
});

test('REPLAY: a request older than five minutes is rejected even with a valid signature', async () => {
  const body = '[]';
  const old = String(NOW - 6 * 60 * 1000);
  const r = await verifyHubSpotRequest({ secret: SECRET, method: 'POST', uri: URL_, body, timestamp: old, signature: oracle('POST', URL_, body, old), nowMs: NOW });
  assert.equal(r.ok, false);
  assert.match(r.reason!, /timestamp/);
  const fresh = String(NOW - 4 * 60 * 1000);
  assert.equal((await verifyHubSpotRequest({ secret: SECRET, method: 'POST', uri: URL_, body, timestamp: fresh, signature: oracle('POST', URL_, body, fresh), nowMs: NOW })).ok, true);
  const future = String(NOW + 6 * 60 * 1000);
  assert.equal((await verifyHubSpotRequest({ secret: SECRET, method: 'POST', uri: URL_, body, timestamp: future, signature: oracle('POST', URL_, body, future), nowMs: NOW })).ok, false);
});

test('fails closed when no client secret is configured', async () => {
  assert.equal((await verifyHubSpotRequest({ ...(await signed('[]')), secret: '' })).ok, false);
});

test('HubSpot signs the URI with specific percent-escapes decoded', () => {
  assert.equal(decodeHubSpotUri('https://x.co/p?a=1%3Fb%3A2%2Fc%40d%21%24%27%28%29%2A%2C%3B'), "https://x.co/p?a=1?b:2/c@d!$'()*,;");
  assert.equal(decodeHubSpotUri('https://x.co/a%20b'), 'https://x.co/a%20b', 'other escapes are left alone');
});

test('constant-time comparison behaves like equality', () => {
  assert.equal(safeEqual('abc', 'abc'), true);
  assert.equal(safeEqual('abc', 'abd'), false);
  assert.equal(safeEqual('abc', 'abcd'), false);
  assert.equal(safeEqual('', ''), true);
});

// ── deletions ───────────────────────────────────────────────────────────────
class Db implements InquiryStore {
  rows = [
    { id: 'r1', hubspot_contact_id: '101', kmz_file_path: 'u1-area.kmz' },
    { id: 'r2', hubspot_contact_id: '101', kmz_file_path: null },
    { id: 'r3', hubspot_contact_id: '202', kmz_file_path: 'u3-area.zip' },
  ];
  async findByHubspotId(id: string) { return this.rows.filter((r) => r.hubspot_contact_id === id).map(({ id, kmz_file_path }) => ({ id, kmz_file_path })); }
  async deleteRows(ids: string[]) { const n = this.rows.length; this.rows = this.rows.filter((r) => !ids.includes(r.id)); return n - this.rows.length; }
}
class Files implements FileStore {
  removed: string[] = []; fail = false;
  async removeFile(p: string) { if (this.fail) throw new Error('x'); this.removed.push(p); }
}

test('a contact.deletion removes that contact\'s inquiries and files, and nobody else\'s', async () => {
  const db = new Db(), files = new Files();
  const out = await handleContactDeletions([{ subscriptionType: 'contact.deletion', objectId: 101 }], db, files);
  assert.deepEqual(out, { deletionEvents: 1, inquiriesDeleted: 2, filesRemoved: 1, filesFailed: 0 });
  assert.deepEqual(db.rows.map((r) => r.id), ['r3']);
  assert.deepEqual(files.removed, ['u1-area.kmz']);
});

test('privacy deletions are handled the same way', async () => {
  const db = new Db(), files = new Files();
  const out = await handleContactDeletions([{ subscriptionType: 'contact.privacyDeletion', objectId: '202' }], db, files);
  assert.equal(out.inquiriesDeleted, 1);
  assert.deepEqual(files.removed, ['u3-area.zip']);
});

test('a batch of events, unrelated event types and unknown contacts are handled safely', async () => {
  const db = new Db(), files = new Files();
  const out = await handleContactDeletions([
    { subscriptionType: 'contact.creation', objectId: 101 },          // not a deletion: ignored
    { subscriptionType: 'contact.deletion', objectId: 999 },          // not one of ours: nothing to do
    { subscriptionType: 'contact.deletion', objectId: 202 },
    { subscriptionType: 'contact.deletion' },                          // malformed: ignored
    null,
  ], db, files);
  assert.equal(out.deletionEvents, 2);
  assert.equal(out.inquiriesDeleted, 1);
  assert.deepEqual(db.rows.map((r) => r.id), ['r1', 'r2']);
});

test('a failing file removal is counted but never stops the row deletion; non-arrays are ignored', async () => {
  const db = new Db(), files = new Files();
  files.fail = true;
  const out = await handleContactDeletions([{ subscriptionType: 'contact.deletion', objectId: 101 }], db, files);
  assert.equal(out.filesFailed, 1);
  assert.equal(out.inquiriesDeleted, 2);
  assert.deepEqual(await handleContactDeletions({ not: 'an array' }, db, files), { deletionEvents: 0, inquiriesDeleted: 0, filesRemoved: 0, filesFailed: 0 });
});

test('deleting twice is harmless (the database webhook echo finds nothing left)', async () => {
  const db = new Db(), files = new Files();
  await handleContactDeletions([{ subscriptionType: 'contact.deletion', objectId: 101 }], db, files);
  const again = await handleContactDeletions([{ subscriptionType: 'contact.deletion', objectId: 101 }], db, files);
  assert.equal(again.inquiriesDeleted, 0);
  assert.equal(files.removed.length, 1);
});
