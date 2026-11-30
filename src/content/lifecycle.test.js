// Projects and case studies (pure rules). Run: npm run test:content
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as P from './projectModel.js';
import * as C from './caseStudyModel.js';
import { SAMPLE_PROJECTS, SAMPLE_CASE_STUDIES, SAMPLE_PUBLIC_CASE_STUDIES } from './sampleRecords.js';

const full = { ...SAMPLE_PROJECTS[0], case_study_type: 'article', slug: 'veracruz', challenge: 'Q', show_on_map: true };

test('one project gives both the map entry and the case study', () => {
  assert.equal(P.publicProject(full).id, full.id);
  const study = P.publicCaseStudy(full);
  assert.equal(study.project_id, full.id);
  assert.equal(study.summary, full.public_summary);
  assert.equal(P.publicCaseStudy({ ...full, case_study_type: 'none' }), null);
});

test('public records never carry private or administrative fields', () => {
  const dirty = { ...full, private_notes: 'secret', published_data: { x: 1 }, status: 'draft' };
  for (const record of [P.publicProject(dirty), P.publicCaseStudy(dirty)]) {
    assert.ok(!JSON.stringify(record).includes('secret'));
    for (const key of ['status', 'published_data', 'private_notes']) assert.ok(!(key in record), key);
  }
});

test('hidden projects are left out of the website, except the one being previewed', () => {
  const all = [{ ...full, id: 'a', title: 'A' }, { ...full, id: 'b', title: 'B', show_on_map: false }];
  assert.deepEqual(P.previewRecords(all, { ...full, id: 'c', title: 'C', show_on_map: false }).projects.map((p) => p.id), ['c', 'a']);
});

test('a case study carries any number of labelled links', () => {
  const links = [{ label: ' First ', url: 'https://example.com/1' }, { label: '', url: '' }, { label: 'Second', url: 'https://example.com/2' }];
  assert.deepEqual(P.publicCaseStudy({ ...full, links }).links.map((l) => l.label), ['First', 'Second']);
  assert.deepEqual(C.linksOf({ external_url: 'https://example.com/old' }), [{ label: '', url: 'https://example.com/old' }]);
  assert.equal(P.toRecord({ case_study_type: 'external' }).case_study_type, 'article');
});

test('the full record: private fields stay private, approval is a switch, only active is public', () => {
  const record = { ...full, state: 'active', source_reference: 'secret-ref', approved_by: 'secret-owner', approved_on: '2026-01-01', limits: 'L', attribution: 'A' };
  for (const shown of [P.publicProject(record), P.publicCaseStudy(record)]) assert.doesNotMatch(JSON.stringify(shown), /secret|approved|source_reference/);
  assert.equal(P.publicCaseStudy(record).limits, 'L');
  const ticked = P.setApproval({}, true, 'owner@example.com', new Date(2026, 1, 2));
  assert.deepEqual([ticked.approved_by, ticked.approved_on], ['owner@example.com', '2026-02-02']);
  assert.deepEqual([P.setApproval(ticked, false).approved_by, P.setApproval(ticked, false).approved_on], ['', '']);
  for (const state of ['draft', 'archived']) assert.equal(P.toRecord({ ...full, state }).show_on_map, false);
  assert.equal(P.emptyProject().state, 'draft');
});

