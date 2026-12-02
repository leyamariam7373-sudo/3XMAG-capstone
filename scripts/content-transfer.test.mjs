// content-transfer.test.mjs: export -> import round trip against two fake Supabase map_projects.
// Run: npm run test:scripts

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createClient, exportAll, importAll, planImport, validateExport, rewriteStorageUrls, chunkBySize, countStorageReferences,
  readTable, TABLES, EXPORT_VERSION,
} from './lib/content-transfer.mjs';

// ── a tiny fake Supabase (REST + storage) that enforces the map_projects -> project_categories foreign key ──
class FakeProject {
  constructor(origin) {
    this.origin = origin;
    this.tables = { project_categories: [], map_projects: [], website_content: [], website_content_history: [], contact_inquiries: [], erasure_log: [] };
    this.keys = { project_categories: 'id', map_projects: 'id', website_content: 'key', website_content_history: 'id' };
    this.files = new Map(); // "bucket/path" -> Uint8Array
    this.requests = [];
    this.headersSeen = [];
    this.fetch = this.fetch.bind(this);
  }
  json(body, status = 200, headers = {}) { return new Response(JSON.stringify(body), { status, headers }); }
  async fetch(url, init = {}) {
    const u = new URL(url);
    const method = init.method || 'GET';
    this.requests.push(`${method} ${u.pathname}`);
    this.headersSeen.push(init.headers || {});
    let m;
    if ((m = u.pathname.match(/^\/rest\/v1\/([a-z_]+)$/))) {
      const table = m[1];
      if (!this.tables[table]) return this.json({ message: 'no such table' }, 404);
      const key = this.keys[table];
      if (method === 'GET' || method === 'HEAD') {
        const rows = [...this.tables[table]].sort((a, b) => String(a[key]).localeCompare(String(b[key])));
        const range = init.headers?.Range;
        if (method === 'HEAD') return new Response(null, { status: 206, headers: { 'content-range': `0-0/${rows.length}` } });
        const [from, to] = range ? range.split('-').map(Number) : [0, rows.length - 1];
        return this.json(rows.slice(from, to + 1), 200);
      }
      if (method === 'POST') {
        const incoming = JSON.parse(init.body);
        for (const row of incoming) {
          if (table === 'map_projects' && row.category_id && !this.tables.project_categories.some((c) => c.id === row.category_id)) {
            return this.json({ code: '23503', message: 'foreign key violation' }, 409);
          }
          const i = this.tables[table].findIndex((r) => r[key] === row[key]);
          if (i >= 0) this.tables[table][i] = { ...this.tables[table][i], ...row }; else this.tables[table].push({ ...row });
        }
        return new Response(null, { status: 201 });
      }
    }
    if ((m = u.pathname.match(/^\/storage\/v1\/object\/list\/([a-z-]+)$/))) {
      const bucket = m[1];
      const { prefix } = JSON.parse(init.body);
      const base = prefix ? `${bucket}/${prefix}/` : `${bucket}/`;
      const seen = new Map();
      for (const k of this.files.keys()) {
        if (!k.startsWith(base)) continue;
        const rest = k.slice(base.length);
        const [first, ...tail] = rest.split('/');
        if (tail.length) seen.set(first, { name: first, id: null });
        else seen.set(first, { name: first, id: `id-${k}`, metadata: { size: this.files.get(k).length } });
      }
      return this.json([...seen.values()]);
    }
    if ((m = u.pathname.match(/^\/storage\/v1\/object\/([a-z-]+)\/(.+)$/))) {
      const k = `${m[1]}/${decodeURIComponent(m[2])}`;
      if (method === 'GET') return this.files.has(k) ? new Response(this.files.get(k)) : this.json({ message: 'not found' }, 404);
      if (method === 'POST') { this.files.set(k, new Uint8Array(init.body)); return this.json({ Key: k }); }
    }
    return this.json({ message: `unhandled ${method} ${u.pathname}` }, 404);
  }
  client(key = 'eyJ.fake.jwt') { return createClient({ url: this.origin, key, fetchImpl: this.fetch }); }
}

const OLD = 'https://oldref.supabase.co';
const NEW = 'https://newref.supabase.co';

