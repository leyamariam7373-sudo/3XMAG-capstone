// hubspot.ts — thin HubSpot CRM v3/v4 client (server side only).
//
// Auth: a HubSpot Service Key sent as a Bearer token. The key is read from the
// function's environment by index.ts and never reaches the browser.
//
// Resilience: 429 (honours Retry-After) and 5xx / network errors are retried a few
// times in-process; if they still fail the error is flagged `retryable` so core.ts
// schedules a later retry. 4xx errors are not retryable.

import { HubSpotError, type HubSpotApi, type ContactRecord } from './core.ts';

const BASE = 'https://api.hubapi.com';

// HubSpot-defined association type ids (default labels)
const ASSOC = { noteToContact: 202, noteToCompany: 190, taskToContact: 204, taskToCompany: 192 };

const CONTACT_PROPS = ['firstname', 'lastname', 'jobtitle', 'phone', 'company', 'lifecyclestage', 'hubspot_owner_id'];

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
    async findContactByEmail(email): Promise<ContactRecord | null> {
      const r = await request('POST', '/crm/v3/objects/contacts/search', {
        filterGroups: [{ filters: [{ propertyName: 'email', operator: 'EQ', value: email }] }],
        properties: CONTACT_PROPS,
        limit: 1,
      });
      const hit = r?.results?.[0];
      return hit ? { id: String(hit.id), properties: hit.properties || {} } : null;
    },

    async createContact(props) {
      const r = await request('POST', '/crm/v3/objects/contacts', { properties: props });
      return { id: String(r.id) };
    },

    async updateContact(id, props) {
      await request('PATCH', `/crm/v3/objects/contacts/${id}`, { properties: props });
    },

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
      await request('PUT', `/crm/v4/objects/contacts/${contactId}/associations/default/companies/${companyId}`);
    },

    async createNote({ body, timestampIso, contactId, companyId }) {
      const associations = [assoc(contactId, ASSOC.noteToContact)];
      if (companyId) associations.push(assoc(companyId, ASSOC.noteToCompany));
      const r = await request('POST', '/crm/v3/objects/notes', {
        properties: { hs_note_body: body, hs_timestamp: timestampIso },
        associations,
      });
      return { id: String(r.id) };
    },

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
  };
}
