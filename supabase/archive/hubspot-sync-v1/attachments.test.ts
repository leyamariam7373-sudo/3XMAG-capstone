// attachments.test.ts: area-of-interest files (KML / KMZ / shapefile / GeoJSON / PDF) go to HubSpot
// and are attached to the inquiry note, without ever breaking or duplicating the sync.
// Run: npm run test:sync

import test from 'node:test';
import assert from 'node:assert/strict';
import { syncInquiry, buildNoteBody, HubSpotError, type HubSpotApi, type Store, type SyncConfig, type InquiryRow, type Attachment } from './core.ts';
import { createHubSpotApi } from './hubspot.ts';

// ── fakes ───────────────────────────────────────────────────────────────────
class Hub implements HubSpotApi {
  uploads: Array<{ name: string; bytes: number; contentType: string }> = [];
  notes: Array<{ body: string; attachmentIds?: string[] }> = [];
  uploadError: (name: string) => Error | null = () => null;
  private n = 100;
  async findContactByEmail() { return null; }
  async createContact() { return { id: 'c1' }; }
  async updateContact() {}
  async findCompaniesByDomain() { return []; }
  async createCompany() { return { id: 'co1' }; }
  async associateContactWithCompany() {}
  async createNote(a: { body: string; attachmentIds?: string[] }) { this.notes.push({ body: a.body, attachmentIds: a.attachmentIds }); return { id: `note${this.notes.length}` }; }
  async createTask() { return { id: 't1' }; }
  async uploadFile(a: { name: string; bytes: Uint8Array; contentType: string }) {
    const err = this.uploadError(a.name);
    if (err) throw err;
    this.uploads.push({ name: a.name, bytes: a.bytes.length, contentType: a.contentType });
    return { id: String(++this.n) };
  }
}

class Db implements Store {
  row: InquiryRow & Record<string, any>;
  files = new Map<string, Uint8Array>();
  clock = 0;
  constructor(atts: Attachment[], extra: Record<string, unknown> = {}) {
    this.row = {
      id: 'INQ-1', submission_id: 'sub-1', email: 'a@example.com', full_name: 'A B', comments: 'hi',
      preferred_contact_method: 'Phone', sync_status: 'processing', sync_attempts: 1, attachments: atts, ...extra,
    } as any;
    for (const a of atts) if (a.path) this.files.set(a.path, new Uint8Array(a.size ?? 10));
  }
  async patch(_id: string, f: Record<string, unknown>) { Object.assign(this.row, f); }
  async readAttachment(path: string) {
    const b = this.files.get(path);
    if (!b) throw new Error('not found');
    return b;
  }
}

const cfg = (o: Partial<SyncConfig> = {}): SyncConfig => ({ lifecycleStage: 'lead', createCompanies: false, tasksEnabled: false, maxAttempts: 5, ...o });
const att = (name: string, size = 100): Attachment => ({ name, size, path: `uuid/${name}`, contentType: 'application/octet-stream' });
const run = (db: Db, hub: Hub, c = cfg(), now = () => db.clock) => syncInquiry(db.row, hub, db, c, now);

// ── happy path ──────────────────────────────────────────────────────────────
test('every file is uploaded to HubSpot and attached to the one note', async () => {
  const db = new Db([att('Area.kml'), att('Area.kmz', 2000), att('map.zip', 5000)]);
  const hub = new Hub();
  const out = await run(db, hub);
  assert.equal(out.status, 'synced');
  assert.equal(hub.uploads.length, 3);
  assert.deepEqual(hub.uploads.map((u) => u.name), ['INQ-1__Area.kml', 'INQ-1__Area.kmz', 'INQ-1__map.zip'], 'prefixed with the inquiry id so names never clash');
  assert.equal(hub.notes.length, 1, 'still exactly one note');
  assert.equal(hub.notes[0].attachmentIds?.length, 3);
  assert.ok(db.row.attachments.every((a: Attachment) => a.hubspot_status === 'attached' && a.hubspot_file_id), 'ids saved');
});

