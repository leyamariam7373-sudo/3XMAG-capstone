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
  preferred_contact_method?: string | null;
  attachments?: Attachment[] | null;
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
  createNote(args: { body: string; timestampIso: string; contactId: string; companyId?: string; attachmentIds?: string[] }): Promise<{ id: string }>;
  /** Optional: copy a file into HubSpot (private). Needs the "files" scope on the key. */
  uploadFile?(args: { name: string; bytes: Uint8Array; contentType: string }): Promise<{ id: string }>;
  createTask(args: {
    subject: string; body: string; dueIso: string; ownerId: string; contactId: string; companyId?: string;
  }): Promise<{ id: string }>;
}

export interface Store {
  patch(id: string, fields: Record<string, unknown>): Promise<void>;
  /** Optional: read an uploaded file from the private storage bucket. */
  readAttachment?(path: string): Promise<Uint8Array>;
}

export type SyncConfig = {
  lifecycleStage: string;      // applied ONLY when creating a brand-new contact
  contactOwnerId?: string;     // applied only to new contacts / blank owner
  createCompanies: boolean;    // create a company when a valid domain finds no match
  tasksEnabled: boolean;       // integration is authorised to create tasks
  taskOwnerId?: string;        // required for tasks
  taskDueDays?: number;        // due-date policy, required for tasks
  maxAttempts: number;
  fileUploadBudgetMs?: number; // time allowed for file uploads in one run (default 45 s); a retry resumes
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

const formatSize = (n: number) => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / (1024 * 1024)).toFixed(1)} MB`);

function attachmentStatusText(a: Attachment): string {
  const where = a.path ? ` Stored on the website: ${STORAGE_BUCKET}/${esc(a.path)}` : '';
  if (a.hubspot_status === 'attached' || a.hubspot_file_id) return 'attached to this note';
  if (a.hubspot_status === 'skipped_no_scope') return `<strong>not attached</strong> (the HubSpot connection is not allowed to upload files).${where}`;
  if (a.hubspot_status === 'rejected_type') return `<strong>not attached</strong> (HubSpot does not accept this file type).${where}`;
  return `<strong>not attached</strong>.${where}`;
}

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
    ['Preferred contact', row.preferred_contact_method],
    ['Industry', row.industry || row.sector],
    ['Objective', row.project_type || row.method],
    ['Location', row.project_location || row.location],
    ['Area / scope', row.scope_size],
    ['Budget', row.budget_range],
    ['Timeline', row.timeline],
    ['Services', (row.services_of_interest || []).join(', ')],
    ['Existing data', row.existing_datasets],
  ].filter(([, v]) => !blank(v)).map(([k, v]) => `<li>${esc(k)}: ${esc(v)}</li>`).join('');

  const files = attachmentsOf(row);
  const filesHtml = files.length
    ? `<p><strong>Files uploaded (${files.length})</strong></p><ul>${files.map((a) => `<li>${esc(a.name)}${a.size != null ? ` (${esc(formatSize(a.size))})` : ''}: ${attachmentStatusText(a)}</li>`).join('')}</ul>`
    : '';

  return [
    `<p><strong>Website inquiry</strong> (submission ${esc(row.submission_id || row.id)})</p>`,
    `<p>Submitted: ${esc(eastern)} (America/Toronto)<br>`,
    `Page: ${esc(row.page_path || 'unknown')}<br>`,
    `Source: ${esc(src || row.referrer || 'direct / not provided')}</p>`,
    `<p><strong>Message</strong><br>${esc(row.comments) || '<em>No message provided.</em>'}</p>`,
    project ? `<p><strong>Project details</strong></p><ul>${project}</ul>` : '',
    filesHtml,
  ].join('');
}

/** Exponential backoff: 5 min, 10, 20, 40 ... capped at 6 h. */
export const retryDelayMs = (attempts: number) =>
  Math.min(5 * 60_000 * 2 ** Math.max(0, attempts - 1), 6 * 60 * 60_000);

// ── attachments: area-of-interest files (KML / KMZ / shapefile / GeoJSON / PDF) ─────────────────

export type Attachment = {
  name: string;
  size?: number;
  path?: string | null;            // object path inside the private storage bucket
  contentType?: string;
  hubspot_file_id?: string | null; // set once the file exists in HubSpot (also makes a retry skip it)
  // attached = on the HubSpot note | skipped_no_scope = HubSpot key lacks the "files" scope
  // rejected_type = HubSpot refused this file type | failed = could not be read from storage
  hubspot_status?: 'attached' | 'skipped_no_scope' | 'rejected_type' | 'failed' | null;
};

const attachmentsOf = (row: InquiryRow): Attachment[] => (Array.isArray(row.attachments) ? (row.attachments as Attachment[]) : []);

export const STORAGE_BUCKET = 'inquiry-attachments';

/**
 * Copy each stored file into HubSpot (private) and return the HubSpot file ids to attach to the note.
 *   * Progress is saved after every file, so a retry never uploads the same file twice.
 *   * A missing "files" scope, a file type HubSpot refuses, or an unreadable file NEVER fails the inquiry:
 *     the file is marked and the note lists it as "stored on the website only".
 *   * Temporary problems (rate limit, outage, running out of time) fail the sync so it is retried.
 */
export async function syncAttachments(
  row: InquiryRow, api: HubSpotApi, store: Store, cfg: SyncConfig, now: () => number = Date.now,
): Promise<string[]> {
  const atts = attachmentsOf(row);
  const ids = () => atts.map((a) => a.hubspot_file_id).filter((x): x is string => Boolean(x));
  if (!atts.length || !api.uploadFile || !store.readAttachment) return ids();

  const started = now();
  const budget = cfg.fileUploadBudgetMs ?? 45_000;
  let noScope = false;

  for (const att of atts) {
    if (att.hubspot_file_id || !att.path) continue;
    if (noScope) { att.hubspot_status = 'skipped_no_scope'; continue; }
    if (now() - started > budget) {
      // Out of time for this run: keep what is done, resume on the next retry.
      await store.patch(row.id, { attachments: atts });
      throw new HubSpotError(0, 'file upload time budget reached; will resume', true);
    }

    let bytes: Uint8Array;
    try {
      bytes = await store.readAttachment(att.path);
    } catch {
      att.hubspot_status = 'failed';
      await store.patch(row.id, { attachments: atts });
      continue;
    }

    try {
      const uploaded = await api.uploadFile({
        name: `${row.id}__${att.name}`,
        bytes,
        contentType: att.contentType || 'application/octet-stream',
      });
      att.hubspot_file_id = uploaded.id;
      att.hubspot_status = 'attached';
    } catch (err) {
      if (err instanceof HubSpotError && (err.status === 401 || err.status === 403)) {
        noScope = true; // the key cannot upload files: no point trying the rest
        att.hubspot_status = 'skipped_no_scope';
      } else if (err instanceof HubSpotError && !err.retryable) {
        att.hubspot_status = 'rejected_type'; // 400 / 415 / 422: HubSpot will not take this file
      } else {
        await store.patch(row.id, { attachments: atts }); // keep progress, then retry later
        throw err;
      }
    }
    await store.patch(row.id, { attachments: atts });
  }
  return ids();
}

// ── due date: N days after submission, at 10:00 US/Eastern (handover task-date convention) ──

const EASTERN = 'America/Toronto'; // same offsets and DST rules as US/Eastern

/** Offset (ms) of the Eastern zone from UTC at the given instant, e.g. -18_000_000 for EST. */
function easternOffsetMs(at: Date): number {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: EASTERN, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(at);
  const v = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return Date.UTC(v('year'), v('month') - 1, v('day'), v('hour'), v('minute'), v('second')) - Math.floor(at.getTime() / 1000) * 1000;
}

/** ISO instant for 10:00 a.m. Eastern on the calendar day that is `days` days after `fromMs` (Eastern calendar). */
export function dueAtTenEastern(fromMs: number, days: number): string {
  const shifted = new Date(fromMs + days * 86_400_000);
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: EASTERN, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(shifted);
  const v = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const guessUtc = Date.UTC(v('year'), v('month') - 1, v('day'), 10, 0, 0);
  // Interpret 10:00 as Eastern local time; re-check the offset at the result to handle DST edges.
  let instant = guessUtc - easternOffsetMs(new Date(guessUtc));
  instant = guessUtc - easternOffsetMs(new Date(instant));
  return new Date(instant).toISOString();
}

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
      dueIso: dueAtTenEastern(now(), cfg.taskDueDays as number),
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
      // Files first (progress is saved per file), so the note can list and attach them.
      const attachmentIds = await syncAttachments(row, api, store, cfg, now);
      const note = await api.createNote({
        body: buildNoteBody(row),
        timestampIso: new Date(row.submission_date || row.created_at || now()).toISOString(),
        contactId,
        companyId: companyId || undefined,
        attachmentIds,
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
