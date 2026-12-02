// hubspot.ts: the HubSpot CRM v3/v4 calls this integration needs (server side only).
//
// Auth is a bearer token (a HubSpot Service Key / private-app token) read from the function's environment by index.ts;
// it never reaches the browser. Needs the scopes crm.objects.contacts.read/write and crm.objects.companies.read
// (plus crm.objects.companies.write only if HUBSPOT_CREATE_COMPANIES=true). Notes and tasks are created against contacts
// and companies, so they need no scopes of their own in the Service Key picker.
//
// 429 (honours Retry-After) and 5xx / network errors are retried a few times in-process; if they still fail the
// error is flagged `retryable`. 4xx errors are not retryable.

import { HubSpotError, type HubSpotApi, type ContactRecord } from './core.ts';

const BASE = 'https://api.hubapi.com';
const CONTACTS = '/crm/v3/objects/contacts';

// HubSpot-defined association type ids (default labels)
const ASSOC = { noteToContact: 202, noteToCompany: 190, taskToContact: 204, taskToCompany: 192 };

// Properties read from an existing contact, so blank-only filling can respect what HubSpot already holds.
const CONTACT_PROPS = [
  'firstname', 'lastname', 'jobtitle', 'phone', 'company', 'website', 'message', 'lifecyclestage', 'hubspot_owner_id',
];

type Opts = { fetchImpl?: typeof fetch; sleep?: (ms: number) => Promise<void>; maxInProcessRetries?: number };

export function createHubSpotApi(token: string, opts: Opts = {}): HubSpotApi {
  const doFetch = opts.fetchImpl ?? fetch;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const maxRetries = opts.maxInProcessRetries ?? 3;

  async function request(method: string, path: string, body?: unknown): Promise<any> {
    let lastErr: HubSpotError | null = null;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      let res: Response;
      try {
        res = await doFetch(`${BASE}${path}`, {
          method,
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
      } catch {
        lastErr = new HubSpotError(0, 'network error', true);
        await sleep(500 * 2 ** attempt);
        continue;
      }

      if (res.status === 204) return null;
      const text = await res.text();
      let data: any = null;
      try { data = text ? JSON.parse(text) : null; } catch { data = { message: 'non-JSON response' }; }
      if (res.ok) return data;

      const message = String(data?.message || res.statusText || 'error');
      if (res.status === 429 || res.status >= 500 || res.status === 408) {
        lastErr = new HubSpotError(res.status, message, true);
        const retryAfter = Number(res.headers.get('Retry-After'));
        await sleep(Math.min(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 500 * 2 ** attempt, 10_000));
        continue;
      }
      // HubSpot answers a duplicate email with 409 and "Existing ID: 123" in the message.
      const existingId = res.status === 409 ? /Existing ID:\s*(\d+)/i.exec(message)?.[1] : undefined;
      throw new HubSpotError(res.status, message, false, existingId);
    }
    throw lastErr ?? new HubSpotError(0, 'request failed', true);
  }

  const assoc = (toId: string, typeId: number) => ({
    to: { id: toId },
    types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: typeId }],
  });

  return {
    // ── contacts ──
    async findContactByEmail(email): Promise<ContactRecord | null> {
      const r = await request('POST', `${CONTACTS}/search`, {
        filterGroups: [{ filters: [{ propertyName: 'email', operator: 'EQ', value: email }] }],
        properties: CONTACT_PROPS,
        limit: 1,
      });
      const hit = r?.results?.[0];
      return hit ? { id: String(hit.id), properties: hit.properties || {} } : null;
    },
    async createContact(props) {
      const r = await request('POST', CONTACTS, { properties: props });
      return { id: String(r.id) };
    },
    async updateContact(id, props) {
      await request('PATCH', `${CONTACTS}/${encodeURIComponent(id)}`, { properties: props });
    },
    async deleteContact(id) {
      await request('DELETE', `${CONTACTS}/${encodeURIComponent(id)}`);
    },

    // ── companies (matched by domain only) ──
    async findCompaniesByDomain(domain) {
      const r = await request('POST', '/crm/v3/objects/companies/search', {
        filterGroups: [{ filters: [{ propertyName: 'domain', operator: 'EQ', value: domain }] }],
        properties: ['name', 'domain'],
        limit: 2, // 2 is enough to detect ambiguity
      });
      return (r?.results || []).map((c: any) => ({ id: String(c.id) }));
    },
    async createCompany(props) {
      const r = await request('POST', '/crm/v3/objects/companies', { properties: props });
      return { id: String(r.id) };
    },
    async associateContactWithCompany(contactId, companyId) {
      await request('PUT', `/crm/v4/objects/contacts/${encodeURIComponent(contactId)}/associations/default/companies/${encodeURIComponent(companyId)}`);
    },

    // ── one note per inquiry ──
    async createNote({ body, timestampIso, contactId, companyId }) {
      const associations = [assoc(contactId, ASSOC.noteToContact)];
      if (companyId) associations.push(assoc(companyId, ASSOC.noteToCompany));
      const r = await request('POST', '/crm/v3/objects/notes', {
        properties: { hs_note_body: body, hs_timestamp: timestampIso },
        associations,
      });
      return { id: String(r.id) };
    },
    async deleteNote(id) {
      await request('DELETE', `/crm/v3/objects/notes/${encodeURIComponent(id)}`);
    },

    // ── one follow-up task per inquiry (only when owner + due-date policy exist) ──
    async createTask({ subject, body, dueIso, ownerId, contactId, companyId }) {
      const associations = [assoc(contactId, ASSOC.taskToContact)];
      if (companyId) associations.push(assoc(companyId, ASSOC.taskToCompany));
      const r = await request('POST', '/crm/v3/objects/tasks', {
        properties: {
          hs_task_subject: subject, hs_task_body: body, hs_timestamp: dueIso,
          hs_task_status: 'NOT_STARTED', hs_task_type: 'TODO', hs_task_priority: 'MEDIUM',
          hubspot_owner_id: ownerId,
        },
        associations,
      });
      return { id: String(r.id) };
    },
    async deleteTask(id) {
      await request('DELETE', `/crm/v3/objects/tasks/${encodeURIComponent(id)}`);
    },

    // ── which of these contacts still exist (deleted contacts are not returned) ──
    async contactsExist(ids) {
      const found = new Set<string>();
      if (!ids.length) return found;
      const r = await request('POST', `${CONTACTS}/batch/read`, { properties: ['email'], inputs: ids.map((id) => ({ id })) });
      if (!r || !Array.isArray(r.results)) throw new HubSpotError(0, 'unexpected answer from HubSpot', true);
      for (const hit of r.results) if (hit && hit.archived !== true) found.add(String(hit.id));
      return found;
    },
  };
}
