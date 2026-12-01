// scripts/create-admin.mjs: create a website admin login, or reset its password.
//
//   Windows: double-click scripts\create-admin.cmd
//   Anywhere: npm run create-admin            (npm.cmd run create-admin in PowerShell)
//
// It asks for the email address, the Supabase service role key and the new password. The key and password are typed
// (or pasted) at hidden prompts and are never saved, printed or kept in your command history. Never put the service role
// key in .env, in code or in git: it bypasses all security.
//
// Optional, to skip questions:  node scripts/create-admin.mjs admin@example.com
//   SUPABASE_URL                 defaults to VITE_SUPABASE_URL in .env
//   SUPABASE_SERVICE_ROLE_KEY    used instead of asking for the key

import fs from 'node:fs';
import readline from 'node:readline';

function envFromFile() {
  try {
    return Object.fromEntries(
      fs.readFileSync(new URL('../.env', import.meta.url), 'utf8').split(/\r?\n/)
        .filter((l) => l.includes('=') && !l.trim().startsWith('#'))
        .map((l) => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')]; }),
    );
  } catch { return {}; }
}

const fail = (message) => { console.error(message); process.exit(1); };

// When the answers are piped in (not typed), they are read once, one per line.
let piped;
async function pipedLine() {
  if (!piped) {
    let all = '';
    process.stdin.setEncoding('utf8');
    for await (const chunk of process.stdin) all += chunk;
    piped = all.split(/\r?\n/);
  }
  return piped.shift() ?? '';
}

async function ask(prompt, { hidden = false } = {}) {
  process.stdout.write(prompt);
  const { stdin } = process;
  if (!stdin.isTTY) { const line = await pipedLine(); process.stdout.write('\n'); return line; }
  if (!hidden) {
    const rl = readline.createInterface({ input: stdin, output: process.stdout, terminal: false });
    return new Promise((resolve) => { rl.once('line', (line) => { rl.close(); resolve(line); }); });
  }
  return new Promise((resolve) => {
    stdin.setRawMode(true); stdin.resume(); stdin.setEncoding('utf8');
    let typed = '';
    stdin.on('data', function onData(chunk) {
      for (const c of chunk) {
        if (c === '\r' || c === '\n') { stdin.setRawMode(false); stdin.pause(); stdin.off('data', onData); process.stdout.write('\n'); return resolve(typed); }
        if (c === '\u0003') process.exit(130);
        if (c === '\u007f' || c === '\b') typed = typed.slice(0, -1); else if (c >= ' ') typed += c;
      }
    });
  });
}

/** The public key is easy to copy by mistake. */
function isPublicKey(key) {
  if (key.startsWith('sb_publishable_')) return true;
  try { return JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).role === 'anon'; } catch { return false; }
}

const file = envFromFile();
const URL_ = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || file.VITE_SUPABASE_URL || '').replace(/\/$/, '');
if (!URL_) fail('The Supabase address is missing: set VITE_SUPABASE_URL in the .env file.');

console.log(`3XMAG website admin login\nSupabase project: ${URL_}\n`);

const email = (process.argv[2] || await ask('Email address of the admin: ')).trim().toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('That is not an email address.');

const KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY
  || await ask('Service role key (Supabase -> Project Settings -> API Keys; hidden as you paste): ', { hidden: true })).trim();
if (!KEY) fail('The service role key is needed.');
if (isPublicKey(KEY)) fail('That is the public key. Use the service_role (secret) key.');

const password = await ask('New password (min 12 characters, hidden): ', { hidden: true });
if (password.length < 12) fail('Use at least 12 characters.');
if (password !== await ask('Repeat password: ', { hidden: true })) fail('Passwords do not match.');

// New-style secret keys (sb_secret_...) are not JWTs and go in apikey only; legacy service_role keys are JWTs.
const headers = { apikey: KEY, 'Content-Type': 'application/json', ...(KEY.startsWith('sb_') ? {} : { Authorization: `Bearer ${KEY}` }) };

// Existing user? (admin API lists users; match on email)
const list = await fetch(`${URL_}/auth/v1/admin/users?per_page=1000`, { headers }).catch(() => fail('Could not reach Supabase. Check your connection.'));
if (!list.ok) fail(`Supabase refused the request (HTTP ${list.status}). Check that you used the service role key.`);
const existing = ((await list.json()).users || []).find((u) => (u.email || '').toLowerCase() === email);

const res = existing
  ? await fetch(`${URL_}/auth/v1/admin/users/${existing.id}`, { method: 'PUT', headers, body: JSON.stringify({ password, email_confirm: true }) })
  : await fetch(`${URL_}/auth/v1/admin/users`, { method: 'POST', headers, body: JSON.stringify({ email, password, email_confirm: true }) });

if (!res.ok) {
  const body = await res.json().catch(() => ({}));
  fail(`Failed (HTTP ${res.status}): ${String(body.msg || body.message || '').slice(0, 200)}`);
}
console.log(existing ? `\nPassword updated for ${email}.` : `\nAdmin created: ${email}. They can sign in at /admin.`);
