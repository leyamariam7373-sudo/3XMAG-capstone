// Contact.render.test.mjs: renders the REAL consultation form, step by step, on the server.
//
// It builds src/pages/Contact.jsx into a temporary server bundle, restores a saved draft for each step (the form reads its draft from
// localStorage), and checks the HTML: the tracker, the right fields on the right step, the file dropbox, the buttons.
// This catches broken markup and undefined variables without a browser. It cannot click, so clicking through the
// form in a real browser is still worth doing once.
//
// Run from the project root: npm run test:form

import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToString } from 'react-dom/server';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';
import { serializeDraft, DRAFT_KEY, STEPS, FILE_RULES } from '../lib/inquiryForm.js';

const OUT = path.resolve('node_modules/.cache/render-check'); // inside the project so Node finds the one shared React
let Contact;
let AppContext;

before(async () => {
  // Build the form into a temporary server bundle (React stays external, so the test and the form share one copy).
  await build({
    logLevel: 'silent', publicDir: false,
    build: {
      ssr: true, outDir: OUT, emptyOutDir: true, minify: false,
      rollupOptions: {
        input: { contact: 'src/pages/Contact.jsx', appcontext: 'src/context/AppContext.jsx' },
        output: { format: 'esm', entryFileNames: '[name].mjs', chunkFileNames: '[name]-[hash].mjs' },
      },
    },
  });
  Contact = (await import(pathToFileURL(path.join(OUT, 'contact.mjs')).href)).default;
  AppContext = (await import(pathToFileURL(path.join(OUT, 'appcontext.mjs')).href)).AppContext;
});
after(() => { fs.rmSync(OUT, { recursive: true, force: true }); });

const answers = {
  name: 'Dr. Sarah Chen', email: 'sarah@example.com', phone: '', preferredContactMethod: 'Email',
  organization: 'Aurora', companyDomain: '', jobTitle: '', industry: 'Mining & Critical Minerals',
  projectLocation: 'Sudbury, ON', projectType: 'Aeromagnetic survey', timeline: 'Flexible', budgetRange: 'Not yet defined',
  servicesOfInterest: ['UAV Aeromagnetics'], comments: '',
};

/** Render the form as if the visitor had reached `step` (restored from a saved draft). */
function renderAt(step, draft = answers) {
  const saved = serializeDraft(draft, step);
  globalThis.window = {
    localStorage: { getItem: (k) => (k === DRAFT_KEY ? saved : null), setItem() {}, removeItem() {} },
    location: { pathname: '/contact', search: '' },
  };
  try {
    return renderToString(
      React.createElement(AppContext.Provider, { value: { addInquiry: async () => ({ success: true }), navigateTo() {} } }, React.createElement(Contact)),
    );
  } finally { delete globalThis.window; }
}

const has = (html, text) => assert.ok(html.includes(text), `expected the page to contain: ${text}`);
const lacks = (html, text) => assert.ok(!html.includes(text), `expected the page NOT to contain: ${text}`);

test('the first step renders with no saved draft', async () => {
  globalThis.window = { localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, location: { pathname: '/contact', search: '' } };
  const html = renderToString(React.createElement(AppContext.Provider, { value: { addInquiry: async () => ({}) } }, React.createElement(Contact)));
  delete globalThis.window;
  has(html, 'Step 1 of 5');
  has(html, 'Full Name');
  lacks(html, 'We restored the answers');
});

test('the tracker shows five professionally named steps and the current position', () => {
  for (const s of STEPS) {
    const html = renderAt(s.num);
    has(html, `Step ${s.num} of 5`);
    has(html, `aria-valuenow="${s.num}"`);
    has(html, 'role="progressbar"');
    for (const other of STEPS) has(html, `>${other.label}<`);
    has(html, s.title);
    has(html, 'aria-current="step"');
  }
  assert.deepEqual(STEPS.map((s) => s.label), ['Contact', 'Organization', 'Project Scope', 'Requirements', 'Additional']);
});

