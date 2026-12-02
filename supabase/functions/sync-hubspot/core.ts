// core.ts: keeps HubSpot in step with the `contact_inquiries` table (pure logic: no Deno, network or database imports).
//
// A Supabase Database Webhook calls the function on every INSERT / UPDATE / DELETE of public.contact_inquiries, and a scheduled
// call ({type:'RETRY'}) picks up anything that failed. Per inquiry the sync does, in order, saving each HubSpot id as soon
// as it exists (so a retry resumes and never duplicates):
//   1. contact   matched by email; an existing contact is only ever FILLED where blank, never overwritten;
//                lifecycle stage and owner are set on brand-new contacts only
//   2. company   matched by a reliable domain only (never guessed from an email); optionally created; associated to the contact
//   3. note      exactly one per inquiry (message, time, page, campaign, project details, link to the uploaded file)
//   4. task      exactly one follow-up, only when owner + due-date policy + permission exist; otherwise it stays "queued"
//
// Rules that matter:
//   * The row is re-read from the database; the webhook payload is never trusted for what to write.
//   * An UPDATE that only touches our own bookkeeping columns is ignored, so there is no webhook loop.
//   * claim() is atomic in the database: two overlapping calls cannot both process one inquiry.
//   * No deal is created, no email is sent, nobody is enrolled in marketing. Consent is recorded in Supabase only.
//   * Nothing here logs email addresses or message text.
//   * Deleting an inquiry deletes its file, note and task, and the HubSpot contact ONLY if this sync created it and no
//     other inquiry still uses it.

export type Inquiry = {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  notes?: string | null;
  kmz_file_path?: string | null;
  kmz_public_url?: string | null;
  kmz_file_name?: string | null;
  organization?: string | null;
  job_title?: string | null;
  company_domain?: string | null;
  industry?: string | null;
  project_type?: string | null;
  project_location?: string | null;
  timeline?: string | null;
  budget_range?: string | null;
  services_of_interest?: string[] | null;
  preferred_contact_method?: string | null;
  page_path?: string | null;
  referrer?: string | null;
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  utm_term?: string | null;
  utm_content?: string | null;
  marketing_consent?: boolean | null;
  created_at?: string | null;
  // sync bookkeeping
  hubspot_contact_id?: string | null;
  hubspot_created_by_sync?: boolean | null;
  hubspot_company_id?: string | null;
  hubspot_note_id?: string | null;
  hubspot_task_id?: string | null;
  company_status?: string | null;
  followup_status?: string | null;
  sync_status?: string | null;
  sync_attempts?: number | null;
  /** 'website' (the contact form) or 'hubspot' (copied in FROM HubSpot: never sent back) */
  source?: string | null;
  /** set when HubSpot stops reporting the linked contact; cleared if it comes back (see reconcileDeletedContacts) */
  hubspot_missing_since?: string | null;
};

export type WebhookPayload = {
  type: 'INSERT' | 'UPDATE' | 'DELETE';
  table?: string;
  schema?: string;
  record?: Partial<Inquiry> | null;
  old_record?: Partial<Inquiry> | null;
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
  /** Throws HubSpotError(409, existingId?) when the email already exists. */
  createContact(props: Record<string, string>): Promise<{ id: string }>;
  updateContact(id: string, props: Record<string, string>): Promise<void>; // 404 => HubSpotError(404)
  deleteContact(id: string): Promise<void>; // normal delete (recycle bin)
  findCompaniesByDomain(domain: string): Promise<{ id: string }[]>; // up to 2
  createCompany(props: Record<string, string>): Promise<{ id: string }>;
  associateContactWithCompany(contactId: string, companyId: string): Promise<void>; // idempotent
  createNote(args: { body: string; timestampIso: string; contactId: string; companyId?: string }): Promise<{ id: string }>;
  deleteNote(id: string): Promise<void>;
  createTask(args: { subject: string; body: string; dueIso: string; ownerId: string; contactId: string; companyId?: string }): Promise<{ id: string }>;
  deleteTask(id: string): Promise<void>;
  /** Of these contact ids (at most 100), the ones HubSpot still has (not deleted / archived). Throws on any failure. */
  contactsExist(ids: string[]): Promise<Set<string>>;
}

