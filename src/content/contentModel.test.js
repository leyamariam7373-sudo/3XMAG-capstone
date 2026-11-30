// Rules of the website content: the registry, drafts / publishing, merging with the database. Run: npm run test:content
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { FIELD_LIST, FIELDS, IMAGE_FIELDS, GALLERY_FILTERS, EDITOR_SECTIONS, GLOBAL_GROUPS } from './siteContentSchema.js';
import {
  buildInitialContent, getItem, setDraft, setAlt, discardDraft, listChanges, changedContent, markPublished,
  mergeRemote, toStored, fromStored, importLegacyDrafts, readValue, readAlt,
} from './contentModel.js';

const REQUIRED_IMAGES = [
  'header.brand_logo_light', 'header.brand_logo_dark', 'home.hero.bg_image',
  'methods.uav_mag.photo',
  'industries.mining.photo', 'industries.defense.photo', 'industries.env.photo', 'industries.collab.photo',
  'hardware.drone.photo_main', 'hardware.drone.photo_frame', 'hardware.drone.photo_sensor', 'hardware.drone.photo_avionics',
  'about.feature_photo', 'about.sensor_photo', 'about.team1_photo', 'about.team2_photo', 'about.team3_photo',
  'map.reference_photo', 'wizard.banner_photo', 'footer.secondary_logo', 'footer.cert_badge', 'footer.partner_badge',
];

test('every required image is registered, in the initial content, and in a gallery filter', () => {
  const content = buildInitialContent();
  const filters = new Set(GALLERY_FILTERS.map((f) => f.id));
  for (const key of REQUIRED_IMAGES) {
    assert.equal(FIELDS[key]?.type, 'image', `${key} is not a registered image`);
    assert.ok(getItem(content, key), `${key} missing from the initial content`);
    assert.ok(filters.has(FIELDS[key].gallery), `${key} has no gallery filter`);
    assert.ok(FIELDS[key].alt, `${key} has no default alt text`);
    assert.ok(FIELDS[key].hint, `${key} has no size hint`);
  }
  for (const f of IMAGE_FIELDS) assert.ok(filters.has(f.gallery), f.key);
});

test('keys are unique and each field has exactly one place in the editor', () => {
  const keys = FIELD_LIST.map((f) => f.key);
  assert.equal(new Set(keys).size, keys.length);
  const inEditor = [...EDITOR_SECTIONS.flatMap((s) => s.tabs.flatMap((t) => t.fields)), ...GLOBAL_GROUPS.flatMap((g) => g.fields)];
  assert.equal(inEditor.length, keys.length);
  for (const f of FIELD_LIST) assert.ok(['text', 'richtext', 'image'].includes(f.type), `${f.key}: the database only accepts text/richtext/image`);
});

test('every default image exists in public/', () => {
  for (const f of IMAGE_FIELDS) if (f.def) assert.ok(fs.existsSync(`public${f.def}`), `${f.key}: public${f.def} is missing`);
});

test('a draft is visible in preview only until it is published', () => {
  let c = buildInitialContent();
  c = setDraft(c, 'home.hero.title', 'New headline');
  assert.equal(readValue(c, 'home.hero.title', 'draft'), 'New headline');
  assert.equal(readValue(c, 'home.hero.title', 'published'), FIELDS['home.hero.title'].def);
  assert.equal(listChanges(c).length, 1);
  c = markPublished(c, changedContent(c));
  assert.equal(readValue(c, 'home.hero.title', 'published'), 'New headline');
  assert.equal(listChanges(c).length, 0);
});

test('an alt-text change counts as a change and publishes', () => {
  let c = setAlt(buildInitialContent(), 'home.hero.bg_image', 'Drone at dawn');
  assert.equal(listChanges(c).length, 1);
  assert.equal(readAlt(c, 'home.hero.bg_image', 'published'), FIELDS['home.hero.bg_image'].alt);
  assert.equal(changedContent(c).hero['home.hero.bg_image'].alt, 'Drone at dawn');
  c = markPublished(c, changedContent(c));
  assert.equal(readAlt(c, 'home.hero.bg_image', 'published'), 'Drone at dawn');
  assert.equal(listChanges(c).length, 0);
});

test('only changed items are published, and an edit made during publishing is not lost', () => {
  let c = setDraft(buildInitialContent(), 'footer.email', 'a@example.com');
  const sent = changedContent(c);
  assert.deepEqual(Object.keys(sent), ['footer']);
  assert.deepEqual(Object.keys(sent.footer), ['footer.email']);
  c = setDraft(c, 'footer.email', 'b@example.com');
  c = markPublished(c, sent);
  assert.equal(readValue(c, 'footer.email', 'published'), 'a@example.com');
  assert.equal(readValue(c, 'footer.email', 'draft'), 'b@example.com');
  assert.equal(listChanges(c).length, 1);
});

test('discard returns to the published value', () => {
  let c = setAlt(setDraft(buildInitialContent(), 'about.feature_photo', 'data:image/png;base64,AA'), 'about.feature_photo', 'x');
  c = discardDraft(c, 'about.feature_photo');
  assert.equal(listChanges(c).length, 0);
});

test('empty values fall back to the default; optional slots stay empty', () => {
  const c = setDraft(buildInitialContent(), 'home.hero.title', '');
  assert.equal(readValue(c, 'home.hero.title', 'draft'), FIELDS['home.hero.title'].def);
  assert.equal(readValue(c, 'header.brand_logo_light', 'published'), '');
  assert.equal(readValue(null, 'home.hero.bg_image'), '/hero-bg.png');
  assert.equal(readValue(c, 'no.such.key'), '');
});