test('step 1 Contact: name, email, phone, preferred contact method only', () => {
  const html = renderAt(1);
  for (const t of ['Full Name', 'Work Email', 'Phone Number', 'Preferred Contact Method']) has(html, t);
  for (const n of ['name', 'email', 'phone', 'preferredContactMethod']) has(html, `name="${n}"`);
  lacks(html, 'name="organization"');
  lacks(html, 'General Location');
});

test('step 2 Organization: organization, website, job title, industry', () => {
  const html = renderAt(2);
  for (const t of ['Organisation', 'Company Website', 'Job Title', 'Industry']) has(html, t);
  for (const n of ['organization', 'companyDomain', 'jobTitle', 'industry']) has(html, `name="${n}"`);
  lacks(html, 'Full Name');
});

test('step 3 Project Scope: location, type, timeline, budget AND the file dropbox', () => {
  const html = renderAt(3);
  for (const t of ['Project Objective', 'General Location', 'Desired Timeline', 'Budget, if known']) has(html, t);
  for (const n of ['projectLocation', 'projectType', 'timeline', 'budgetRange']) has(html, `name="${n}"`);
  // the dropbox
  has(html, 'Area-of-Interest File');
  has(html, 'Drag and drop your file here');
  for (const t of ['KMZ', 'KML', 'ZIP', 'shapefile']) has(html, t);
  has(html, 'type="file"');
  lacks(html, ' multiple');
  has(html, 'accept=".kmz,.kml,.zip"');
  assert.deepEqual(FILE_RULES.extensions, ['.kmz', '.kml', '.zip']);
  assert.equal(FILE_RULES.maxFiles, 1);
  has(html, 'role="button"');
});

test('step 4 Requirements: services of interest only', () => {
  const html = renderAt(4);
  has(html, 'Services of Interest');
  for (const srv of ['UAV magnetometry', 'Survey design and feasibility', 'Geophysical processing and GIS', 'Technical interpretation', 'Complementary methods', 'Research and development']) has(html, srv);
  lacks(html, 'Existing Datasets');
  lacks(html, 'Drag and drop your file here');
});

test('step 5 Additional: message and the optional marketing choice, then Submit', () => {
  const html = renderAt(5);
  has(html, 'name="comments"');
  has(html, 'name="marketingConsent"');
  has(html, 'does not subscribe you to marketing');
  has(html, 'Send project enquiry');
  lacks(html, 'Continue');
});

test('navigation: Back everywhere except step 1; Continue until the last step', () => {
  for (const s of STEPS) {
    const html = renderAt(s.num);
    if (s.num === 1) lacks(html, '> Back<'); else has(html, 'Back');
    if (s.num < 5) has(html, 'Continue'); else has(html, 'Send project enquiry');
  }
});

test('going back never loses anything: earlier answers are still in the form', () => {
  const html = renderAt(1);
  has(html, 'value="Dr. Sarah Chen"');
  has(html, 'value="sarah@example.com"');
  const org = renderAt(2);
  has(org, 'value="Aurora"');
  const scope = renderAt(3);
  has(scope, 'value="Sudbury, ON"');
  has(scope, 'value="Aeromagnetic survey"');
});

test('a restored draft says so and offers to start over; consent is never pre-ticked', () => {
  const html = renderAt(5, { ...answers, marketingConsent: true });
  has(html, 'We restored the answers you saved on this device');
  has(html, 'Start over');
  assert.ok(!/name="marketingConsent"[^>]*checked/.test(html), 'consent must be given freshly');
});

test('every field on your list is on the form somewhere', () => {
  const all = [1, 2, 3, 4, 5].map((n) => renderAt(n)).join('\n');
  const wanted = {
    Name: 'name="name"', Organization: 'name="organization"', Industry: 'name="industry"',
    'Project location': 'name="projectLocation"', 'Project type': 'name="projectType"', Timeline: 'name="timeline"',
    'Budget range': 'name="budgetRange"', 'Services of interest': 'Services of Interest',
    'Contact information': 'name="email"', 'File dropbox': 'Drag and drop your file here',
  };
  for (const [what, marker] of Object.entries(wanted)) assert.ok(all.includes(marker), `${what} is missing from the form`);
});
