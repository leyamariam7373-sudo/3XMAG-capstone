// scripts/create-admin.mjs — create (or reset the password of) a website admin user.
//
//   node scripts/create-admin.mjs admin@example.com
//
// Needs two values from Supabase Dashboard -> Project Settings -> API, supplied via environment
// variables (never put the service-role key in .env, in code, or in git; it bypasses all security):
//   SUPABASE_URL                 e.g. https://abcd1234.supabase.co   (falls back to VITE_SUPABASE_URL in .env)
//   SUPABASE_SERVICE_ROLE_KEY    the "service_role" secret
//
//   PowerShell:  $env:SUPABASE_SERVICE_ROLE_KEY = "<key>"; node scripts/create-admin.mjs admin@example.com
//   cmd:         set SUPABASE_SERVICE_ROLE_KEY=<key> && node scripts/create-admin.mjs admin@example.com
//
// The password is typed at a hidden prompt, so it never appears in your shell history.

import fs from 'node:fs';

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
const URL_ = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || file.VITE_SUPABASE_URL || '').replace(/\/$/, '');
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const email = (process.argv[2] || '').trim().toLowerCase();

if (!URL_ || !KEY) { console.error('Set SUPABASE_URL (or VITE_SUPABASE_URL in .env) and SUPABASE_SERVICE_ROLE_KEY first. See the header of this file.'); process.exit(1); }
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { console.error('Usage: node scripts/create-admin.mjs admin@example.com'); process.exit(1); }

function askHidden(prompt) {
  return new Promise((resolve) => {
    process.stdout.write(prompt);
    const stdin = process.stdin;
    if (!stdin.isTTY) { let d = ''; stdin.on('data', (c) => (d += c)); stdin.on('end', () => resolve(d.trim())); return; }
    stdin.setRawMode(true); stdin.resume(); stdin.setEncoding('utf8');
    let buf = '';
    stdin.on('data', function onData(ch) {
      for (const c of ch) {
        if (c === '\r' || c === '\n') { stdin.setRawMode(false); stdin.pause(); stdin.off('data', onData); process.stdout.write('\n'); return resolve(buf); }
        if (c === '\u0003') process.exit(130);
        if (c === '\u007f' || c === '\b') buf = buf.slice(0, -1); else buf += c;
      }
    });
  });
}

// New-style secret keys (sb_secret_...) are not JWTs and go in apikey only; legacy service_role keys are JWTs.
const headers = { apikey: KEY, 'Content-Type': 'application/json', ...(KEY.startsWith('sb_') ? {} : { Authorization: `Bearer ${KEY}` }) };

const password = await askHidden('New password (min 12 characters): ');
const again = await askHidden('Repeat password: ');
if (password !== again) { console.error('Passwords do not match.'); process.exit(1); }
if (password.length < 12) { console.error('Use at least 12 characters.'); process.exit(1); }

// Existing user? (admin API lists users; match on email)
const list = await fetch(`${URL_}/auth/v1/admin/users?per_page=1000`, { headers });
if (!list.ok) { console.error(`Could not reach Supabase Auth (HTTP ${list.status}). Check the URL and service-role key.`); process.exit(1); }
const existing = ((await list.json()).users || []).find((u) => (u.email || '').toLowerCase() === email);

const res = existing
  ? await fetch(`${URL_}/auth/v1/admin/users/${existing.id}`, { method: 'PUT', headers, body: JSON.stringify({ password, email_confirm: true }) })
  : await fetch(`${URL_}/auth/v1/admin/users`, { method: 'POST', headers, body: JSON.stringify({ email, password, email_confirm: true }) });

if (!res.ok) {
  const msg = (await res.json().catch(() => ({}))).msg || (await res.text().catch(() => ''));
  console.error(`Failed (HTTP ${res.status}): ${String(msg).slice(0, 200)}`);
  process.exit(1);
}
console.log(existing ? `Password updated for ${email}.` : `Admin created: ${email}. They can sign in at /admin.`);
