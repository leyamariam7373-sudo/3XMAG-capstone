// contract.test.js: keeps the "easy to move to another platform" promise true.
//
//   1. Every backend folder provides every function in the contract (backends/README.md).
//   2. The repositories / facades only call functions that are in the contract.
//   3. Nothing outside src/lib/backends talks to Supabase (or any provider SDK) directly.
//
// Run: npm run test:arch   (static source checks: no network, no browser, no Supabase needed)

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.resolve(here, '..', '..');

// The contract: module name -> exported names every backend must provide.
const CONTRACT = {
  projects: ['getProjects', 'getPublishedProjects', 'saveProject', 'publishProject', 'setProjectStatus', 'deleteProject'],
  caseStudies: ['getCaseStudies', 'getPublishedCaseStudies', 'saveCaseStudy', 'publishCaseStudy', 'setCaseStudyStatus', 'deleteCaseStudy'],
  categories: ['getCategories', 'saveCategory', 'setCategoryColor'],
  content: ['getSiteContent', 'publishSiteContent'],
  storage: ['STORAGE_BUCKETS', 'uploadFile', 'getFileUrl'],
  inquiries: ['add'],
  health: ['getInquirySyncHealth'],
  changeFeed: ['subscribeToWebsiteChanges'],
  auth: ['authAvailable', 'signInWithPassword', 'signOut', 'getCurrentUser', 'onAuthChange'],
};

const read = (p) => fs.readFileSync(p, 'utf8');
const exportsOf = (file) =>
  new Set([...read(file).matchAll(/^export\s+(?:async\s+)?(?:const|function|let)\s+([A-Za-z0-9_]+)/gm)].map((m) => m[1]));

const backendFolders = fs.readdirSync(here, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(js|jsx)$/.test(e.name)) out.push(p);
  }
  return out;
}

test('there is at least one backend folder', () => {
  assert.ok(backendFolders.length >= 1);
});

for (const folder of backendFolders) {
  test(`backend "${folder}" provides every function in the contract`, () => {
    for (const [mod, names] of Object.entries(CONTRACT)) {
      const file = path.join(here, folder, `${mod}.js`);
      assert.ok(fs.existsSync(file), `${folder}/${mod}.js is missing`);
      const have = exportsOf(file);
      for (const n of names) assert.ok(have.has(n), `${folder}/${mod}.js must export ${n}`);
    }
  });
}

test('backends/index.js wires every contract module', () => {
  const idx = read(path.join(here, 'index.js'));
  for (const mod of Object.keys(CONTRACT)) {
    assert.match(idx, new RegExp(`import \\* as ${mod} from '\\./[a-z]+/${mod}\\.js'`), `index.js must import ${mod}`);
  }
  assert.match(idx, /export const backend = \{[^}]*\}/);
});

test('repositories and facades only call functions that exist in the contract', () => {
  const files = [
    ...fs.readdirSync(path.join(srcDir, 'lib', 'repositories')).map((f) => path.join(srcDir, 'lib', 'repositories', f)),
    path.join(srcDir, 'lib', 'auth.js'),
  ];
  for (const f of files) {
    for (const m of read(f).matchAll(/backend\.([A-Za-z]+)\.([A-Za-z0-9_]+)/g)) {
      const [, mod, fn] = m;
      assert.ok(CONTRACT[mod], `${path.basename(f)} uses unknown backend module "${mod}"`);
      assert.ok(CONTRACT[mod].includes(fn), `${path.basename(f)} calls backend.${mod}.${fn}, which is not in the contract`);
    }
  }
});

test('nothing outside src/lib/backends (and the client file) talks to Supabase directly', () => {
  const allowed = (p) => p.includes(`${path.sep}lib${path.sep}backends${path.sep}`) || p.endsWith(`${path.sep}lib${path.sep}supabase.js`);
  const offenders = [];
  for (const f of walk(srcDir)) {
    if (allowed(f) || f.endsWith('.test.js')) continue;
    const text = read(f);
    if (/@supabase\/supabase-js/.test(text) || /from\s+['"][./]*(?:lib\/)?supabase(?:\.js)?['"]/.test(text) || /supabase\.(from|auth|storage|rpc|channel|functions)\b/.test(text)) {
      offenders.push(path.relative(srcDir, f));
    }
  }
  assert.deepEqual(offenders, [], `these files must go through a repository instead: ${offenders.join(', ')}`);
});

test('only backends/index.js imports provider folders; components never import backends directly', () => {
  const offenders = [];
  for (const f of walk(srcDir)) {
    const rel = path.relative(srcDir, f).split(path.sep).join('/');
    const inLib = rel.startsWith('lib/');
    if (!inLib && /from\s+['"][./]*lib\/backends/.test(read(f))) offenders.push(rel);
  }
  assert.deepEqual(offenders, [], `import a repository, not a backend: ${offenders.join(', ')}`);
});