test('database rows replace published values, keep unpublished local edits and keep unknown keys out', () => {
  let local = setDraft(buildInitialContent(), 'footer.phone', 'my unsaved edit');
  const merged = mergeRemote(local, {
    footer: {
      'footer.phone': { draft: '111', published: '111' },
      'footer.email': { draft: 'db@example.com', published: 'db@example.com' },
      'footer.retired': { draft: 'x', published: 'x' },
    },
  });
  assert.equal(readValue(merged, 'footer.phone', 'draft'), 'my unsaved edit');
  assert.equal(readValue(merged, 'footer.phone', 'published'), '111');
  assert.equal(readValue(merged, 'footer.email', 'draft'), 'db@example.com');
  assert.equal(merged.footer['footer.retired'], undefined);
  // a partial database section does not wipe the other fields in it
  assert.equal(readValue(merged, 'footer.address'), FIELDS['footer.address'].def);
});

test('a database row without alt text keeps the default alt', () => {
  const merged = mergeRemote(buildInitialContent(), { hero: { 'home.hero.bg_image': { draft: '/x.png', published: '/x.png', alt: '' } } });
  assert.equal(readAlt(merged, 'home.hero.bg_image'), FIELDS['home.hero.bg_image'].alt);
  assert.equal(listChanges(merged).length, 0);
});

test('device storage keeps only what differs, and restores it', () => {
  assert.deepEqual(toStored(buildInitialContent()), {});
  const c = setDraft(buildInitialContent(), 'map.headline', 'Where we fly');
  const stored = toStored(c);
  assert.deepEqual(Object.keys(stored), ['map.headline']);
  assert.equal(readValue(fromStored(JSON.parse(JSON.stringify(stored))), 'map.headline', 'draft'), 'Where we fly');
});

test('unpublished drafts from the previous editor are carried over, including renamed photo keys', () => {
  const c = importLegacyDrafts(buildInitialContent(), {
    methods: { 'methods.mag.photo': { draft: 'data:image/png;base64,AA', published: '/sector-mining.png' } },
    footer: { 'footer.email': { draft: 'same@example.com', published: 'same@example.com' } },
  });
  assert.equal(readValue(c, 'methods.uav_mag.photo', 'draft'), 'data:image/png;base64,AA');
  assert.equal(readValue(c, 'footer.email', 'draft'), FIELDS['footer.email'].def);
});

// Website copy review: claims and placeholder content that must not come back.
test('no prohibited claims or placeholder content in the default copy', () => {
  const copy = FIELD_LIST.filter((f) => !f.key.startsWith('hardware.chapter.')).map((f) => `${f.def} ${f.alt || ''} ${f.suggestion || ''}`).join('\n');
  for (const pattern of [/drone services/i, /sub-?nanotesla/i, /drill-ready/i, /lidar/i, /radiometr/i, /thermal leak|thermal anomal/i, /forestry/i, /carbon (audit|offset)/i,
    /quantum/i, /revolutionary|unprecedented|guaranteed/i, /Elena Rostova|Marcus Vance/i, /Invest Ottawa/i, /Transport Canada/i, /555-0/, /contact@3xmag/i, /3XMAG-X6/, /\bDefense\b/]) {
    assert.doesNotMatch(copy, pattern);
  }
  assert.deepEqual(['mining', 'defense', 'env'].map((s) => FIELDS[`industries.${s}.nav_label`].def), ['Mining & Energy', 'Defence', 'Environmental Monitoring']);
});

test('the editor holds no default values: empty until saved, and clearing stays empty', () => {
  let c = buildInitialContent();
  for (const f of FIELD_LIST) {
    const item = getItem(c, f.key);
    assert.equal(item.draft, '', f.key);
    assert.equal(item.published, '', f.key);
    if (f.type === 'image') assert.equal(item.alt, '', f.key);
  }
  assert.equal(readValue(c, 'home.hero.title', 'editor'), '');
  assert.equal(readValue(c, 'home.hero.title'), FIELDS['home.hero.title'].def, 'visitors still see the built-in text');
  c = setDraft(c, 'home.hero.title', 'Typed');
  c = setDraft(c, 'home.hero.title', '');
  assert.equal(readValue(c, 'home.hero.title', 'editor'), '');
  const merged = mergeRemote(buildInitialContent(), { hero: { 'home.hero.bg_image': { draft: '/x.png', published: '/x.png', alt: '' } } });
  assert.equal(getItem(merged, 'home.hero.bg_image').alt, '', 'a missing alt text is not filled in');
});

test('the reference copy is exact', () => {
  assert.equal(FIELDS['home.hero.title'].def, 'Geophysical intelligence for informed subsurface decisions.');
  assert.equal(FIELDS['home.hero.badge_autonomy'].def, 'AUTONOMOUS UAV GEOPHYSICS');
  assert.equal(FIELDS['home.hero.badge_est'].def, 'EST. 2018');
  assert.equal(FIELDS['home.problem' in FIELDS ? 'home.problem' : 'methods.overview.heading'].def, 'Know more before committing resources.');
  assert.equal(FIELDS['footer.email'].def, 'pablo@3xmag.ca');
  assert.equal(FIELDS['footer.phone'].def, '', 'the 555 placeholder number is not published');
});