test('active needs approval, and public edits remove it', () => {
  const draft = { ...full, state: 'draft' };
  assert.ok(P.saveProblems({ ...draft, state: 'active' }).approved_on);
  const approved = P.APPROVALS.reduce((p, a) => P.setApproval(p, true, 'owner@example.com', undefined, a.prefix), draft);
  assert.equal(P.saveProblems({ ...approved, state: 'active' }).approved_on, undefined);
  // text, pin position and photos each have their own approval
  for (const [change, prefix] of [
    [{ title: 'New' }, 'approved'], [{ limits: 'New' }, 'approved'], [{ links: [{ label: 'A', url: 'https://example.com' }] }, 'approved'],
    [{ case_study_type: 'none' }, 'approved'], [{ lat: 1 }, 'location_approved'], [{ cover_image: '/x.png' }, 'media_approved'],
  ]) {
    const after = P.keepApproval(approved, { ...approved, ...change });
    for (const a of P.APPROVALS) assert.equal(Boolean(after[`${a.prefix}_on`]), a.prefix !== prefix, `${Object.keys(change)[0]} / ${a.prefix}`);
  }
  assert.match(P.saveProblems({ ...P.setApproval(draft, true, 'owner@example.com'), state: 'active' }).approved_on, /Pin position/);
  for (const change of [{ source_reference: 'note' }, { featured: false }, { state: 'archived' }, { links: [{ label: '', url: '' }] }]) {
    assert.ok(P.keepApproval(approved, { ...approved, ...change }).approved_on, Object.keys(change)[0]);
  }
});

test('saving rules', () => {
  assert.ok(P.saveProblems({ title: '' }).title);
  assert.ok(P.saveProblems({ title: 'x', lat: 95 }).lat);
  assert.ok(P.saveProblems({ title: 'x', links: [{ label: 'A', url: 'not a link' }] }).links);
  assert.deepEqual(P.saveProblems({ title: 'x', links: [{ label: '', url: '' }, { label: 'A', url: 'https://example.com' }] }), {});
  assert.match(P.saveProblems({ title: 'x', show_on_map: true }).governance, /a summary.*a claim owner/);
  const owned = {
    title: 'x', state: 'active', public_summary: 's', category_id: 'cat_mining', location: 'l', content_language: 'English',
    source_reference: 'r', claim_owner: 'o', clearance: 'public', reviewed_on: '2026-01-01', next_review_on: '2027-01-01',
  };
  assert.equal(P.saveProblems(owned).governance, undefined);
  for (const clearance of ['nda', 'partner_review']) assert.match(P.saveProblems({ ...owned, clearance }).governance, /Public/);
  assert.match(P.saveProblems({ ...owned, next_review_on: '2025-01-01' }).governance, /after/);
  assert.equal(P.saveProblems({ ...owned, state: 'draft', claim_owner: '' }).governance, undefined);
  assert.ok(P.saveProblems({ title: 'x', state: 'active' }).approved_on);
  assert.equal(P.emptyProject().show_on_map, false);
  assert.equal(P.emptyProject().lat, null);
});

test('only ordinary web links are ever opened', () => {
  for (const bad of ['javascript:alert(1)', 'data:text/html,x', '//example.com', 'ftp://x', 'https://a b']) assert.equal(C.safeUrl(bad), '', bad);
  assert.equal(C.safeUrl(' https://example.com/r.pdf '), 'https://example.com/r.pdf');
});

test('web addresses are readable and stable', () => {
  assert.equal(C.slugify('Val-d’Or: Lithium & Gold!', 'cs_ab12cd34'), 'val-d-or-lithium-gold-cd34');
  assert.match(C.slugify('***', 'cs_1'), /^[a-z0-9-]+$/);
  assert.equal(P.withSlug({ ...full, slug: 'kept' }).slug, 'kept');
});

test('the home page shows only the ticked case studies, two at most', () => {
  const list = [{ id: 1 }, { id: 2, featured: true }, { id: 3, featured: true }, { id: 4, featured: true }];
  assert.deepEqual(C.homeCases(list).map((c) => c.id), [2, 3]);
  assert.deepEqual(C.homeCases([{ id: 1 }]), []);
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
  const files = ['src/portal/admin/MapManagementView.jsx', 'src/portal/admin/PinPlacementModal.jsx',
    'src/lib/backends/supabase/projects.js', 'src/context/PortalMockStateContext.jsx'];
  for (const f of files) assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /private_?(details|notes)|PrivateDetails|PrivateNotes/i, f);
});
