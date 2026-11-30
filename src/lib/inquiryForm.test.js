// inquiryForm.test.js: the wizard's rules (steps, validation, file dropbox, saved draft).
// Run: npm run test:form

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STEPS, TOTAL_STEPS, emptyForm, FILE_RULES, addFiles, removeFile, extensionOf, formatBytes,
  validateStep, firstInvalidStep, looksLikeDomain, serializeDraft, restoreDraft, DRAFT_TTL_MS, timelineText,
} from './inquiryForm.js';

const file = (name, size = 1000) => ({ name, size });
const MB = 1024 * 1024;

const validForm = () => ({
  ...emptyForm(),
  name: 'Dr. Sarah Chen', email: 'sarah@example.com', phone: '', preferredContactMethod: 'Email',
  organization: 'Aurora', companyDomain: '', jobTitle: '', industry: 'Mining & Energy',
  projectLocation: 'Sudbury, ON', projectType: 'Aeromagnetic survey', timeline: 'Flexible', budgetRange: '$50,000 – $100,000',
  servicesOfInterest: ['UAV Aeromagnetics'],
});

// ── structure ───────────────────────────────────────────────────────────────
test('the wizard has five short steps: Contact, Organization, Project Scope, Requirements, Additional', () => {
  assert.equal(TOTAL_STEPS, 5);
  assert.deepEqual(STEPS.map((s) => s.label), ['Contact', 'Organization', 'Project Scope', 'Requirements', 'Additional']);
  assert.deepEqual(STEPS.map((s) => s.num), [1, 2, 3, 4, 5]);
});

test('every field you asked for is collected in some step', () => {
  const f = emptyForm();
  for (const field of ['name', 'organization', 'industry', 'projectLocation', 'projectType', 'timeline', 'budgetRange',
    'servicesOfInterest', 'email', 'phone', 'preferredContactMethod', 'areaOfInterestFiles']) {
    assert.ok(field in f, `${field} missing from the form`);
  }
});

// ── validation ──────────────────────────────────────────────────────────────
test('step 1 (contact) needs a name and a valid email; phone and contact method are optional', () => {
  assert.deepEqual(Object.keys(validateStep(1, emptyForm())).sort(), ['email', 'name']);
  assert.deepEqual(validateStep(1, validForm()), {});
  assert.deepEqual(validateStep(1, { ...validForm(), phone: '' }), {});
  assert.ok(validateStep(1, { ...validForm(), email: 'not-an-email' }).email);
  assert.ok(validateStep(1, { ...validForm(), email: 'a b@c.com' }).email);
});

test('step 2 (organization) needs the industry; organization, job title and website are optional', () => {
  assert.deepEqual(Object.keys(validateStep(2, emptyForm())), ['industry']);
  assert.deepEqual(validateStep(2, { ...validForm(), organization: '', jobTitle: '', companyDomain: '' }), {});
});

test('step 2 accepts an empty company website but rejects a malformed one', () => {
  assert.equal(validateStep(2, { ...validForm(), companyDomain: '' }).companyDomain, undefined);
  assert.equal(validateStep(2, { ...validForm(), companyDomain: 'https://www.example.com/about' }).companyDomain, undefined);
  assert.ok(validateStep(2, { ...validForm(), companyDomain: 'not a domain' }).companyDomain);
  assert.equal(looksLikeDomain('example.com'), true);
  assert.equal(looksLikeDomain('localhost'), false);
});

test('step 3 (project scope) needs the objective, location and timeline; budget and files are optional', () => {
  assert.deepEqual(Object.keys(validateStep(3, emptyForm())).sort(), ['projectLocation', 'projectType', 'timeline']);
  assert.deepEqual(validateStep(3, { ...validForm(), budgetRange: '' }), {}, 'no budget or file needed');
});

test('step 4 (requirements) is optional: choosing a service never blocks an enquiry', () => {
  assert.deepEqual(validateStep(4, { ...validForm(), servicesOfInterest: [] }), {});
});

test('a known date travels with the timeline; choices no longer offered are asked again', () => {
  assert.equal(timelineText({ timeline: 'Known date', timelineDate: '2027-03-01' }), 'Known date: 2027-03-01');
  assert.equal(timelineText({ timeline: 'Flexible', timelineDate: '2027-03-01' }), 'Flexible');
  const old = restoreDraft(serializeDraft({ ...validForm(), timeline: '1-3 Months', budgetRange: 'TBD / Scoping' }, 3, 0), 5);
  assert.deepEqual([old.data.timeline, old.data.budgetRange], ['', '']);
});

test('step 5 (additional information) is entirely optional', () => {
  assert.deepEqual(validateStep(5, emptyForm()), {});
});

