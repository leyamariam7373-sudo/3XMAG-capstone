// scripts/hubspot-create-properties.mjs: creates the contact properties that make the website inquiries reportable
// (charts and dashboards) in HubSpot. See docs/hubspot-analytics.md.
//
//   cmd:         set HUBSPOT_ACCESS_TOKEN=<token> && node scripts/hubspot-create-properties.mjs          (shows what it WOULD do)
//   cmd:         set HUBSPOT_ACCESS_TOKEN=<token> && node scripts/hubspot-create-properties.mjs --apply  (creates them)
//   PowerShell:  $env:HUBSPOT_ACCESS_TOKEN = "<token>"; node scripts/hubspot-create-properties.mjs --apply
//
// The token is read from the environment only; it is never printed or saved. It needs the scopes
// crm.schemas.contacts.read and crm.schemas.contacts.write (the sync's own token may not have them: add them in HubSpot,
// or use a different token for this one-off run). Safe to run again: properties that already exist are left alone.
// Nothing is deleted, and no contact is touched.

import { ANALYTICS_PROPERTIES, GROUP_NAME, GROUP_LABEL } from '../supabase/functions/sync-hubspot/analytics.ts';

const TOKEN = process.env.HUBSPOT_ACCESS_TOKEN || process.env.HUBSPOT_SERVICE_KEY;
if (!TOKEN) { console.error('Set HUBSPOT_ACCESS_TOKEN (or HUBSPOT_SERVICE_KEY) in your environment first.'); process.exit(1); }
const APPLY = process.argv.includes('--apply');
const BASE = 'https://api.hubapi.com/crm/v3/properties/contacts';

async function call(method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
  return { status: res.status, ok: res.ok, message: data?.message || '' };
}

let failed = false;
console.log(APPLY ? 'Creating the inquiry properties in HubSpot...\n' : 'Dry run: nothing will be created. Add --apply to create them.\n');

// the group they sit in, so they are easy to find in HubSpot
const group = await call('GET', `/groups/${GROUP_NAME}`);
if (group.status === 401 || group.status === 403) {
  console.error(`The token cannot manage contact properties (HTTP ${group.status}). Add the scopes crm.schemas.contacts.read and crm.schemas.contacts.write.`);
  process.exit(1);
}
if (group.ok) console.log(`group     ${GROUP_LABEL}: already there`);
else if (!APPLY) console.log(`group     ${GROUP_LABEL}: would be created`);
else {
  const made = await call('POST', '/groups', { name: GROUP_NAME, label: GROUP_LABEL, displayOrder: -1 });
  console.log(`group     ${GROUP_LABEL}: ${made.ok || made.status === 409 ? 'created' : `FAILED (HTTP ${made.status}) ${made.message}`}`);
  if (!made.ok && made.status !== 409) failed = true;
}

for (const p of ANALYTICS_PROPERTIES) {
  const found = await call('GET', `/${p.name}`);
  if (found.ok) { console.log(`property  ${p.name}: already there`); continue; }
  if (found.status !== 404) { console.log(`property  ${p.name}: could not check (HTTP ${found.status}) ${found.message}`); failed = true; continue; }
  if (!APPLY) { console.log(`property  ${p.name}: would be created ("${p.label}")`); continue; }
  const made = await call('POST', '', { name: p.name, label: p.label, description: p.description, groupName: GROUP_NAME, type: 'string', fieldType: 'text' });
  if (made.ok || made.status === 409) console.log(`property  ${p.name}: created`);
  else { console.log(`property  ${p.name}: FAILED (HTTP ${made.status}) ${made.message}`); failed = true; }
}

console.log(failed ? '\nSome steps failed.' : APPLY ? '\nDone. Next: set the function secret HUBSPOT_ANALYTICS_PROPERTIES=true and redeploy sync-hubspot.' : '\nNothing was changed.');
process.exit(failed ? 1 : 0);
