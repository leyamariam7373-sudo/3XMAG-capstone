// Renders the REAL public pages on the server with a unique marker in every content field, then checks each marker
// appears. A field that the editor offers but the website never shows fails here. Also checks that visitors never see
// drafts. Server rendering cannot click, so text that only appears after a click is listed in AFTER_INTERACTION.
// Run: npm run test:content

import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToString } from 'react-dom/server';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';
import { FIELD_LIST, FIELDS, CHAPTER_IDS, TIMELINE_COUNT } from './siteContentSchema.js';
import { buildInitialContent, setDraft } from './contentModel.js';
import { SAMPLE_PROJECTS, SAMPLE_PUBLIC_CASE_STUDIES } from './sampleRecords.js';
import { serializeDraft, DRAFT_KEY, emptyForm } from '../lib/inquiryForm.js';

const OUT = path.resolve('node_modules/.cache/content-render-check');
const ENTRIES = {
  appcontext: 'src/context/AppContext.jsx', navbar: 'src/components/Navbar.jsx', footer: 'src/components/Footer.jsx',
  home: 'src/pages/Home.jsx', about: 'src/pages/About.jsx', client: 'src/pages/ClientPage.jsx', methods: 'src/pages/Methods.jsx',
  procedures: 'src/pages/Procedures.jsx', cases: 'src/pages/CaseStudies.jsx', contact: 'src/pages/Contact.jsx', category: 'src/context/CategoryContext.jsx',
};
const mod = {};

before(async () => {
  await build({
    logLevel: 'silent', publicDir: false,
    build: {
      ssr: true, outDir: OUT, emptyOutDir: true, minify: false,
      rollupOptions: { input: ENTRIES, output: { format: 'esm', entryFileNames: '[name].mjs', chunkFileNames: '[name]-[hash].mjs' } },
    },
  });
  for (const name of Object.keys(ENTRIES)) mod[name] = await import(pathToFileURL(path.join(OUT, `${name}.mjs`)).href);
});
after(() => { fs.rmSync(OUT, { recursive: true, force: true }); });

const marker = (f) => {
  if (f.type === 'image') return `/m/${f.key}~`;
  return f.key.endsWith('_url') ? `https://m.example/§${f.key}§` : `§${f.key}§`; // link fields must look like links
};
const markedContent = (except = []) => FIELD_LIST.reduce(
  (c, f) => (except.includes(f.key) ? c : setDraft(c, f.key, marker(f))), buildInitialContent(),
);

function render(page, options) {
  const { content, isPreview = true, route = 'home', method = 'method-uav-mag', step = 1 } = options;
  const saved = serializeDraft({ ...emptyForm(), name: 'Sample' }, step);
  globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  globalThis.window = {
    localStorage: { getItem: (k) => (k === DRAFT_KEY ? saved : null), setItem() {}, removeItem() {} },
    location: { pathname: '/', search: '' },
  };
  try {
    const value = {
      liveSiteContent: content, isPreview, currentRoute: route, selectedMethod: method, setSelectedMethod() {},
      navigateTo() {}, openCaseStudy() {}, addInquiry: async () => ({}), mapCategoryFilter: 'all', setMapCategoryFilter() {},
      publicProjects: SAMPLE_PROJECTS, publicCaseStudies: SAMPLE_PUBLIC_CASE_STUDIES, caseStudiesStatus: 'ok', caseSlug: options.caseSlug || '',
    };
    const element = React.createElement(mod[page].default);
    const wrapped = mod.category.CategoryProvider ? React.createElement(mod.category.CategoryProvider, null, element) : element;
    return renderToString(React.createElement(mod.appcontext.AppContext.Provider, { value }, wrapped));
  } finally { delete globalThis.window; delete globalThis.localStorage; }
}

function wholeSite(options) {
  return [
    render('navbar', options), render('footer', options), render('home', options), render('about', options),
    ...['mining', 'defense', 'env'].map((id) => render('client', { ...options, route: `client-${id}` })),
    ...['method-uav-mag', 'method-lidar', 'method-radiometrics'].map((method) => render('methods', { ...options, method })),
    render('procedures', options),
    render('cases', options), render('cases', { ...options, caseSlug: SAMPLE_PUBLIC_CASE_STUDIES[0].slug }),
    ...[1, 2, 3, 4].map((step) => render('contact', { ...options, step })),
  ].join('\n');
}

