// core.ts — HubSpot inquiry sync logic (pure: no Deno, network or Supabase imports).
//
// All side effects go through the injected `HubSpotApi` and `Store`, so the exact
// production logic is exercised by core.test.ts against in-memory fakes.
//
// Guarantees (see README "HubSpot sync"):
//   * The inquiry is already stored in Supabase before this runs.
//   * Each step records its HubSpot id immediately, so a retry resumes and never
//     creates a second contact / company / note / task for the same submission.
//   * Existing non-blank CRM values and the lifecycle stage are never overwritten.
//   * No deal is ever created. No email is sent. No marketing enrollment happens.
//   * Nothing here logs or persists emails or message text in error output.

export type InquiryRow = {
  id: string;
  submission_id?: string | null;
  full_name?: string | null;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  job_title?: string | null;
  organization?: string | null;
  company_domain?: string | null;
  comments?: string | null;
  page_path?: string | null;
  referrer?: string | null;
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  utm_term?: string | null;
  utm_content?: string | null;
  created_at?: string | null;
  submission_date?: string | null;
  industry?: string | null;
  sector?: string | null;
  method?: string | null;
  project_type?: string | null;
  location?: string | null;
  project_location?: string | null;
  scope_size?: string | null;
  timeline?: string | null;
  budget_range?: string | null;
  services_of_interest?: string[] | null;
  existing_datasets?: string | null;
  marketing_consent?: boolean | null;
  hubspot_contact_id?: string | null;
  hubspot_company_id?: string | null;
  hubspot_note_id?: string | null;
  hubspot_task_id?: string | null;
  company_status?: string | null;
  followup_status?: string | null;
  sync_attempts?: number | null;
};

export type ContactRecord = { id: string; properties: Record<string, string | null | undefined> };

export class HubSpotError extends Error {
  status: number;
  retryable: boolean;
  existingId?: string;
  constructor(status: number, message: string, retryable: boolean, existingId?: string) {
    super(message);
    this.name = 'HubSpotError';
    this.status = status;
    this.retryable = retryable;
    this.existingId = existingId;
  }
}

export interface HubSpotApi {
  findContactByEmail(email: string): Promise<ContactRecord | null>;
  createContact(props: Record<string, string>): Promise<{ id: string }>; // throws HubSpotError(409, existingId?)
  updateContact(id: string, props: Record<string, string>): Promise<void>;
  findCompaniesByDomain(domain: string): Promise<{ id: string }[]>; // returns up to 2
  createCompany(props: Record<string, string>): Promise<{ id: string }>;
  associateContactWithCompany(contactId: string, companyId: string): Promise<void>; // idempotent
  createNote(args: { body: string; timestampIso: string; contactId: string; companyId?: string }): Promise<{ id: string }>;
  createTask(args: {
    subject: string; body: string; dueIso: string; ownerId: string; contactId: string; companyId?: string;
  }): Promise<{ id: string }>;
}

export interface Store {
  patch(id: string, fields: Record<string, unknown>): Promise<void>;
}

export type SyncConfig = {
  lifecycleStage: string;      // applied ONLY when creating a brand-new contact
  contactOwnerId?: string;     // applied only to new contacts / blank owner
  createCompanies: boolean;    // create a company when a valid domain finds no match
  tasksEnabled: boolean;       // integration is authorised to create tasks
  taskOwnerId?: string;        // required for tasks
  taskDueDays?: number;        // due-date policy, required for tasks
  maxAttempts: number;
};

export type Outcome = {
  status: 'synced' | 'failed' | 'requires_attention';
  contactId?: string;
  companyStatus?: string;
  noteCreated?: boolean;
  followup?: 'created' | 'queued';
  marketing: 'not_requested' | 'opt_in_recorded_no_enrollment';
  attempts: number;
  error?: string;
};

// ── helpers ─────────────────────────────────────────────────────────────────

const FREE_MAIL = new Set([
  'gmail.com', 'googlemail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'live.com',
  'icloud.com', 'me.com', 'aol.com', 'proton.me', 'protonmail.com', 'msn.com', 'gmx.com',
]);

const blank = (v: unknown) => v === null || v === undefined || String(v).trim() === '';
const clean = (v: unknown) => (blank(v) ? '' : String(v).trim());

export const normalizeEmail = (v: unknown) => clean(v).toLowerCase();

export function splitName(full: string) {
  const parts = clean(full).split(/\s+/).filter(Boolean);
  return { firstname: parts.shift() || '', lastname: parts.join(' ') };
}