test('the note lists the files and the preferred contact method', async () => {
  const db = new Db([att('Area.kml', 2048)]);
  const hub = new Hub();
  await run(db, hub);
  const body = hub.notes[0].body;
  assert.match(body, /Files uploaded \(1\)/);
  assert.match(body, /Area\.kml \(2 KB\): attached to this note/);
  assert.match(body, /Preferred contact: Phone/);
});

test('an inquiry with no files makes no file calls at all', async () => {
  const db = new Db([]);
  const hub = new Hub();
  await run(db, hub);
  assert.equal(hub.uploads.length, 0);
  assert.equal(hub.notes[0].attachmentIds?.length, 0);
  assert.ok(!hub.notes[0].body.includes('Files uploaded'));
});

// ── degrading gracefully ────────────────────────────────────────────────────
test('missing "files" permission (403): the inquiry still syncs, the note names the files as NOT attached', async () => {
  const db = new Db([att('a.kml'), att('b.kmz'), att('c.zip')]);
  const hub = new Hub();
  let calls = 0;
  hub.uploadError = () => { calls++; return new HubSpotError(403, 'missing scope files', false); };
  const out = await run(db, hub);
  assert.equal(out.status, 'synced', 'a missing permission must never lose or fail the inquiry');
  assert.equal(calls, 1, 'stops trying after the first refusal');
  assert.deepEqual(db.row.attachments.map((a: Attachment) => a.hubspot_status), ['skipped_no_scope', 'skipped_no_scope', 'skipped_no_scope']);
  assert.deepEqual(hub.notes[0].attachmentIds, []);
  assert.match(hub.notes[0].body, /not attached.*not allowed to upload files.*inquiry-attachments\/uuid\/a\.kml/);
});

test('a file type HubSpot refuses (400) is marked, the others still attach', async () => {
  const db = new Db([att('good.pdf'), att('odd.shp'), att('good2.kml')]);
  const hub = new Hub();
  hub.uploadError = (n) => (n.endsWith('odd.shp') ? new HubSpotError(400, 'File type not allowed', false) : null);
  const out = await run(db, hub);
  assert.equal(out.status, 'synced');
  assert.deepEqual(db.row.attachments.map((a: Attachment) => a.hubspot_status), ['attached', 'rejected_type', 'attached']);
  assert.equal(hub.notes[0].attachmentIds?.length, 2);
  assert.match(hub.notes[0].body, /odd\.shp.*not attached.*does not accept this file type/);
});

test('a file missing from storage is marked failed and the rest continue', async () => {
  const db = new Db([att('a.kml'), att('b.kml')]);
  db.files.delete('uuid/a.kml');
  const hub = new Hub();
  const out = await run(db, hub);
  assert.equal(out.status, 'synced');
  assert.deepEqual(db.row.attachments.map((a: Attachment) => a.hubspot_status), ['failed', 'attached']);
});

// ── retries never duplicate ─────────────────────────────────────────────────
test('a temporary failure mid-way keeps progress; the retry uploads only what is left and makes one note', async () => {
  const db = new Db([att('a.kml'), att('b.kml'), att('c.kml')]);
  const hub = new Hub();
  hub.uploadError = (n) => (n.endsWith('b.kml') ? new HubSpotError(503, 'unavailable', true) : null);
  const first = await run(db, hub);
  assert.equal(first.status, 'failed');
  assert.equal(hub.uploads.length, 1, 'a.kml went up before the outage');
  assert.ok(db.row.attachments[0].hubspot_file_id, 'its id was saved immediately');
  assert.equal(hub.notes.length, 0, 'no note yet');

  hub.uploadError = () => null; // HubSpot is back
  db.row.sync_attempts = 2;
  const second = await run(db, hub);
  assert.equal(second.status, 'synced');
  assert.deepEqual(hub.uploads.map((u) => u.name), ['INQ-1__a.kml', 'INQ-1__b.kml', 'INQ-1__c.kml'], 'a.kml was NOT uploaded twice');
  assert.equal(hub.notes.length, 1);
  assert.equal(hub.notes[0].attachmentIds?.length, 3);
});

test('re-running a synced inquiry does not touch files again', async () => {
  const db = new Db([att('a.kml')]);
  const hub = new Hub();
  await run(db, hub);
  await run(db, hub);
  assert.equal(hub.uploads.length, 1);
  assert.equal(hub.notes.length, 1);
});