// Only visible after a click, on submit, on a failed 3D load, or in <head>. Each must still be read by the code.
const AFTER_INTERACTION = new Set([
  'header.cta_mobile', // mobile menu
  ...['mining', 'defense', 'env'].map((s) => `industries.${s}.nav_label`), // dropdown
  'wizard.success_title', 'wizard.success_message', // after submitting
  ...CHAPTER_IDS.flatMap((id) => ['eyebrow', 'title', 'description', 'insight', 'next'].map((p) => `hardware.chapter.${id}_${p}`)),
  'hardware.viewer.fallback_hero', 'hardware.viewer.fallback_surface', 'hardware.viewer.fallback_payload',
  'hardware.viewer.fallback_response', 'hardware.viewer.fallback_targets', 'hardware.viewer.fallback_interpretation', // shown on their own steps
  ...Array.from({ length: TIMELINE_COUNT }, (_, i) => ['status', 'summary', 'team', 'client', 'outputs'].map((p) => `procedures.step${i + 1}_${p}`)).flat(),
  ...FIELD_LIST.filter((f) => f.key.startsWith('seo.')).map((f) => f.key), // document <head>
  ...FIELD_LIST.filter((f) => f.later).map((f) => f.key), // a form step, a message, an open window
]);
// Replaced by an uploaded logo, so checked in a second render without the logos.
const WORDMARKS = ['header.brand_name', 'footer.brand'];
// Never printed: it only decides the order the team is shown in.
const NOT_PRINTED = ['about.team_order'];

test('every editable field is shown somewhere on the website', () => {
  const html = wholeSite({ content: markedContent() });
  const wordmarks = wholeSite({ content: markedContent(['header.brand_logo_light', 'header.brand_name']) });
  const missing = FIELD_LIST.filter((f) => !AFTER_INTERACTION.has(f.key) && !WORDMARKS.includes(f.key) && !NOT_PRINTED.includes(f.key))
    .filter((f) => !html.includes(marker(f))).map((f) => f.key);
  assert.deepEqual(missing, []);
  assert.ok(wordmarks.includes(marker(FIELDS['footer.brand'])), 'footer wordmark');
  assert.ok(wordmarks.includes('class="logo-mark">3X<'), 'navbar wordmark comes from header.brand_name');
});

test('fields that only appear after an interaction are still read by the website code', () => {
  const sources = [
    'src/components/Navbar.jsx', 'src/components/DroneModel3D.jsx', 'src/components/InquiryForm.jsx',
    'src/components/TimelineVisualizer.jsx', 'src/components/Seo.jsx',
  ].map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  for (const needle of [
    'header.cta_mobile', '.nav_label', 'wizard.success_title', 'wizard.success_message',
    '_eyebrow`', '_title`', '_description`', '_insight`', '_next`', 'FALLBACK_KEYS', "k('status')", "k('summary')", "k('team')", "k('client')", '_outputs`',
    'seo.${known}.title', 'seo.${known}.description',
  ]) assert.ok(sources.includes(needle), `not read anywhere: ${needle}`);
});

test('a first-time visitor sees the original site, with empty optional slots hidden', () => {
  const html = wholeSite({ content: buildInitialContent(), isPreview: false });
  for (const text of ['informed subsurface','Decision-ready delivery', 'Project Map', 'Mer Bleue: UAV magnetic anomaly pilot', 'Pablo Arzate', 'What do you need to understand about your site?', 'pablo@3xmag.ca', '/industry-env-forest.png']) {
    assert.ok(html.includes(text), text);
  }
  for (const cls of ['nav-logo-img', 'footer-badges', 'drone-photos', 'drone-specs', 'map-reference', 'wizard-banner', 'Elena Rostova', 'Marcus Vance', 'Phone:']) {
    assert.ok(!html.includes(cls), `should be hidden until filled in: ${cls}`);
  }
  assert.ok(!html.includes('src=""'), 'no empty images');
});

test('visitors never see unpublished drafts', () => {
  assert.ok(!wholeSite({ content: markedContent(), isPreview: false }).includes('§'));
  assert.ok(!wholeSite({ content: markedContent(), isPreview: false }).includes('/m/'));
});
