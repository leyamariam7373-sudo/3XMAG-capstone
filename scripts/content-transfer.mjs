// scripts/content-transfer.mjs: move the website's content to another Supabase project (client handover,
// staging copy, backup / restore).
//
//   node scripts/content-transfer.mjs export [--out <folder>]
//   node scripts/content-transfer.mjs import <folder> [--apply]
//
// EXPORT reads the SOURCE project and writes a folder containing data.json plus the site-images files.
//   SOURCE_SUPABASE_URL                 e.g. https://old-ref.supabase.co  (falls back to SUPABASE_URL / .env)
//   SOURCE_SUPABASE_SERVICE_ROLE_KEY    the source "service_role" / secret key (falls back to SUPABASE_SERVICE_ROLE_KEY)
//
// IMPORT writes into the TARGET project. It is a DRY RUN unless you pass --apply, and asks you to type the target host to confirm.
//   TARGET_SUPABASE_URL                 the new project's URL           (no fallback, on purpose, to prevent mix-ups)
//   TARGET_SUPABASE_SERVICE_ROLE_KEY    the new project's service key
//
// Moves: project_categories, map_projects (map entries), website_content (text AND images, which are stored inline), website_content_history,
//        files in the site-images bucket.   Never moves: contact_inquiries, erasure log, admin users.
// Import only inserts or updates by id; it never deletes anything in the target. Storage URLs inside the content are
// rewritten from the old project's address to the new one. The export folder holds private admin notes: keep it private
// (it is git-ignored). Keys are read from the environment only and never printed or saved.

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import {
  createClient, exportAll, importAll, planImport, validateExport, summarise, TABLES,
} from './lib/content-transfer.mjs';

function envFromFile() {
  try {
    return Object.fromEntries(
      fs.readFileSync('.env', 'utf8').split(/\r?\n/)
        .filter((l) => l.includes('=') && !l.trim().startsWith('#'))
        .map((l) => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')]; }),
    );
  } catch { return {}; }
}
const file = envFromFile();
const [cmd, ...rest] = process.argv.slice(2);
const flag = (name) => rest.includes(name);
const valueOf = (name) => { const i = rest.indexOf(name); return i >= 0 ? rest[i + 1] : undefined; };

const fail = (msg) => { console.error(msg); process.exit(1); };
const ask = (q) => new Promise((resolve) => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  rl.question(q, (a) => { rl.close(); resolve(a.trim()); });
});

async function doExport() {
  const url = process.env.SOURCE_SUPABASE_URL || process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || file.VITE_SUPABASE_URL;
  const key = process.env.SOURCE_SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) fail('Set SOURCE_SUPABASE_URL (or VITE_SUPABASE_URL in .env) and SOURCE_SUPABASE_SERVICE_ROLE_KEY. See the header of this file.');

  const client = createClient({ url, key });
  console.log(`Exporting from ${new URL(client.base).host} ...`);
  const { data, fileBytes } = await exportAll(client);

  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
  const out = path.resolve(valueOf('--out') || path.join('content-export', stamp));
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'data.json'), JSON.stringify(data, null, 2));
  for (const [rel, bytes] of fileBytes) {
    const target = path.join(out, 'files', ...rel.split('/'));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, bytes);
  }
  const s = summarise(data);
  console.log(`\nExported to ${out}`);
  for (const t of TABLES) console.log(`  ${t.name.padEnd(18)} ${s[t.name]}`);
  console.log(`  ${'files'.padEnd(18)} ${s.files}`);
  console.log('\nKeep this folder private (it contains admin-only notes). Inquiries are NOT included by design.');
}

async function doImport() {
  const dir = rest.find((a) => !a.startsWith('--'));
  if (!dir) fail('Usage: node scripts/content-transfer.mjs import <folder> [--apply]');
  const url = process.env.TARGET_SUPABASE_URL;
  const key = process.env.TARGET_SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) fail('Set TARGET_SUPABASE_URL and TARGET_SUPABASE_SERVICE_ROLE_KEY (the NEW project). See the header of this file.');

  let data;
  try { data = JSON.parse(fs.readFileSync(path.join(dir, 'data.json'), 'utf8')); } catch { fail(`Could not read ${path.join(dir, 'data.json')}`); }
  const check = validateExport(data);
  check.warnings.forEach((w) => console.log(`WARN  ${w}`));
  if (!check.ok) fail(`The export is not valid:\n  - ${check.errors.join('\n  - ')}`);

  const client = createClient({ url, key });
  const plan = planImport(data, client.origin);
  console.log(`\nImport plan: ${new URL(plan.from).host}  ->  ${new URL(plan.to).host}`);
  for (const t of TABLES) console.log(`  ${t.name.padEnd(18)} ${plan[t.name]} row(s) to insert or update`);
  console.log(`  ${'files'.padEnd(18)} ${plan.files} to upload`);
  if (plan.rewritesStorageUrls) console.log(`  storage links      ${plan.storageReferences} will be rewritten to the new project's address`);
  if (plan.from === plan.to) console.log('NOTE  source and target are the SAME project (restoring a backup).');
  console.log('Nothing in the target is ever deleted.');

  if (!flag('--apply')) { console.log('\nDRY RUN: nothing was written. Add --apply to import.'); return; }

  const typed = await ask(`\nType the target host (${new URL(client.base).host}) to confirm the import: `);
  if (typed !== new URL(client.base).host) fail('Cancelled: the host did not match. Nothing was written.');

  const getBytes = (f) => fs.readFileSync(path.join(dir, 'files', ...f.bucket.split('/'), ...f.path.split('/')));
  const { after } = await importAll(client, data, getBytes, { onProgress: (m) => console.log(`  ${m}`) });

  console.log('\nVerification (target row counts must be at least the exported counts):');
  let good = true;
  for (const t of TABLES) {
    const exported = data.tables[t.name].length;
    const pass = after[t.name] >= exported;
    good = good && pass;
    console.log(`  ${pass ? 'PASS' : 'FAIL'}  ${t.name.padEnd(18)} exported ${exported}, target now has ${after[t.name]}`);
  }
  if (!good) { console.error('\nSome counts do not match. Re-run the import (it is safe to repeat) or investigate.'); process.exitCode = 1; return; }
  console.log('\nDone. Run: node scripts/verify-setup.mjs   (pointed at the new project) and check the public site.');
}

try {
  if (cmd === 'export') await doExport();
  else if (cmd === 'import') await doImport();
  else console.log('usage:\n  node scripts/content-transfer.mjs export [--out <folder>]\n  node scripts/content-transfer.mjs import <folder> [--apply]');
} catch (e) {
  console.error(`Error: ${e.message}`);
  process.exit(1);
}