export interface Db {
  /** The authoritative current row, or null if it no longer exists. */
  getInquiry(id: string): Promise<Inquiry | null>;
  patch(id: string, fields: Record<string, unknown>): Promise<void>;
  /**
   * Atomically take the inquiry for processing: returns the row with sync_attempts incremented and status 'processing',
   * or null when it is already synced, locked by another run, or (unless `force`) not yet due for a retry.
   */
  claim(id: string, force: boolean): Promise<Inquiry | null>;
  /** Atomically take up to `limit` inquiries that are due (failed and past next_retry_at, never started for 2+ minutes, or stuck locked). */
  claimDue(limit: number): Promise<Inquiry[]>;
  countOtherInquiriesForContact(contactId: string, excludeId: string): Promise<number>;
  /** true if any inquiry linked to this contact is flagged as created by this sync */
  contactCreatedBySync(contactId: string): Promise<boolean>;
  /** every inquiry that is linked to a HubSpot contact */
  listLinkedInquiries(): Promise<LinkedInquiry[]>;
  deleteInquiry(id: string): Promise<void>;
}

export type LinkedInquiry = { id: string; email: string; hubspot_contact_id: string; hubspot_missing_since?: string | null; kmz_file_path?: string | null };

export interface Storage {
  removeFile(path: string): Promise<void>;
}

import { analyticsProperties, ANALYTICS_NAMES } from './analytics.ts';

export type Config = {
  analyticsProperties?: boolean;      // also write the reportable inquiry_* properties (they must exist in HubSpot first)
  lifecycleStage: string;            // only for brand-new contacts
  contactOwnerId?: string;           // only for brand-new contacts
  createCompanies?: boolean;         // create a company when a valid domain finds no match
  tasksEnabled?: boolean;            // the integration is authorised to create tasks
  taskOwnerId?: string;              // required for tasks
  taskDueDays?: number;              // due-date policy, required for tasks
  maxAttempts: number;
  deleteExistingContacts?: boolean;  // true = delete the HubSpot contact even when this sync did not create it
  /** Builds the permanent public link from a validated storage path. When set, the stored kmz_public_url column is NOT trusted. */
  fileUrlFor?: (path: string) => string;
};

export type Deps = {
  hubspot: HubSpotApi; db: Db; storage: Storage; cfg: Config;
  now?: () => number;
  /** One-time alert when an inquiry needs a person. Must never receive personal data. */
  alert?: (text: string) => Promise<void>;
};

export type Outcome = {
  action: string; status?: string; contactId?: string; companyStatus?: string; noteCreated?: boolean;
  followup?: 'created' | 'queued'; marketing?: string; attempts?: number; error?: string;
  contact?: string; file?: string; reason?: string; [k: string]: unknown;
};

// ── helpers ─────────────────────────────────────────────────────────────────

const FREE_MAIL = new Set([
  'gmail.com', 'googlemail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'live.com',
  'icloud.com', 'me.com', 'aol.com', 'proton.me', 'protonmail.com', 'msn.com', 'gmx.com',
]);

const blank = (v: unknown) => v === null || v === undefined || String(v).trim() === '';
const clean = (v: unknown) => (blank(v) ? '' : String(v).trim());

export const normalizeEmail = (v: unknown) => clean(v).toLowerCase();

export const splitName = (full: string) => {
  const parts = clean(full).split(/\s+/).filter(Boolean);
  return { firstname: parts.shift() || '', lastname: parts.join(' ') };
};

