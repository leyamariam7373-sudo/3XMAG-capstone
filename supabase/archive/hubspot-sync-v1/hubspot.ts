// hubspot.ts — thin HubSpot CRM v3/v4 client (server side only).
//
// Auth: a HubSpot Service Key sent as a Bearer token. The key is read from the
// function's environment by index.ts and never reaches the browser.
//
// Resilience: 429 (honours Retry-After) and 5xx / network errors are retried a few
// times in-process; if they still fail the error is flagged `retryable` so core.ts
// schedules a later retry. 4xx errors are not retryable.

import { HubSpotError, type HubSpotApi, type ContactRecord } from './core.ts';
import type { HubSpotEraseApi } from './erase.ts';
import type { ReconcileApi } from './reconcile.ts';

const BASE = 'https://api.hubapi.com';

// HubSpot-defined association type ids (default labels)
const ASSOC = { noteToContact: 202, noteToCompany: 190, taskToContact: 204, taskToCompany: 192 };

const CONTACT_PROPS = ['firstname', 'lastname', 'jobtitle', 'phone', 'company', 'lifecyclestage', 'hubspot_owner_id'];

type Opts = {
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  maxInProcessRetries?: number;
  /** Extra contact properties to blank during an erasure (e.g. custom properties your team uses). */
  eraseExtraProperties?: string[];
};

// Personal contact properties blanked on erasure (HubSpot standard properties).
const ERASE_CONTACT_PROPS = [
  'email', 'firstname', 'lastname', 'phone', 'mobilephone', 'fax', 'jobtitle', 'company', 'address', 'city', 'state',
  'zip', 'country', 'website', 'message', 'hs_additional_emails',
];

export function createHubSpotApi(token: string, opts: Opts = {}): HubSpotApi & HubSpotEraseApi & ReconcileApi {
  const doFetch = opts.fetchImpl ?? fetch;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const maxRetries = opts.maxInProcessRetries ?? 3;

  async function request(method: string, path: string, body?: unknown): Promise<any> {
    let lastErr: HubSpotError | null = null;
    const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      let res: Response;
      try {
        res = await doFetch(`${BASE}${path}`, {
          method,
          headers: isForm ? { Authorization: `Bearer ${token}` } : { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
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

    // Copy a file into HubSpot as a PRIVATE file (only signed-in HubSpot users can open it). Needs the "files" scope.
    async uploadFile({ name, bytes, contentType }) {
      const form = new FormData();
      form.append('file', new Blob([bytes], { type: contentType }), name);
      form.append('folderPath', '/3xmag-website-inquiries');
      form.append('options', JSON.stringify({
        access: 'PRIVATE', overwrite: false, duplicateValidationStrategy: 'NONE', duplicateValidationScope: 'EXACT_FOLDER',
      }));
      const r = await request('POST', '/files/v3/files', form);
      return { id: String(r.id) };
    },

    async createNote({ body, timestampIso, contactId, companyId, attachmentIds }) {
      const associations = [assoc(contactId, ASSOC.noteToContact)];
      if (companyId) associations.push(assoc(companyId, ASSOC.noteToCompany));
      const r = await request('POST', '/crm/v3/objects/notes', {
        properties: {
          hs_note_body: body,
          hs_timestamp: timestampIso,
          // semicolon-separated HubSpot file ids: the files appear as attachments on the note
          ...(attachmentIds && attachmentIds.length ? { hs_attachment_ids: attachmentIds.join(';') } : {}),
        },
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

    // ── deletion reconciliation (see reconcile.ts) ──
    // true = found; false ONLY for a genuine 404. Outages, rate limits and auth errors THROW,
    // so they can never be mistaken for "the contact was deleted".
    async contactExists(id) {
      try {
        await request('GET', `/crm/v3/objects/contacts/${encodeURIComponent(id)}?properties=email`);
        return true;
      } catch (err) {
        if (err instanceof HubSpotError && err.status === 404) return false;
        throw err;
      }
    },

    // ── privacy erasure: anonymise, then normal delete (see erase.ts) ──
    async scrubNote(id) {
      await request('PATCH', `/crm/v3/objects/notes/${id}`, { properties: { hs_note_body: '[erased]' } });
    },

    async deleteNote(id) {
      await request('DELETE', `/crm/v3/objects/notes/${id}`);
    },

    async scrubTask(id) {
      await request('PATCH', `/crm/v3/objects/tasks/${id}`, {
        properties: { hs_task_subject: 'Erased', hs_task_body: '[erased]' },
      });
    },

    async deleteTask(id) {
      await request('DELETE', `/crm/v3/objects/tasks/${id}`);
    },

    async scrubContact(id, placeholderEmail) {
      const names = [...new Set([...ERASE_CONTACT_PROPS, ...(opts.eraseExtraProperties || [])])];
      const current = await request('GET', `/crm/v3/objects/contacts/${id}?properties=${names.join(',')}`);
      const have = current?.properties || {};
      // The email is always replaced (it frees the real address for a future inquiry);
      // every other personal property is blanked only if it currently holds a value.
      const patch: Record<string, string> = { email: placeholderEmail };
      for (const n of names) if (n !== 'email' && have[n]) patch[n] = '';
      try {
        await request('PATCH', `/crm/v3/objects/contacts/${id}`, { properties: patch });
      } catch (err) {
        // A read-only or invalid property rejects the whole PATCH: retry one property at a time.
        if (!(err instanceof HubSpotError) || err.status !== 400) throw err;
        for (const [k, v] of Object.entries(patch)) {
          try { await request('PATCH', `/crm/v3/objects/contacts/${id}`, { properties: { [k]: v } }); }
          catch (e) { if (k === 'email') throw e; /* other properties are best effort */ }
        }
      }
    },

    // Normal delete (goes to HubSpot's recycle bin, already anonymised). Deliberately NOT the permanent
    // GDPR delete, which can prevent the same email from being created again.
    async deleteContact(id) {
      await request('DELETE', `/crm/v3/objects/contacts/${id}`);
    },
  };
}
