// reconcile.ts: when a contact is deleted in HubSpot, anonymise that person's inquiries in Supabase.
//
// Pure logic (no Deno / network imports); side effects go through injected interfaces and are
// unit-tested in reconcile.test.ts exactly as they run in production.
//
// Direction is ONE WAY on purpose: HubSpot -> Supabase. Deleting an inquiry in Supabase never deletes
// anything in HubSpot (the contact may have other inquiries, deals and staff notes).
//
// Automatic deletion of personal data must never fire by mistake, so every guard below exists for a reason:
//   * Only a genuine 404 for the stored contact id counts as "missing". Any other failure (outage, rate limit,
//     expired key, network) is skipped: it can never be mistaken for a deletion.
//   * Before treating a contact as deleted we look the person up by email. If a contact with that email exists
//     (HubSpot merged two contacts, or the person was re-created) we RE-LINK to it instead of anonymising.
//   * A first sighting only records `hubspot_missing_since`. The rows are anonymised only if the contact is
//     STILL missing at least `graceMs` (default 1 hour) later. Reappearance clears the marker.
//   * Anonymise, never hard-delete: business fields (sector, location, budget, dates...) stay for statistics;
//     name, email, phone, message, company and files are removed.

import { HubSpotError, type ContactRecord } from './core.ts';

export interface ReconcileCandidate {
  id: string;
  email: string;
  hubspot_contact_id: string;
  hubspot_missing_since?: string | null;
  attachments?: Array<{ path?: string | null }> | null;
}

export interface ReconcileApi {
  /** true = exists, false = HubSpot answered 404. Anything else must THROW. */
  contactExists(contactId: string): Promise<boolean>;
  findContactByEmail(email: string): Promise<ContactRecord | null>;
}

export interface ReconcileStore {
  /** Synced, not yet anonymised rows with a stored contact id; least recently checked first. */
  candidates(limit: number): Promise<ReconcileCandidate[]>;
  markChecked(ids: string[]): Promise<void>;
  clearMissing(ids: string[]): Promise<void>;
  markMissing(ids: string[], sinceIso: string): Promise<void>;
  relink(ids: string[], newContactId: string): Promise<void>;
  /** Clears personal data, removes uploaded files, nulls HubSpot ids, sets anonymised_at. Returns rows changed. */
  anonymise(rows: ReconcileCandidate[]): Promise<number>;
}

export type ReconcileStats = {
  checked: number;      // distinct HubSpot contacts looked up
  stillThere: number;
  relinked: number;     // rows pointed at a surviving / re-created contact
  newlyMissing: number; // rows marked as missing (first sighting)
  anonymised: number;   // rows anonymised
  skippedOnError: number;
};

export const DEFAULT_GRACE_MS = 60 * 60 * 1000;

export async function reconcileDeletedContacts(
  api: ReconcileApi,
  store: ReconcileStore,
  opts: { limit?: number; graceMs?: number; now?: () => number } = {},
): Promise<ReconcileStats> {
  const now = opts.now ?? Date.now;
  const graceMs = opts.graceMs ?? DEFAULT_GRACE_MS;
  const stats: ReconcileStats = { checked: 0, stillThere: 0, relinked: 0, newlyMissing: 0, anonymised: 0, skippedOnError: 0 };

  const rows = await store.candidates(opts.limit ?? 25);
  const byContact = new Map<string, ReconcileCandidate[]>();
  for (const r of rows) {
    const list = byContact.get(r.hubspot_contact_id) ?? [];
    list.push(r);
    byContact.set(r.hubspot_contact_id, list);
  }

  for (const [contactId, group] of byContact) {
    const ids = group.map((r) => r.id);
    try {
      stats.checked++;
      if (await api.contactExists(contactId)) {
        await store.clearMissing(ids);
        await store.markChecked(ids);
        stats.stillThere++;
        continue;
      }

      // The stored id is gone. Is the PERSON still in HubSpot (merge / re-created)?
      const byEmail = await api.findContactByEmail(group[0].email.trim().toLowerCase());
      if (byEmail) {
        await store.relink(ids, byEmail.id);
        await store.markChecked(ids);
        stats.relinked += ids.length;
        continue;
      }

      // Really missing. First sighting: just record it. Later sighting past the grace period: anonymise.
      const sinceMs = group[0].hubspot_missing_since ? Date.parse(group[0].hubspot_missing_since) : NaN;
      if (Number.isFinite(sinceMs) && now() - sinceMs >= graceMs) {
        stats.anonymised += await store.anonymise(group);
      } else {
        if (!Number.isFinite(sinceMs)) {
          await store.markMissing(ids, new Date(now()).toISOString());
          stats.newlyMissing += ids.length;
        }
        await store.markChecked(ids);
      }
    } catch (err) {
      // Outage, rate limit, auth or database error: never treated as a deletion. Try again next run.
      stats.skippedOnError++;
      if (!(err instanceof HubSpotError) && !(err instanceof Error)) throw err;
    }
  }
  return stats;
}
