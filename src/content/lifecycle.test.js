// Lifecycle, map projects and case studies (pure rules). Run: npm run test:content
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { stateOf, previewList } from './lifecycle.js';
import * as P from './projectModel.js';
import * as C from './caseStudyModel.js';
import { SAMPLE_PROJECTS, SAMPLE_CASE_STUDIES, SAMPLE_PUBLIC_CASE_STUDIES } from './sampleRecords.js';

const pin = { ...SAMPLE_PROJECTS[0], status: 'draft', published_data: null };

test('states: draft, published, unpublished changes, archived, bin', () => {
  assert.equal(stateOf(pin, P.toSnapshot).id, 'draft');
  const live = { ...pin, status: 'published', published_data: P.toSnapshot(pin) };
  assert.equal(stateOf(live, P.toSnapshot).id, 'published');
  assert.equal(stateOf({ ...live, lat: String(pin.lat) }, P.toSnapshot).id, 'published', 'a typed number equal to the stored one is not a change');
  assert.equal(stateOf({ ...live, title: 'New' }, P.toSnapshot).id, 'changed');
  assert.equal(stateOf({ ...live, status: 'archived' }, P.toSnapshot).id, 'archived');
  assert.equal(stateOf({ ...live, status: 'binned' }, P.toSnapshot).id, 'binned');
});

test('snapshots never carry private or administrative fields', () => {
  const dirty = { ...pin, private_notes: 'secret', private_details: 'secret', published_data: { x: 1 }, binned_at: 'now' };
  assert.ok(!JSON.stringify(P.toSnapshot(dirty)).includes('secret'));
  for (const key of ['status', 'published_data', 'binned_at', 'private_notes']) {
    assert.ok(!(key in P.toSnapshot(dirty)), key);
    assert.ok(!(key in C.toSnapshot(dirty)), key);
  }
});

test('preview shows what is published plus the record being previewed', () => {
  const all = [
    { id: 'a', status: 'published', published_data: { id: 'a', title: 'A live' } },
    { id: 'b', status: 'draft', published_data: null, title: 'B draft' },
    { id: 'c', status: 'published', published_data: { id: 'c', title: 'C live' } },
  ];
  const list = previewList(all, { ...pin, id: 'c', title: 'C edited' }, P.toSnapshot);
  assert.deepEqual(list.map((r) => r.title), ['A live', 'C edited']);
});

test('publishing rules', () => {
  assert.ok(P.publishProblems({ title: '', show_on_map: false }).title);
  assert.ok(P.publishProblems({ title: 'x', show_on_map: true, lat: null, lng: null }).lat);
  assert.deepEqual(P.publishProblems({ title: 'x', show_on_map: false }), {});
  assert.ok(P.saveProblems({ title: 'x', lat: 95 }).lat);
  assert.ok(C.publishProblems({ title: 'x', mode: 'article', summary: '' }).summary);
  assert.ok(C.publishProblems({ title: 'x', mode: 'external', external_url: '' }).external_url);
  assert.deepEqual(C.publishProblems({ title: 'x', mode: 'external', external_url: 'https://example.com/report.pdf' }), {});
});

test('only ordinary web links are ever opened', () => {
  for (const bad of ['javascript:alert(1)', 'data:text/html,x', '//example.com', 'ftp://x', 'https://a b']) assert.equal(C.safeUrl(bad), '', bad);
  assert.equal(C.safeUrl(' https://example.com/r.pdf '), 'https://example.com/r.pdf');
});

test('web addresses are readable and stable', () => {
  assert.equal(C.slugify('Val-d’Or: Lithium & Gold!', 'cs_ab12cd34'), 'val-d-or-lithium-gold-cd34');
  assert.match(C.slugify('***', 'cs_1'), /^[a-z0-9-]+$/);
});

test('auto-fill copies a project into the form without erasing anything', () => {
  const study = { ...C.emptyCaseStudy(), title: 'Keep me', location: 'Typed' };
  const filled = C.prefillFromProject(study, { id: 'p9', title: 'Pin title', category_id: 'cat_defense', location: '', method: 'UAV Magnetics', public_summary: 'Pin summary' });
  assert.equal(filled.title, 'Pin title');
  assert.equal(filled.sector, 'cat_defense');
  assert.equal(filled.method, 'UAV Magnetics');
  assert.equal(filled.summary, 'Pin summary');
  assert.equal(filled.location, 'Typed');
  assert.equal(filled.project_id, 'p9');
});

test('sector filter and home tiles', () => {
  assert.equal(C.inSector(SAMPLE_PUBLIC_CASE_STUDIES, 'all').length, 3);
  assert.deepEqual(C.inSector(SAMPLE_PUBLIC_CASE_STUDIES, 'cat_defense').map((c) => c.id), ['cs2']);
  assert.equal(C.homeTiles([{ id: 1 }, { id: 2, featured: true }, { id: 3 }, { id: 4 }]).map((c) => c.id).join(), '2,1,3');
});

test('the migration is seeded from the same samples, and the private notes are not in them', () => {
  const sql = fs.readFileSync('supabase/migrations/002_project_workflow.sql', 'utf8').replace(/\r\n/g, '\n');
  for (const r of [...SAMPLE_PROJECTS, ...SAMPLE_CASE_STUDIES]) assert.ok(sql.includes(JSON.stringify(r)), `${r.id}: run node scripts/build-project-seed.mjs`);
  for (const r of SAMPLE_CASE_STUDIES) assert.ok(fs.existsSync(`public${r.cover_image}`), r.cover_image);
  assert.ok(!JSON.stringify([SAMPLE_PROJECTS, SAMPLE_CASE_STUDIES]).includes('private'));
});

test('the map manager has no private notes anywhere', () => {
  const files = ['src/portal/admin/MapManagementView.jsx', 'src/portal/admin/MapEntryModal.jsx', 'src/portal/admin/PinPlacementModal.jsx',
    'src/lib/backends/supabase/projects.js', 'src/context/PortalMockStateContext.jsx'];
  for (const f of files) assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /private_?(details|notes)|PrivateDetails|PrivateNotes/i, f);
});
