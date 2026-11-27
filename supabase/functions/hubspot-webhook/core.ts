// core.ts: when a contact is deleted in HubSpot, delete the matching website inquiries and their uploaded files.
// (Pure logic: no Deno, network or database imports.)
//
// This endpoint is public (HubSpot cannot send a Supabase login) and it deletes data, so the first thing it does is verify
// that the request really came from HubSpot: an HMAC-SHA256 signature (X-HubSpot-Signature-v3) over the method, the full
// URL, the raw body and a timestamp, computed with your HubSpot app's client secret. Requests older than 5 minutes are
// rejected, so a captured request cannot be replayed later.

const MAX_AGE_MS = 5 * 60 * 1000;

/** HubSpot v3 signs the URI with this fixed set of percent-escapes decoded (and nothing else). */
export function decodeHubSpotUri(uri: string): string {
  return uri
    .replace(/%3A/gi, ':').replace(/%2F/gi, '/').replace(/%3F/gi, '?').replace(/%40/gi, '@').replace(/%21/gi, '!')
    .replace(/%24/gi, '$').replace(/%27/gi, "'").replace(/%28/gi, '(').replace(/%29/gi, ')').replace(/%2A/gi, '*')
    .replace(/%2C/gi, ',').replace(/%3B/gi, ';');
}

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

export async function signatureV3(secret: string, method: string, uri: string, body: string, timestamp: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const source = `${method}${decodeHubSpotUri(uri)}${body}${timestamp}`;
  return toBase64(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(source))));
}

/** Constant-time comparison so the signature cannot be guessed from response timing. */
export function safeEqual(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

export async function verifyHubSpotRequest(args: {
  secret: string; method: string; uri: string; body: string;
  timestamp: string | null; signature: string | null; nowMs?: number;
}): Promise<{ ok: boolean; reason?: string }> {
  const { secret, method, uri, body, timestamp, signature } = args;
  if (!secret) return { ok: false, reason: 'client secret not configured' };
  if (!timestamp || !signature) return { ok: false, reason: 'missing signature headers' };
  const ts = Number(timestamp);
  const now = args.nowMs ?? Date.now();
  if (!Number.isFinite(ts) || Math.abs(now - ts) > MAX_AGE_MS) return { ok: false, reason: 'timestamp too old or invalid' };
  const expected = await signatureV3(secret, method, uri, body, timestamp);
  return safeEqual(expected, signature) ? { ok: true } : { ok: false, reason: 'signature mismatch' };
}

export type HubSpotEvent = { subscriptionType?: string; objectId?: number | string };
const DELETION_TYPES = new Set(['contact.deletion', 'contact.privacyDeletion']);

export interface InquiryStore {
  findByHubspotId(contactId: string): Promise<Array<{ id: string; kmz_file_path?: string | null }>>;
  deleteRows(ids: string[]): Promise<number>;
}
export interface FileStore { removeFile(path: string): Promise<void> }

/**
 * For each deleted contact: remove its inquiries' files, then the inquiry rows.
 * Deleting a row fires the database webhook too; that call finds nothing left to do, so it is harmless.
 */
export async function handleContactDeletions(events: unknown, db: InquiryStore, files: FileStore) {
  const result = { deletionEvents: 0, inquiriesDeleted: 0, filesRemoved: 0, filesFailed: 0 };
  if (!Array.isArray(events)) return result;
  for (const raw of events as HubSpotEvent[]) {
    if (!raw || !DELETION_TYPES.has(String(raw.subscriptionType)) || raw.objectId === undefined || raw.objectId === null) continue;
    result.deletionEvents++;
    const rows = await db.findByHubspotId(String(raw.objectId));
    if (!rows.length) continue;
    for (const r of rows) {
      if (!r.kmz_file_path) continue;
      try { await files.removeFile(r.kmz_file_path); result.filesRemoved++; } catch { result.filesFailed++; }
    }
    result.inquiriesDeleted += await db.deleteRows(rows.map((r) => r.id));
  }
  return result;
}