function seedSource() {
  const src = new FakeProject(OLD);
  src.tables.project_categories.push({ id: 'cat_mining', name: 'Mining', color: '#EAB308' }, { id: 'cat_env', name: 'Environmental', color: '#16A34A' });
  src.tables.map_projects.push(
    { id: 'p1', title: 'Sudbury', category_id: 'cat_mining', show_on_map: true, private_notes: 'secret' },
    { id: 'p2', title: 'Ottawa', category_id: 'cat_env', show_on_map: false },
  );
  src.tables.website_content.push(
    { key: 'hero.title', section: 'hero', draft_value: 'Hello', published_value: 'Hello' },
    { key: 'hero.image', section: 'hero', type: 'image', draft_value: 'data:image/png;base64,AAAA', published_value: 'data:image/png;base64,AAAA' },
    { key: 'about.photo', section: 'about', type: 'image', draft_value: `${OLD}/storage/v1/object/public/site-images/about/team.png`, published_value: `${OLD}/storage/v1/object/public/site-images/about/team.png` },
  );
  src.tables.website_content_history.push({ id: 'r1', author: 'Admin', snapshot: { about: { photo: `${OLD}/storage/v1/object/public/site-images/about/team.png` } } });
  src.tables.contact_inquiries.push({ id: 'INQ-1', email: 'private@example.com' });
  src.files.set('site-images/about/team.png', new Uint8Array([1, 2, 3, 4]));
  src.files.set('site-images/hero.png', new Uint8Array([9, 9]));
  return src;
}

test('round trip: every table and file arrives, storage links are rewritten, and no personal data moves', async () => {
  const src = seedSource();
  const { data, fileBytes } = await exportAll(src.client());
  assert.equal(data.version, EXPORT_VERSION);
  assert.deepEqual(data.files.map((f) => f.path).sort(), ['about/team.png', 'hero.png'], 'nested folders are listed');
  assert.ok(!src.requests.some((r) => r.includes('contact_inquiries') || r.includes('erasure_log')), 'contact_inquiries are never read');
  assert.ok(!JSON.stringify(data).includes('private@example.com'));

  const target = new FakeProject(NEW);
  const { after } = await importAll(target.client(), data, (f) => fileBytes.get(`${f.bucket}/${f.path}`));

  assert.deepEqual(after, { project_categories: 2, map_projects: 2, website_content: 3, website_content_history: 1 });
  assert.equal(target.tables.map_projects.find((p) => p.id === 'p1').private_notes, 'secret');
  assert.equal(target.tables.website_content.find((r) => r.key === 'hero.image').draft_value, 'data:image/png;base64,AAAA', 'inline images are untouched');
  const link = target.tables.website_content.find((r) => r.key === 'about.photo').draft_value;
  assert.equal(link, `${NEW}/storage/v1/object/public/site-images/about/team.png`, 'storage link points at the new project');
  assert.ok(JSON.stringify(target.tables.website_content_history).includes(NEW), 'links inside revision snapshots are rewritten too');
  assert.ok(!JSON.stringify(target.tables).includes(OLD), 'no reference to the old project remains');
  assert.deepEqual([...target.files.get('site-images/about/team.png')], [1, 2, 3, 4], 'file bytes are identical');
  assert.equal(target.tables.contact_inquiries.length, 0);
});

test('import order satisfies the foreign key (project_categories before map_projects)', async () => {
  const src = seedSource();
  const { data } = await exportAll(src.client());
  const target = new FakeProject(NEW);
  await importAll(target.client(), data, () => new Uint8Array());
  const writes = target.requests.filter((r) => r.startsWith('POST /rest/v1/')).map((r) => r.split('/').pop());
  assert.ok(writes.indexOf('project_categories') < writes.indexOf('map_projects'));
  assert.deepEqual(TABLES.map((t) => t.name).slice(0, 2), ['project_categories', 'map_projects']);
});

test('import never deletes: pre-existing rows in the target survive, and re-importing is idempotent', async () => {
  const src = seedSource();
  const { data, fileBytes } = await exportAll(src.client());
  const target = new FakeProject(NEW);
  target.tables.project_categories.push({ id: 'cat_other', name: 'Client-made category', color: '#000000' });
  target.tables.website_content.push({ key: 'client.only', section: 'x', draft_value: 'keep me', published_value: 'keep me' });
  const get = (f) => fileBytes.get(`${f.bucket}/${f.path}`);
  await importAll(target.client(), data, get);
  const first = JSON.stringify(target.tables);
  const again = await importAll(target.client(), data, get);
  assert.equal(JSON.stringify(target.tables), first, 'a second import changes nothing');
  assert.equal(again.after.project_categories, 3);
  assert.ok(target.tables.website_content.some((r) => r.key === 'client.only'));
  assert.ok(!target.requests.some((r) => r.startsWith('DELETE')), 'no DELETE request is ever sent');
});

test('import merges: an existing row is updated, not duplicated', async () => {
  const src = seedSource();
  const { data } = await exportAll(src.client());
  const target = new FakeProject(NEW);
  target.tables.project_categories.push({ id: 'cat_mining', name: 'Old name', color: '#111111' });
  await importAll(target.client(), data, () => new Uint8Array());
  const rows = target.tables.project_categories.filter((c) => c.id === 'cat_mining');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].name, 'Mining');
});