test('firstInvalidStep points a final submit back at the earliest broken step', () => {
  assert.equal(firstInvalidStep(validForm()), null);
  assert.equal(firstInvalidStep({ ...validForm(), name: '' }).step, 1);
  assert.equal(firstInvalidStep({ ...validForm(), industry: '' }).step, 2);
  assert.equal(firstInvalidStep({ ...validForm(), timeline: '' }).step, 3);
  assert.equal(firstInvalidStep({ ...validForm(), servicesOfInterest: [], budgetRange: '' }), null);
  assert.equal(firstInvalidStep({ ...validForm(), name: '', timeline: '', servicesOfInterest: [] }).step, 1, 'earliest wins');
});

// ── file dropbox (one area-of-interest file: .kmz, .kml or .zip, up to 50 MB) ─────────────────────
test('the dropbox accepts KMZ, KML and ZIP, in any letter case', () => {
  for (const name of ['area.kmz', 'AREA.KML', 'shapefile.zip', 'Area.Kmz']) {
    const { files, errors } = addFiles([], [file(name)]);
    assert.equal(files.length, 1, name);
    assert.deepEqual(errors, []);
  }
});

test('the dropbox rejects every other type with a plain reason and keeps what was already chosen', () => {
  const first = addFiles([], [file('good.kmz')]);
  for (const bad of ['map.pdf', 'data.geojson', 'part.shp', 'part.dbf', 'virus.exe', 'notes', 'photo.png']) {
    const r = addFiles(first.files, [file(bad)]);
    assert.deepEqual(r.files.map((f) => f.name), ['good.kmz'], `${bad} must not replace the good file`);
    assert.equal(r.errors.length, 1, bad);
    assert.match(r.errors[0], /not supported.*KMZ.*KML.*ZIP.*shapefile goes in one ZIP/);
  }
});

test('empty and oversized files are rejected; exactly 50 MB is allowed', () => {
  assert.match(addFiles([], [file('a.kmz', 0)]).errors[0], /empty/);
  const big = addFiles([], [file('b.zip', 50 * MB + 1)]);
  assert.deepEqual(big.files, []);
  assert.match(big.errors[0], /50\.0 MB/);
  assert.equal(addFiles([], [file('c.zip', 50 * MB)]).files.length, 1);
  assert.equal(FILE_RULES.maxBytes, 50 * MB);
});

test('only one file: choosing another valid file REPLACES the first', () => {
  assert.equal(FILE_RULES.maxFiles, 1);
  const first = addFiles([], [file('one.kmz', 500)]);
  const second = addFiles(first.files, [file('two.kml', 700)]);
  assert.deepEqual(second.files.map((f) => f.name), ['two.kml']);
  assert.deepEqual(second.errors, []);
  assert.deepEqual(removeFile(second.files, 0), []);
});

test('several files dropped at once: the first valid one wins and invalid ones are reported', () => {
  const r = addFiles([], [file('notes.txt'), file('a.kmz'), file('b.kml')]);
  assert.deepEqual(r.files.map((f) => f.name), ['b.kml'], 'the last valid file chosen replaces earlier ones');
  assert.equal(r.errors.length, 1);
});

test('small helpers', () => {
  assert.equal(extensionOf('Area.KMZ'), '.kmz');
  assert.equal(extensionOf('noext'), '');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2 KB');
  assert.equal(formatBytes(3 * MB), '3.0 MB');
});

// ── saved draft ─────────────────────────────────────────────────────────────
test('draft round trip keeps what was typed and the current step, but never files or consent', () => {
  const data = { ...validForm(), areaOfInterestFiles: [file('a.kml')], marketingConsent: true, comments: 'hello' };
  const saved = serializeDraft(data, 2, 1_000_000);
  assert.ok(!saved.includes('a.kml'), 'file names are not saved');
  assert.ok(!saved.includes('marketingConsent'), 'consent is not saved');
  const back = restoreDraft(saved, 1_000_500);
  assert.equal(back.step, 2);
  assert.equal(back.data.name, 'Dr. Sarah Chen');
  assert.equal(back.data.comments, 'hello');
  assert.deepEqual(back.data.servicesOfInterest, ['UAV Aeromagnetics']);
  assert.deepEqual(back.data.areaOfInterestFiles, []);
  assert.equal(back.data.marketingConsent, false, 'consent must be given freshly every time');
});

test('going back does not lose anything: the same form data restores at every step', () => {
  const data = validForm();
  for (const step of [1, 2, 3, 4, 5]) {
    const back = restoreDraft(serializeDraft(data, step, 5), 6);
    assert.equal(back.step, step);
    assert.equal(back.data.projectLocation, data.projectLocation);
    assert.equal(back.data.industry, data.industry);
  }
});

