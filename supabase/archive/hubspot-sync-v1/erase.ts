// erase.ts: "erase a person" (privacy erasure) across HubSpot and Supabase.
//
// Pure logic (no Deno / network imports); side effects go through injected interfaces so it is
// unit-tested in core.test.ts exactly as it runs in production.
//
// Safety design:
//   * DRY RUN by default: nothing is deleted unless `confirm` is true.
//   * Operator-only: index.ts requires the cron secret.
//   * Inquiries are quarantined first (sync_status = 'skipped') so no retry can re-create the contact mid-erase.
//   * Supabase rows and files are deleted ONLY after every HubSpot deletion succeeded. If HubSpot fails,
//     the rows stay (quarantined) so the same command can simply be run again.
//   * Erasure = ANONYMISE THEN DELETE. Personal data is overwritten in HubSpot first, then the record is deleted
//     with a normal delete. We deliberately do NOT use HubSpot's permanent GDPR delete, because that can block
//     the same email from ever being created again. The recycle-bin copy holds no personal data.
//   * Companies are never deleted (they are shared by other people).
//   * The audit log stores a SHA-256 hash of the email, never the address, names or message text.

import { HubSpotError, normalizeEmail, sanitize } from './core.ts';

export interface ErasableInquiry {
  id: string;
  hubspot_contact_id?: string | null;
  hubspot_note_id?: string | null;
  hubspot_task_id?: string | null;
  attachments?: Array<{ path?: string | null }> | null;
}

export interface HubSpotEraseApi {
  findContactByEmail(email: string): Promise<{ id: string } | null>;
  /** Overwrite the note text with a placeholder (so the recycle-bin copy holds no personal data). */
  scrubNote(id: string): Promise<void>;
  deleteNote(id: string): Promise<void>;
  scrubTask(id: string): Promise<void>;
  deleteTask(id: string): Promise<void>;
  /** Blank personal properties and replace the email with a random placeholder, freeing the real address. */
  scrubContact(id: string, placeholderEmail: string): Promise<void>;
  /** Normal delete (recycle bin). Never the permanent GDPR delete. */
  deleteContact(id: string): Promise<void>;
}

export interface EraseStore {
  /** Exact, case-insensitive email match. */
  findInquiriesByEmail(email: string): Promise<ErasableInquiry[]>;
  quarantine(ids: string[]): Promise<void>;
  removeFiles(paths: string[]): Promise<number>;
  deleteInquiries(ids: string[]): Promise<number>;
  logErasure(entry: ErasureLogEntry): Promise<void>;
}

export type ErasureLogEntry = {
  email_sha256: string;
  inquiries_deleted: number;
  hubspot_contacts_deleted: number;
  hubspot_notes_deleted: number;
  hubspot_tasks_deleted: number;
  files_deleted: number;
  complete: boolean;
  error: string | null;
};

export type ErasePlan = { inquiries: number; hubspotContacts: number; hubspotNotes: number; hubspotTasks: number; files: number };

export type EraseResult =
  | { ok: false; error: string }
  | { ok: true; dryRun: true; plan: ErasePlan }
  | { ok: true; dryRun: false; complete: boolean; plan: ErasePlan; deleted: ErasePlan; error?: string };

export async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const gone = (err: unknown) => err instanceof HubSpotError && err.status === 404; // already deleted = success

export async function erasePerson(
  input: { email: unknown; confirm?: boolean },
  api: HubSpotEraseApi,
  store: EraseStore,
): Promise<EraseResult> {
  const email = normalizeEmail(input.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: 'a valid email is required' };

  const rows = await store.findInquiriesByEmail(email);

  // Everything HubSpot-side that belongs to this person: ids we stored, plus a fresh lookup by email.
  const contactIds = new Set<string>();
  const noteIds = new Set<string>();
  const taskIds = new Set<string>();
  for (const r of rows) {
    if (r.hubspot_contact_id) contactIds.add(r.hubspot_contact_id);
    if (r.hubspot_note_id) noteIds.add(r.hubspot_note_id);
    if (r.hubspot_task_id) taskIds.add(r.hubspot_task_id);
  }
  const found = await api.findContactByEmail(email);
  if (found) contactIds.add(found.id);

  const files = rows.flatMap((r) => (r.attachments || []).map((a) => a?.path).filter((p): p is string => Boolean(p)));
  const plan: ErasePlan = {
    inquiries: rows.length, hubspotContacts: contactIds.size, hubspotNotes: noteIds.size, hubspotTasks: taskIds.size, files: files.length,
  };

  if (!input.confirm) return { ok: true, dryRun: true, plan };

  const deleted: ErasePlan = { inquiries: 0, hubspotContacts: 0, hubspotNotes: 0, hubspotTasks: 0, files: 0 };
  let error: string | undefined;

  // 1. Stop any sync from touching these rows (and re-creating the contact) while we work.
  if (rows.length) await store.quarantine(rows.map((r) => r.id));

  // 2. HubSpot first: notes, tasks, then the contact itself (permanent).
  try {
    for (const id of noteIds) { try { await api.scrubNote(id); await api.deleteNote(id); deleted.hubspotNotes++; } catch (e) { if (!gone(e)) throw e; } }
    for (const id of taskIds) { try { await api.scrubTask(id); await api.deleteTask(id); deleted.hubspotTasks++; } catch (e) { if (!gone(e)) throw e; } }
    for (const id of contactIds) {
      try {
        await api.scrubContact(id, `erased-${crypto.randomUUID()}@example.com`);
        await api.deleteContact(id);
        deleted.hubspotContacts++;
      } catch (e) { if (!gone(e)) throw e; }
    }
  } catch (e) {
    error = sanitize(e instanceof HubSpotError ? `HubSpot ${e.status}: ${e.message}` : (e as Error)?.message);
  }

  // 3. Supabase only after HubSpot fully succeeded; otherwise keep the rows so the erase can be re-run.
  if (!error && rows.length) {
    try {
      deleted.files = files.length ? await store.removeFiles(files) : 0;
      deleted.inquiries = await store.deleteInquiries(rows.map((r) => r.id));
    } catch (e) {
      error = sanitize((e as Error)?.message || 'storage/database error');
    }
  }

  const complete = !error;
  await store.logErasure({
    email_sha256: await sha256Hex(email),
    inquiries_deleted: deleted.inquiries,
    hubspot_contacts_deleted: deleted.hubspotContacts,
    hubspot_notes_deleted: deleted.hubspotNotes,
    hubspot_tasks_deleted: deleted.hubspotTasks,
    files_deleted: deleted.files,
    complete,
    error: error ?? null,
  });

  return { ok: true, dryRun: false, complete, plan, deleted, ...(error ? { error } : {}) };
}