test('reading pages through large tables', async () => {
  const src = new FakeProject(OLD);
  for (let i = 0; i < 1203; i++) src.tables.project_categories.push({ id: `c${String(i).padStart(5, '0')}`, name: 'x', color: '#fff' });
  const rows = await readTable(src.client(), 'project_categories', 'id', 500);
  assert.equal(rows.length, 1203);
  assert.equal(new Set(rows.map((r) => r.id)).size, 1203, 'no duplicates or gaps across pages');
});

test('dry-run plan reports the rewrite and writes nothing', async () => {
  const src = seedSource();
  const { data } = await exportAll(src.client());
  const target = new FakeProject(NEW);
  const plan = planImport(data, target.origin);
  assert.equal(plan.map_projects, 2);
  assert.equal(plan.files, 2);
  assert.equal(plan.rewritesStorageUrls, true);
  assert.equal(plan.storageReferences, 3, 'two in website_content/revisions rows plus the snapshot reference');
  assert.deepEqual(target.requests, [], 'planning makes no requests to the target');
});

test('same-project restore needs no rewriting', () => {
  const data = { version: 1, source: { origin: OLD }, tables: { project_categories: [], map_projects: [], website_content: [], website_content_history: [] }, files: [] };
  assert.equal(planImport(data, OLD).rewritesStorageUrls, false);
});

test('validateExport rejects bad files and warns about orphans', () => {
  assert.equal(validateExport(null).ok, false);
  assert.equal(validateExport({ version: 99, source: { origin: OLD }, tables: {} }).ok, false);
  const base = () => ({ version: 1, source: { origin: OLD }, tables: { project_categories: [{ id: 'a' }], map_projects: [], website_content: [], website_content_history: [] } });
  assert.equal(validateExport(base()).ok, true);
  const dup = base(); dup.tables.project_categories.push({ id: 'a' });
  assert.match(validateExport(dup).errors.join(), /duplicate/);
  const nokey = base(); nokey.tables.project_categories.push({ name: 'x' });
  assert.match(validateExport(nokey).errors.join(), /no id/);
  const missing = base(); delete missing.tables.website_content;
  assert.match(validateExport(missing).errors.join(), /website_content/);
  const orphan = base(); orphan.tables.map_projects.push({ id: 'p', category_id: 'cat_missing' });
  const v = validateExport(orphan);
  assert.equal(v.ok, true);
  assert.equal(v.warnings.length, 1);
});

test('rewriteStorageUrls works deeply and leaves everything else alone', () => {
  const v = { a: [`${OLD}/storage/v1/object/public/site-images/x.png`, 'plain', 5, null], b: { c: `see ${OLD}/storage/v1/object/public/site-images/y.png and ${OLD}/other` } };
  const out = rewriteStorageUrls(v, OLD, NEW);
  assert.equal(out.a[0], `${NEW}/storage/v1/object/public/site-images/x.png`);
  assert.deepEqual(out.a.slice(1), ['plain', 5, null]);
  assert.equal(out.b.c, `see ${NEW}/storage/v1/object/public/site-images/y.png and ${OLD}/other`, 'only storage links change');
  assert.equal(rewriteStorageUrls(v, OLD, OLD), v);
  assert.equal(countStorageReferences(v, OLD), 2);
});

test('chunkBySize respects both the row limit and the payload size (images are big)', () => {
  const rows = Array.from({ length: 10 }, (_, i) => ({ id: i, blob: 'x'.repeat(1000) }));
  assert.equal(chunkBySize(rows, { maxRows: 3 }).length, 4);
  const bySize = chunkBySize(rows, { maxRows: 100, maxBytes: 2500 });
  assert.ok(bySize.every((c) => JSON.stringify(c).length <= 2500 + 1100));
  assert.equal(bySize.flat().length, 10, 'nothing is lost');
  const huge = [{ id: 1, blob: 'x'.repeat(5000) }];
  assert.equal(chunkBySize(huge, { maxBytes: 100 }).length, 1, 'a single oversized row is still sent');
});

test('keys: legacy JWT keys use Authorization; new sb_ keys do not', async () => {
  const p = new FakeProject(OLD);
  await readTable(p.client('eyJ.legacy.key'), 'project_categories', 'id');
  assert.ok(p.headersSeen[0].Authorization.startsWith('Bearer '));
  const q = new FakeProject(OLD);
  await readTable(q.client('sb_secret_abc'), 'project_categories', 'id');
  assert.equal(q.headersSeen[0].Authorization, undefined);
  assert.equal(q.headersSeen[0].apikey, 'sb_secret_abc');
});

test('errors are reported with context and stop the import before later tables', async () => {
  const src = seedSource();
  const { data } = await exportAll(src.client());
  data.tables.map_projects[0].category_id = 'cat_missing'; // would violate the foreign key on the target
  const target = new FakeProject(NEW);
  await assert.rejects(importAll(target.client(), data, () => new Uint8Array()), /writing map_projects failed \(HTTP 409\)/);
  assert.equal(target.tables.website_content.length, 0, 'later tables are not written after a failure');
});