test('an expired, corrupt, tampered or empty draft is ignored', () => {
  const saved = serializeDraft(validForm(), 2, 0);
  assert.equal(restoreDraft(saved, DRAFT_TTL_MS + 1), null, 'older than 7 days');
  assert.equal(restoreDraft('{not json', 5), null);
  assert.equal(restoreDraft(null, 5), null);
  assert.equal(restoreDraft(JSON.stringify({ v: 2, savedAt: 1, step: 1, data: {} }), 5), null, 'unknown version');
  assert.equal(restoreDraft(serializeDraft(emptyForm(), 1, 0), 5), null, 'nothing typed yet');
  const future = serializeDraft(validForm(), 1, 10 * DRAFT_TTL_MS);
  assert.equal(restoreDraft(future, 5), null, 'saved in the future');
});

test('a tampered draft cannot inject unknown fields or wrong types', () => {
  const raw = JSON.stringify({
    v: 1, savedAt: 10, step: 99,
    data: { name: 'Ok', email: 123, evil: '<script>', servicesOfInterest: ['A', 5], marketingConsent: true, areaOfInterestFiles: ['x'] },
  });
  const back = restoreDraft(raw, 20);
  assert.equal(back.data.name, 'Ok');
  assert.equal(back.data.email, '', 'a number is not accepted for a text field');
  assert.ok(!('evil' in back.data));
  assert.deepEqual(back.data.servicesOfInterest, [], 'mixed-type arrays are dropped');
  assert.equal(back.data.marketingConsent, false);
  assert.deepEqual(back.data.areaOfInterestFiles, []);
  assert.equal(back.step, 1, 'an out-of-range step falls back to the first step');
});

// ── upload planning ─────────────────────────────────────────────────────────
import { newUuid, planUpload, contentTypeFor } from './inquiryForm.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

test('newUuid returns a valid v4 UUID, with or without crypto.randomUUID', () => {
  const re = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
  assert.match(newUuid(), re);
  assert.match(newUuid({ getRandomValues: (b) => { b.fill(255); return b; } }), re);
  assert.notEqual(newUuid(), newUuid());
});

test('stored name is "<random uuid>-<safe original name>", so the permanent link cannot be guessed', () => {
  const id = '0442faad-b932-4b8d-a6e7-d2d102e494de';
  const p = planUpload(file('Area of Interest (v2).kml'), id);
  assert.equal(p.path, `${id}-Area_of_Interest_v2_.kml`);
  assert.equal(p.name, 'Area of Interest (v2).kml', 'the original name is kept for display');
  assert.match(p.path.slice(0, 36), UUID_RE);
  assert.notEqual(planUpload(file('a.kmz')).path, planUpload(file('a.kmz')).path, 'every upload gets a fresh uuid');
});

test('stored names are always safe: no slashes, no path tricks, never empty, lower-case extension', () => {
  const id = '0442faad-b932-4b8d-a6e7-d2d102e494de';
  for (const [input, expected] of [
    ['../../evil.kmz', `${id}-_.._evil.kmz`],
    ['.hidden.zip', `${id}-hidden.zip`],
    ['BOUNDARY.KML', `${id}-BOUNDARY.kml`],
    ['a/b\\c.kmz', `${id}-a_b_c.kmz`],
  ]) {
    const p = planUpload(file(input), id);
    assert.equal(p.path, expected, input);
    assert.ok(!p.path.includes('/') && !p.path.includes('\\'));
  }
  assert.match(planUpload(file('é漢字.kmz'), id).path, /^[0-9a-f-]{36}-[A-Za-z0-9._-]+\.kmz$/, 'accents and non-Latin characters are made safe');
  assert.ok(planUpload(file('x'.repeat(400) + '.zip'), id).path.length <= 36 + 1 + 120 + 4);
});

test('the stored name satisfies the same pattern the database enforces', () => {
  const dbPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-[A-Za-z0-9._-]{1,150}\.(kmz|kml|zip)$/i;
  for (const name of ['Area.kmz', 'my file (1).KML', '../x.zip', '漢字.kmz']) assert.match(planUpload(file(name)).path, dbPattern, name);
});

test('content types: KML, KMZ and ZIP are known; a browser-supplied type wins', () => {
  assert.equal(contentTypeFor('a.kml'), 'application/vnd.google-earth.kml+xml');
  assert.equal(contentTypeFor('a.KMZ'), 'application/vnd.google-earth.kmz');
  assert.equal(contentTypeFor('a.zip'), 'application/zip');
  assert.equal(contentTypeFor('a.xyz'), 'application/octet-stream');
  assert.equal(planUpload({ name: 'x.kml', size: 1, type: 'text/xml' }, 'u').contentType, 'text/xml');
});