/** Reduce a typed company website to a bare domain. Never derives a domain from an email. */
export function normalizeDomain(input: unknown): { domain?: string; status: 'ok' | 'no_domain' | 'invalid_domain' | 'ambiguous' } {
  const raw = clean(input).toLowerCase();
  if (!raw) return { status: 'no_domain' };
  const host = raw.replace(/^[a-z]+:\/\//, '').replace(/^www\./, '').split(/[/?#:]/)[0];
  if (!/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(host)) return { status: 'invalid_domain' };
  if (FREE_MAIL.has(host)) return { status: 'ambiguous' }; // a webmail domain identifies no company
  return { domain: host, status: 'ok' };
}

export function validateRow(row: InquiryRow): string | null {
  if (!row.id) return 'validation: missing inquiry id';
  const email = normalizeEmail(row.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return 'validation: invalid email';
  if (!clean(row.full_name || row.name)) return 'validation: missing name';
  if (clean(row.comments).length > 10000) return 'validation: message too long';
  return null;
}

/** Remove anything that looks like an email address from text destined for logs / the DB. */
export const sanitize = (msg: unknown) =>
  String(msg ?? '').replace(/[^\s@"'<>]+@[^\s@"'<>]+/g, '[email]').slice(0, 300);

export const maskEmail = (email: string) => {
  const [u, d] = email.split('@');
  return u && d ? `${u[0]}***@${d}` : '[email]';
};

const esc = (s: unknown) =>
  clean(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');

export function buildNoteBody(row: InquiryRow): string {
  const when = row.submission_date || row.created_at || new Date().toISOString();
  const eastern = new Date(when).toLocaleString('en-CA', { timeZone: 'America/Toronto', dateStyle: 'medium', timeStyle: 'short' });
  const src = [
    row.utm_source && `source: ${row.utm_source}`,
    row.utm_medium && `medium: ${row.utm_medium}`,
    row.utm_campaign && `campaign: ${row.utm_campaign}`,
    row.utm_term && `term: ${row.utm_term}`,
    row.utm_content && `content: ${row.utm_content}`,
  ].filter(Boolean).join(', ');
  const project = [
    ['Industry', row.industry || row.sector],
    ['Objective', row.project_type || row.method],
    ['Location', row.project_location || row.location],
    ['Area / scope', row.scope_size],
    ['Budget', row.budget_range],
    ['Timeline', row.timeline],
    ['Services', (row.services_of_interest || []).join(', ')],
    ['Existing data', row.existing_datasets],
  ].filter(([, v]) => !blank(v)).map(([k, v]) => `<li>${esc(k)}: ${esc(v)}</li>`).join('');

  return [
    `<p><strong>Website inquiry</strong> (submission ${esc(row.submission_id || row.id)})</p>`,
    `<p>Submitted: ${esc(eastern)} (America/Toronto)<br>`,
    `Page: ${esc(row.page_path || 'unknown')}<br>`,
    `Source: ${esc(src || row.referrer || 'direct / not provided')}</p>`,
    `<p><strong>Message</strong><br>${esc(row.comments) || '<em>No message provided.</em>'}</p>`,
    project ? `<p><strong>Project details</strong></p><ul>${project}</ul>` : '',
  ].join('');
}

/** Exponential backoff: 5 min, 10, 20, 40 ... capped at 6 h. */
export const retryDelayMs = (attempts: number) =>
  Math.min(5 * 60_000 * 2 ** Math.max(0, attempts - 1), 6 * 60 * 60_000);

// ── follow-up task ──────────────────────────────────────────────────────────

export const followupConfigured = (cfg: SyncConfig) =>
  cfg.tasksEnabled && !blank(cfg.taskOwnerId) && typeof cfg.taskDueDays === 'number' && cfg.taskDueDays >= 0;

/**
 * Create the single follow-up task if (and only if) owner, due-date policy and task
 * permission are configured. Otherwise the follow-up stays 'queued' in Supabase.
 * Idempotent through hubspot_task_id.
 */
export async function syncFollowup(
  row: InquiryRow, api: HubSpotApi, store: Store, cfg: SyncConfig, now: () => number = Date.now,
): Promise<'created' | 'queued'> {
  if (row.hubspot_task_id) {
    if (row.followup_status !== 'created') await store.patch(row.id, { followup_status: 'created' });
    return 'created';
  }
  if (!followupConfigured(cfg) || !row.hubspot_contact_id) return 'queued';

  try {
    const task = await api.createTask({
      subject: 'Follow up on website inquiry',
      body: `Follow up on website inquiry ${row.id}. See the associated note for details.`,
      dueIso: new Date(now() + (cfg.taskDueDays as number) * 86_400_000).toISOString(),
      ownerId: cfg.taskOwnerId as string,
      contactId: row.hubspot_contact_id,
      companyId: row.hubspot_company_id || undefined,
    });
    await store.patch(row.id, { hubspot_task_id: task.id, followup_status: 'created' });
    return 'created';
  } catch (err) {
    // Missing task permission / owner is a configuration gap, not a reason to fail the inquiry.
    if (err instanceof HubSpotError && [401, 403, 404].includes(err.status)) return 'queued';
    throw err;
  }
}

// ── main entry ──────────────────────────────────────────────────────────────

export async function syncInquiry(
  row: InquiryRow, api: HubSpotApi, store: Store, cfg: SyncConfig, now: () => number = Date.now,
): Promise<Outcome> {
  const attempts = row.sync_attempts ?? 1; // already incremented by the claim
  const marketing = row.marketing_consent ? 'opt_in_recorded_no_enrollment' : 'not_requested';
  const base = { marketing, attempts } as const;

  const invalid = validateRow(row);
  if (invalid) {
    await store.patch(row.id, { sync_status: 'requires_attention', sync_error: invalid, locked_at: null, next_retry_at: null, alerted_at: null });
    return { ...base, status: 'requires_attention', error: invalid };
  }

  try {
    const email = normalizeEmail(row.email);
    const fullName = clean(row.full_name || row.name);
    const { firstname, lastname } = splitName(fullName);
    let contactId = clean(row.hubspot_contact_id);

    // 1. Contact: match by email, never duplicate, never overwrite non-blank CRM values.
    if (!contactId) {
      let existing = await api.findContactByEmail(email);
      let skipFill = false; // true when we know the contact exists but not its current values
      if (!existing) {
        const props: Record<string, string> = { email, lifecyclestage: cfg.lifecycleStage };
        const submitted = {
          firstname, lastname, jobtitle: clean(row.job_title), phone: clean(row.phone), company: clean(row.organization),
          hubspot_owner_id: clean(cfg.contactOwnerId),
        };
        for (const [k, v] of Object.entries(submitted)) if (v) props[k] = v;
        try {
          contactId = (await api.createContact(props)).id;
        } catch (err) {
          // Lost a race / search index lag: HubSpot says the contact exists -> reuse it.
          if (err instanceof HubSpotError && err.status === 409) {
            existing = await api.findContactByEmail(email);
            if (!existing && err.existingId) { existing = { id: err.existingId, properties: {} }; skipFill = true; }
            if (!existing) throw err;
          } else throw err;
        }
      }
      if (existing) {
        contactId = existing.id;
        const submitted: Record<string, string> = {
          firstname, lastname, jobtitle: clean(row.job_title), phone: clean(row.phone), company: clean(row.organization),
          hubspot_owner_id: clean(cfg.contactOwnerId),
        };
        // Fill only properties that are blank in HubSpot AND provided by the form.
        // lifecyclestage is deliberately never part of an update.
        const fill: Record<string, string> = {};
        for (const [k, v] of Object.entries(submitted)) if (v && blank(existing.properties[k])) fill[k] = v;
        if (!skipFill && Object.keys(fill).length) await api.updateContact(contactId, fill);
      }
      await store.patch(row.id, { hubspot_contact_id: contactId });
      row.hubspot_contact_id = contactId;
    }

    // 2. Company: reliable domain only; never guessed.
    let companyStatus = clean(row.company_status);
    let companyId = clean(row.hubspot_company_id);
    if (!companyStatus) {
      const d = normalizeDomain(row.company_domain);
      if (d.status !== 'ok') {
        companyStatus = d.status; // no_domain | invalid_domain | ambiguous
      } else {
        const matches = await api.findCompaniesByDomain(d.domain as string);
        if (matches.length === 1) {
          companyId = matches[0].id; companyStatus = 'matched';
        } else if (matches.length > 1) {
          companyStatus = 'ambiguous';
        } else if (cfg.createCompanies && !blank(row.organization)) {
          companyId = (await api.createCompany({ name: clean(row.organization), domain: d.domain as string })).id;
          companyStatus = 'created';
        } else {
          companyStatus = 'not_found';
        }
        if (companyId) await api.associateContactWithCompany(contactId, companyId);
      }
      await store.patch(row.id, { company_status: companyStatus, hubspot_company_id: companyId || null });
      row.company_status = companyStatus;
      row.hubspot_company_id = companyId || null;
    }

    // 3. Note: exactly one per inquiry.
    let noteCreated = false;
    if (!row.hubspot_note_id) {
      const note = await api.createNote({
        body: buildNoteBody(row),
        timestampIso: new Date(row.submission_date || row.created_at || now()).toISOString(),
        contactId,
        companyId: companyId || undefined,
      });
      await store.patch(row.id, { hubspot_note_id: note.id });
      row.hubspot_note_id = note.id;
      noteCreated = true;
    }

    // 4. Follow-up task (only when fully configured), else it stays queued.
    const followup = await syncFollowup(row, api, store, cfg, now);

    await store.patch(row.id, {
      sync_status: 'synced', last_synced_at: new Date(now()).toISOString(),
      sync_error: null, locked_at: null, next_retry_at: null,
    });
    return { ...base, status: 'synced', contactId, companyStatus, noteCreated, followup };
  } catch (err) {
    const retryable = err instanceof HubSpotError ? err.retryable : true; // unknown/network errors are retried
    const message = sanitize(err instanceof HubSpotError ? `HubSpot ${err.status}: ${err.message}` : (err as Error)?.message || 'unknown error');
    const exhausted = attempts >= cfg.maxAttempts;
    const status = retryable && !exhausted ? 'failed' : 'requires_attention';
    await store.patch(row.id, {
      sync_status: status,
      sync_error: message,
      locked_at: null,
      alerted_at: status === 'requires_attention' ? null : undefined, // re-arm the one-time alert
      next_retry_at: status === 'failed' ? new Date(now() + retryDelayMs(attempts)).toISOString() : null,
    });
    return { ...base, status, error: message };
  }
}