test('running out of time stops cleanly, saves progress and resumes next run', async () => {
  const db = new Db([att('a.kml'), att('b.kml'), att('c.kml')]);
  const hub = new Hub();
  const realUpload = hub.uploadFile.bind(hub);
  hub.uploadFile = async (a) => { const r = await realUpload(a); db.clock += 20_000; return r; }; // each upload "takes" 20 s
  const first = await run(db, hub, cfg({ fileUploadBudgetMs: 30_000 }));
  assert.equal(first.status, 'failed', 'a retry is scheduled, not lost');
  assert.equal(hub.uploads.length, 2);
  assert.equal(hub.notes.length, 0);
  db.clock = 0;
  db.row.sync_attempts = 2;
  const second = await run(db, hub, cfg({ fileUploadBudgetMs: 30_000 }));
  assert.equal(second.status, 'synced');
  assert.equal(hub.uploads.length, 3, 'only the remaining file was uploaded');
  assert.equal(hub.notes[0].attachmentIds?.length, 3);
});

test('file names are escaped in the note (no HTML injection from a hostile filename)', () => {
  const body = buildNoteBody({ id: 'X', attachments: [{ name: '<img src=x onerror=alert(1)>.kml', size: 5, path: 'u/x.kml', hubspot_status: 'attached' }] } as any);
  assert.ok(!body.includes('<img'));
  assert.ok(body.includes('&lt;img'));
});

// ── what actually goes over the wire ────────────────────────────────────────
test('client uploadFile: multipart POST to the Files API, PRIVATE, with a bearer token and no JSON content-type', async () => {
  let seen: { url: string; init: any } | null = null;
  const api = createHubSpotApi('secret', {
    fetchImpl: (async (url: string, init: any) => { seen = { url, init }; return new Response(JSON.stringify({ id: '777' }), { status: 201 }); }) as any,
    sleep: async () => {},
  });
  const r = await api.uploadFile!({ name: 'INQ-1__Area.kml', bytes: new Uint8Array([1, 2, 3]), contentType: 'application/vnd.google-earth.kml+xml' });
  assert.equal(r.id, '777');
  assert.equal(seen!.url, 'https://api.hubapi.com/files/v3/files');
  assert.equal(seen!.init.method, 'POST');
  assert.equal(seen!.init.headers.Authorization, 'Bearer secret');
  assert.equal(seen!.init.headers['Content-Type'], undefined, 'FormData must set its own multipart boundary');
  const form = seen!.init.body as FormData;
  assert.ok(form instanceof FormData);
  assert.equal((form.get('file') as File).name, 'INQ-1__Area.kml');
  assert.equal(JSON.parse(String(form.get('options'))).access, 'PRIVATE', 'files are private to signed-in HubSpot users');
  assert.equal(form.get('folderPath'), '/3xmag-website-inquiries');
});

test('client createNote: attached file ids go in hs_attachment_ids, semicolon-separated', async () => {
  let body: any = null;
  const api = createHubSpotApi('k', {
    fetchImpl: (async (_u: string, init: any) => { body = JSON.parse(init.body); return new Response(JSON.stringify({ id: '9' }), { status: 201 }); }) as any,
    sleep: async () => {},
  });
  await api.createNote({ body: 'b', timestampIso: '2026-11-24T00:00:00Z', contactId: '1', attachmentIds: ['11', '22'] });
  assert.equal(body.properties.hs_attachment_ids, '11;22');
  await api.createNote({ body: 'b', timestampIso: '2026-11-24T00:00:00Z', contactId: '1' });
  assert.ok(!('hs_attachment_ids' in body.properties), 'no property at all when there are no files');
});

test('client uploadFile: an auth failure is a non-retryable HubSpotError (so the sync can degrade, not loop)', async () => {
  const api = createHubSpotApi('k', { fetchImpl: (async () => new Response('{"message":"scope"}', { status: 403 })) as any, sleep: async () => {} });
  await assert.rejects(api.uploadFile!({ name: 'a.kml', bytes: new Uint8Array(1), contentType: 'x' }), (e: any) => e instanceof HubSpotError && e.status === 403 && !e.retryable);
});