/** Reduce a typed company website to a bare domain. Never derives a domain from an email. */
export function normalizeDomain(input: unknown): { domain?: string; status: 'ok' | 'no_domain' | 'invalid_domain' | 'ambiguous' } {
  const raw = clean(input).toLowerCase();
  if (!raw) return { status: 'no_domain' };
  const host = raw.replace(/^[a-z]+:\/\//, '').replace(/^www\./, '').split(/[/?#:]/)[0];
  if (!/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(host)) return { status: 'invalid_domain' };
  if (FREE_MAIL.has(host)) return { status: 'ambiguous' }; // a webmail domain identifies no company
  return { domain: host, status: 'ok' };
}

export function validateRow(row: Inquiry): string | null {
  if (!row.id) return 'validation: missing inquiry id';
  const email = normalizeEmail(row.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return 'validation: invalid email';
  if (!clean(row.name)) return 'validation: missing name';
  if (clean(row.notes).length > 10000) return 'validation: message too long';
  return null;
}

/** Remove anything that looks like an email address from text destined for logs / the DB. */
export const sanitize = (msg: unknown) => String(msg ?? '').replace(/[^\s@"'<>]+@[^\s@"'<>]+/g, '[email]').slice(0, 300);

/** The permanent link to the uploaded file, derived from the validated path (never from the browser-supplied URL). */
export function fileUrl(row: Inquiry, cfg: Config): string {
  if (cfg.fileUrlFor) return row.kmz_file_path ? cfg.fileUrlFor(row.kmz_file_path) : '';
  return clean(row.kmz_public_url);
}

/** The structured detail block that goes into HubSpot's Message property after the visitor's own notes. */
export function buildMessage(row: Inquiry): string {
  const details = [
    ['Industry', row.industry],
    ['Project type', row.project_type],
    ['Project location', row.project_location],
    ['Timeline', row.timeline],
    ['Budget', row.budget_range],
    ['Services', (row.services_of_interest || []).join(', ')],
    ['Preferred contact', row.preferred_contact_method],
  ].filter(([, v]) => !blank(v)).map(([k, v]) => `${k}: ${String(v).trim()}`);

  const parts = [clean(row.notes)];
  if (details.length) parts.push(`--- Project details ---\n${details.join('\n')}`);
  parts.push(`--- Website inquiry ${row.id} ---`);
  return parts.filter(Boolean).join('\n\n');
}

const esc = (s: unknown) => clean(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/\n/g, '<br>');

/** The HubSpot note: one per inquiry. */
export function buildNoteBody(row: Inquiry, cfg: Config): string {
  const when = row.created_at || new Date().toISOString();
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
    ['Industry', row.industry],
    ['Project type', row.project_type],
    ['Location', row.project_location],
    ['Budget', row.budget_range],
    ['Timeline', row.timeline],
    ['Services', (row.services_of_interest || []).join(', ')],
  ].filter(([, v]) => !blank(v)).map(([k, v]) => `<li>${esc(k)}: ${esc(v)}</li>`).join('');
  const url = fileUrl(row, cfg);
  const file = url
    ? `<p><strong>Area-of-interest file</strong><br><a href="${esc(url)}">${esc(row.kmz_file_name || 'Download file')}</a></p>`
    : '';

  return [
    `<p><strong>Website inquiry</strong> (submission ${esc(row.id)})</p>`,
    `<p>Submitted: ${esc(eastern)} (America/Toronto)<br>`,
    `Page: ${esc(row.page_path || 'unknown')}<br>`,
    `Source: ${esc(src || row.referrer || 'direct / not provided')}</p>`,
    `<p><strong>Message</strong><br>${esc(row.notes) || '<em>No message provided.</em>'}</p>`,
    project ? `<p><strong>Project details</strong></p><ul>${project}</ul>` : '',
    file,
  ].join('');
}

/** Exponential backoff: 5 min, 10, 20, 40 ... capped at 6 h. */
export const retryDelayMs = (attempts: number) => Math.min(5 * 60_000 * 2 ** Math.max(0, attempts - 1), 6 * 60 * 60_000);

// ── due date: N days after submission, at 10:00 US/Eastern (handover task-date convention) ──

const EASTERN = 'America/Toronto'; // same offsets and DST rules as US/Eastern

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
  let instant = guessUtc - easternOffsetMs(new Date(guessUtc));
  instant = guessUtc - easternOffsetMs(new Date(instant));
  return new Date(instant).toISOString();
}

export const followupConfigured = (cfg: Config) =>
  Boolean(cfg.tasksEnabled) && !blank(cfg.taskOwnerId) && typeof cfg.taskDueDays === 'number' && cfg.taskDueDays >= 0;

// ── contact properties ──────────────────────────────────────────────────────

/**
 * HubSpot contact properties for an inquiry. Empty values are omitted, so a blank form field can never erase something
 * already in HubSpot. Lifecycle stage and owner are only ever set when creating a new contact.
 */
export function toContactProperties(row: Inquiry, opts: { forCreate: boolean; cfg: Config }): Record<string, string> {
  const { firstname, lastname } = splitName(row.name);
  const all: Record<string, string> = {
    email: normalizeEmail(row.email),
    firstname, lastname,
    phone: clean(row.phone),
    company: clean(row.organization),
    jobtitle: clean(row.job_title),
    website: clean(row.company_domain),
    message: buildMessage(row),
  };
  if (opts.forCreate) {
    all.lifecyclestage = opts.cfg.lifecycleStage;
    if (opts.cfg.contactOwnerId) all.hubspot_owner_id = opts.cfg.contactOwnerId;
  }
  // Opt-in: the properties HubSpot can chart. They are owned by this integration, so they always carry the latest inquiry.
  if (opts.cfg.analyticsProperties) Object.assign(all, analyticsProperties(row as unknown as Record<string, unknown>));
  return Object.fromEntries(Object.entries(all).filter(([, v]) => v !== ''));
}

/** Fields whose change on an already-synced inquiry must be pushed to the HubSpot contact. */
export const SYNCED_FIELDS: Array<keyof Inquiry> = [
  'name', 'email', 'phone', 'notes', 'kmz_file_path', 'organization', 'job_title', 'company_domain', 'industry',
  'project_type', 'project_location', 'timeline', 'budget_range', 'services_of_interest',
  'preferred_contact_method',
];
/** Columns only this integration writes. A webhook UPDATE that changes nothing else is our own echo. */
export const BOOKKEEPING_FIELDS = [
  'hubspot_contact_id', 'hubspot_created_by_sync', 'hubspot_company_id', 'hubspot_note_id', 'hubspot_task_id',
  'company_status', 'followup_status', 'sync_status', 'sync_attempts', 'sync_error', 'next_retry_at', 'locked_at',
  'last_synced_at', 'alerted_at',
];

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export const changedSyncedFields = (oldRow: Partial<Inquiry> | null | undefined, newRow: Partial<Inquiry>): string[] =>
  SYNCED_FIELDS.filter((f) => !same(oldRow?.[f], newRow[f]));

/** True when the UPDATE touched nothing except our own bookkeeping columns: the loop guard. */
export function onlyBookkeepingChanged(oldRow: Partial<Inquiry> | null | undefined, newRow: Partial<Inquiry>): boolean {
  if (!oldRow) return false;
  const keys = new Set([...Object.keys(oldRow), ...Object.keys(newRow)]);
  let touched = false;
  for (const k of keys) {
    if (same((oldRow as Record<string, unknown>)[k], (newRow as Record<string, unknown>)[k])) continue;
    if (BOOKKEEPING_FIELDS.includes(k)) touched = true;
    else return false;
  }
  return touched;
}

// ── the sync of one claimed inquiry ─────────────────────────────────────────

/** Process one inquiry that has been claimed (status 'processing', attempts already incremented). */
export async function syncInquiry(row: Inquiry, deps: Deps): Promise<Outcome> {
  const { hubspot: api, db, cfg } = deps;
  const now = deps.now ?? Date.now;
  const attempts = row.sync_attempts ?? 1;
  const marketing = row.marketing_consent ? 'opt_in_recorded_no_enrollment' : 'not_requested';

  const invalid = validateRow(row);
  if (invalid) {
    await db.patch(row.id, { sync_status: 'requires_attention', sync_error: invalid, locked_at: null, next_retry_at: null, alerted_at: null });
    await raiseAlert(deps, row.id, invalid);
    return { action: 'requires_attention', status: 'requires_attention', marketing, attempts, error: invalid };
  }

  try {
    const email = normalizeEmail(row.email);
    let contactId = clean(row.hubspot_contact_id);

    // 1. Contact: match by email, never duplicate, never overwrite non-blank CRM values.
    if (!contactId) {
      let existing = await api.findContactByEmail(email);
      let skipFill = false; // we know the contact exists but not its current values
      let createdBySync = false;
      if (!existing) {
        try {
          contactId = (await api.createContact(toContactProperties(row, { forCreate: true, cfg }))).id;
          createdBySync = true;
        } catch (err) {
          // Lost a race / search-index lag: HubSpot says the contact exists -> reuse it.
          if (err instanceof HubSpotError && err.status === 409) {
            existing = await api.findContactByEmail(email);
            if (!existing && err.existingId) { existing = { id: err.existingId, properties: {} }; skipFill = true; }
            if (!existing) throw err;
          } else throw err;
        }
      }
      if (existing) {
        contactId = existing.id;
        // Fill only properties that are blank in HubSpot AND provided by the form. Lifecycle stage and owner are never touched.
        const fill: Record<string, string> = {};
        const fillAnalytics: Record<string, string> = {}; // the integration's own properties: always the latest inquiry
        for (const [k, v] of Object.entries(toContactProperties(row, { forCreate: false, cfg }))) {
          if (ANALYTICS_NAMES.has(k)) fillAnalytics[k] = v;
          else if (k !== 'email' && blank(existing.properties[k])) fill[k] = v;
        }
        const toWrite = skipFill ? fillAnalytics : { ...fill, ...fillAnalytics };
        if (Object.keys(toWrite).length) await api.updateContact(contactId, toWrite);
        // If one of OUR earlier inquiries created this contact, this link inherits that fact (last one out deletes it).
        createdBySync = await db.contactCreatedBySync(contactId);
      }
      await db.patch(row.id, { hubspot_contact_id: contactId, hubspot_created_by_sync: createdBySync });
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
        if (matches.length === 1) { companyId = matches[0].id; companyStatus = 'matched'; }
        else if (matches.length > 1) companyStatus = 'ambiguous';
        else if (cfg.createCompanies && !blank(row.organization)) {
          companyId = (await api.createCompany({ name: clean(row.organization), domain: d.domain as string })).id;
          companyStatus = 'created';
        } else companyStatus = 'not_found';
        if (companyId) await api.associateContactWithCompany(contactId, companyId);
      }
      await db.patch(row.id, { company_status: companyStatus, hubspot_company_id: companyId || null });
      row.company_status = companyStatus;
      row.hubspot_company_id = companyId || null;
    }

    // 3. Note: exactly one per inquiry.
    let noteCreated = false;
    if (!row.hubspot_note_id) {
      const note = await api.createNote({
        body: buildNoteBody(row, cfg),
        timestampIso: new Date(row.created_at || now()).toISOString(),
        contactId,
        companyId: companyId || undefined,
      });
      await db.patch(row.id, { hubspot_note_id: note.id });
      row.hubspot_note_id = note.id;
      noteCreated = true;
    }

    // 4. Follow-up task, only when fully configured; otherwise it stays queued (visible on the dashboard).
    const followup = await syncFollowup(row, deps);

    await db.patch(row.id, { sync_status: 'synced', last_synced_at: new Date(now()).toISOString(), sync_error: null, locked_at: null, next_retry_at: null });
    return { action: 'synced', status: 'synced', contactId, companyStatus, noteCreated, followup, marketing, attempts };
  } catch (err) {
    const retryable = err instanceof HubSpotError ? err.retryable : true; // unknown / network errors are retried
    const message = sanitize(err instanceof HubSpotError ? `HubSpot ${err.status}: ${err.message}` : (err as Error)?.message || 'unknown error');
    const status = retryable && attempts < cfg.maxAttempts ? 'failed' : 'requires_attention';
    await db.patch(row.id, {
      sync_status: status, sync_error: message, locked_at: null,
      next_retry_at: status === 'failed' ? new Date(now() + retryDelayMs(attempts)).toISOString() : null,
      ...(status === 'requires_attention' ? { alerted_at: null } : {}),
    });
    if (status === 'requires_attention') await raiseAlert(deps, row.id, message);
    return { action: status, status, marketing, attempts, error: message };
  }
}

async function syncFollowup(row: Inquiry, deps: Deps): Promise<'created' | 'queued'> {
  const { hubspot: api, db, cfg } = deps;
  const now = deps.now ?? Date.now;
  if (row.hubspot_task_id) {
    if (row.followup_status !== 'created') await db.patch(row.id, { followup_status: 'created' });
    return 'created';
  }
  if (!followupConfigured(cfg) || !row.hubspot_contact_id) {
    if (row.followup_status !== 'queued') await db.patch(row.id, { followup_status: 'queued' });
    return 'queued';
  }
  try {
    const task = await api.createTask({
      subject: 'Follow up on website inquiry',
      body: `Follow up on website inquiry ${row.id}. See the associated note for details.`,
      dueIso: dueAtTenEastern(now(), cfg.taskDueDays as number),
      ownerId: cfg.taskOwnerId as string,
      contactId: row.hubspot_contact_id,
      companyId: row.hubspot_company_id || undefined,
    });
    await db.patch(row.id, { hubspot_task_id: task.id, followup_status: 'created' });
    row.hubspot_task_id = task.id;
    return 'created';
  } catch (err) {
    // Missing task permission / owner is a configuration gap, not a reason to fail the inquiry.
    if (err instanceof HubSpotError && [401, 403, 404].includes(err.status)) {
      await db.patch(row.id, { followup_status: 'queued' });
      return 'queued';
    }
    throw err;
  }
}

/** One alert per inquiry that needs a person; carries an id and a sanitised reason, never personal data. */
async function raiseAlert(deps: Deps, id: string, reason: string) {
  if (!deps.alert) return;
  try {
    await deps.alert(`3XMAG website: inquiry ${id.slice(0, 8)} needs attention (${sanitize(reason)}). Open the admin dashboard, HubSpot Sync card.`);
    await deps.db.patch(id, { alerted_at: new Date((deps.now ?? Date.now)()).toISOString() });
  } catch { /* an alert failure must never fail the sync */ }
}

// ── events ──────────────────────────────────────────────────────────────────

async function processClaimed(id: string, deps: Deps, force: boolean): Promise<Outcome> {
  const row = await deps.db.claim(id, force);
  if (!row) return { action: 'noop', reason: 'already synced, locked, or not due' };
  return syncInquiry(row, deps);
}

async function onInsert(rec: Partial<Inquiry>, deps: Deps): Promise<Outcome> {
  if (!rec.id) return { action: 'ignored', reason: 'no id' };
  return processClaimed(rec.id, deps, true); // the row is re-read inside claim(); the body is never trusted
}

async function onUpdate(payload: WebhookPayload, deps: Deps): Promise<Outcome> {
  const rec = payload.record;
  if (!rec?.id) return { action: 'ignored', reason: 'no record' };
  if (onlyBookkeepingChanged(payload.old_record, rec)) return { action: 'ignored', reason: 'bookkeeping-only update (loop guard)' };
  const changed = changedSyncedFields(payload.old_record, rec);
  if (changed.length === 0) return { action: 'ignored', reason: 'no synced field changed' };

  const row = await deps.db.getInquiry(rec.id);
  if (!row) return { action: 'ignored', reason: 'row no longer exists' };
  if (row.sync_status !== 'synced' || !row.hubspot_contact_id) return processClaimed(rec.id, deps, true); // not through the pipeline yet
  try {
    // A deliberate edit by staff: push the current values (non-blank only). The note is a record of the submission and is not rewritten.
    await deps.hubspot.updateContact(row.hubspot_contact_id, toContactProperties(row, { forCreate: false, cfg: deps.cfg }));
    return { action: 'updated', contactId: row.hubspot_contact_id };
  } catch (err) {
    if (err instanceof HubSpotError && err.status === 404) {
      // The contact was deleted in HubSpot: forget our ids and run the pipeline again.
      await deps.db.patch(row.id, {
        hubspot_contact_id: null, hubspot_created_by_sync: false, hubspot_company_id: null, hubspot_note_id: null,
        hubspot_task_id: null, company_status: null, followup_status: null, sync_status: 'pending',
      });
      return processClaimed(row.id, deps, true);
    }
    throw err;
  }
}

async function onDelete(old: Partial<Inquiry> | null | undefined, deps: Deps): Promise<Outcome> {
  if (!old?.id) return { action: 'ignored', reason: 'no old record' };
  const out: Outcome = { action: 'deleted', contact: 'none', file: 'none', note: 'none', task: 'none' };
  let failure: unknown = null;
  const gone = (err: unknown) => err instanceof HubSpotError && err.status === 404;

  if (old.kmz_file_path) {
    try { await deps.storage.removeFile(old.kmz_file_path); out.file = 'removed'; } catch { out.file = 'failed'; }
  }
  if (old.hubspot_task_id) {
    try { await deps.hubspot.deleteTask(old.hubspot_task_id); out.task = 'deleted'; } catch (err) { if (gone(err)) out.task = 'already gone'; else failure = err; }
  }
  if (old.hubspot_note_id) {
    try { await deps.hubspot.deleteNote(old.hubspot_note_id); out.note = 'deleted'; } catch (err) { if (gone(err)) out.note = 'already gone'; else failure = err; }
  }
  if (old.hubspot_contact_id) {
    try {
      const others = await deps.db.countOtherInquiriesForContact(old.hubspot_contact_id, old.id);
      if (others > 0) out.contact = 'kept (other inquiries still use it)';
      else if (!old.hubspot_created_by_sync && !deps.cfg.deleteExistingContacts) out.contact = 'kept (it existed in HubSpot before the website created anything)';
      else {
        try { await deps.hubspot.deleteContact(old.hubspot_contact_id); out.contact = 'deleted'; }
        catch (err) { if (gone(err)) out.contact = 'already gone'; else throw err; }
      }
    } catch (err) { failure = err; }
  }
  if (failure) throw failure; // surface it (after everything else was handled) so it shows in the function logs
  return out;
}

export async function handleInquiryEvent(payload: WebhookPayload, deps: Deps): Promise<Outcome> {
  if (payload.table && !['contact_inquiries', 'inquiries'].includes(payload.table)) return { action: 'ignored', reason: 'other table' };
  // Contacts copied IN from HubSpot are never sent back to HubSpot (no loops, no writes to HubSpot for them).
  if (payload.record?.source === 'hubspot' || payload.old_record?.source === 'hubspot') return { action: 'ignored', reason: 'copied from HubSpot' };
  switch (payload.type) {
    case 'INSERT': return onInsert(payload.record ?? {}, deps);
    case 'UPDATE': return onUpdate(payload, deps);
    case 'DELETE': return onDelete(payload.old_record, deps);
    default: return { action: 'ignored', reason: 'unknown event type' };
  }
}

/**
 * HubSpot -> Supabase deletions. When a contact has been deleted in HubSpot, delete the matching inquiry and its file here too.
 * Deleting is permanent, so it is slow and careful:
 *   - it only runs when the whole check of HubSpot succeeded (any failure changes nothing);
 *   - a contact must stay missing for `graceHours` (default 24) before anything is deleted. If it comes back (restored from
 *     HubSpot's recycle bin), the mark is cleared;
 *   - a contact that vanished but whose email still exists in HubSpot (a merge) is re-linked, never deleted;
 *   - if none of many linked contacts can be found, it assumes the wrong HubSpot account or token and changes nothing;
 *   - at most `maxDeletes` inquiries per run.
 * It only ever logs counts.
 */
export async function reconcileDeletedContacts(deps: Deps, opts: { graceHours?: number; maxDeletes?: number } = {}) {
  const graceMs = (opts.graceHours ?? 24) * 3_600_000;
  const maxDeletes = opts.maxDeletes ?? 5;
  const now = (deps.now ?? Date.now)();
  const out = { checked: 0, missing: 0, held: 0, restored: 0, relinked: 0, deleted: 0, filesRemoved: 0, note: '' };
  const rows = await deps.db.listLinkedInquiries();
  out.checked = rows.length;
  if (!rows.length) return out;

  const ids = [...new Set(rows.map((r) => r.hubspot_contact_id))];
  const found = new Set<string>();
  for (let i = 0; i < ids.length; i += 100) for (const id of await deps.hubspot.contactsExist(ids.slice(i, i + 100))) found.add(id);
  if (ids.length > 2 && found.size === 0) { out.note = 'none of the linked contacts were found: wrong HubSpot account or token? nothing was changed'; return out; }

  for (const row of rows) {
    if (found.has(row.hubspot_contact_id)) {
      if (row.hubspot_missing_since) { await deps.db.patch(row.id, { hubspot_missing_since: null }); out.restored++; }
      continue;
    }
    out.missing++;
    if (!row.hubspot_missing_since) { await deps.db.patch(row.id, { hubspot_missing_since: new Date(now).toISOString() }); out.held++; continue; }
    if (now - Date.parse(row.hubspot_missing_since) < graceMs) { out.held++; continue; }

    // the id is gone, but the same email still exists in HubSpot: most likely a merge. Keep the inquiry and follow the contact.
    const same = row.email ? await deps.hubspot.findContactByEmail(row.email) : null;
    if (same) { await deps.db.patch(row.id, { hubspot_contact_id: same.id, hubspot_missing_since: null }); out.relinked++; continue; }

    if (out.deleted >= maxDeletes) { out.note = `more than ${maxDeletes} deletions are waiting; the rest are handled in the next run`; continue; }
    if (row.kmz_file_path) {
      try { await deps.storage.removeFile(row.kmz_file_path); out.filesRemoved++; } catch { continue; } // keep the row until its file can go
    }
    await deps.db.deleteInquiry(row.id);
    out.deleted++;
  }
  return out;
}

/** Scheduled safety net (webhooks do not retry): process everything that is due, honouring backoff and locks. */
export async function retryDue(deps: Deps, { limit = 20 } = {}) {
  const rows = await deps.db.claimDue(limit);
  const result = { tried: rows.length, synced: 0, failed: 0, requiresAttention: 0 };
  for (const row of rows) {
    const out = await syncInquiry(row, deps);
    if (out.status === 'synced') result.synced++;
    else if (out.status === 'requires_attention') result.requiresAttention++;
    else result.failed++;
  }
  return result;
}
