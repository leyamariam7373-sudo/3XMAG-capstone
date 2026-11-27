// scripts/lib/content-transfer.mjs: logic for moving website content between Supabase projects.
//
// Pure functions plus a small REST/storage client that takes an injectable `fetchImpl`, so the whole
// export -> import round trip is unit-tested against a fake server (scripts/content-transfer.test.mjs).
// The CLI (scripts/content-transfer.mjs) adds files, prompts and console output.
//
// What moves:    categories, projects (map entries), case_studies, site_content (text AND images: CMS photos are stored
//                inline as data URLs), content_revisions (edit history), and files in the `site-images` bucket.
// What never moves: inquiries, auth users. They hold personal data (inquiries live on in HubSpot),
//                or cannot be copied (passwords).
// Safety:        import only ever INSERTS or UPDATES by primary key; it never deletes anything in the target.

export const EXPORT_VERSION = 1;

/** Tables in dependency order: categories must exist before projects reference them. */
export const TABLES = [
  { name: 'categories', key: 'id' },
  { name: 'projects', key: 'id' },
  { name: 'case_studies', key: 'id' },
  { name: 'site_content', key: 'key' },
  { name: 'content_revisions', key: 'id' },
];

export const FILE_BUCKETS = ['site-images'];

const CONTENT_TYPES = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp',
  svg: 'image/svg+xml', avif: 'image/avif', pdf: 'application/pdf', json: 'application/json', txt: 'text/plain',
};
export const contentTypeFor = (p) => CONTENT_TYPES[String(p).split('.').pop().toLowerCase()] || 'application/octet-stream';

export const originOf = (url) => new URL(url).origin;

// ── pure helpers ────────────────────────────────────────────────────────────

/** Replace the source project's public storage origin with the target's, anywhere inside any value. */
export function rewriteStorageUrls(value, fromOrigin, toOrigin) {
  if (!fromOrigin || !toOrigin || fromOrigin === toOrigin) return value;
  const from = `${fromOrigin}/storage/v1/object/public/`;
  const to = `${toOrigin}/storage/v1/object/public/`;
  const walk = (v) => {
    if (typeof v === 'string') return v.includes(from) ? v.split(from).join(to) : v;
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    return v;
  };
  return walk(value);
}

export function countStorageReferences(value, origin) {
  if (!origin) return 0;
  const needle = `${origin}/storage/v1/object/public/`;
  return (JSON.stringify(value).split(needle).length - 1);
}

/** Split rows into batches bounded by row count AND approximate payload size (images are large). */
export function chunkBySize(rows, { maxRows = 200, maxBytes = 3_000_000 } = {}) {
  const chunks = [];
  let cur = [];
  let bytes = 0;
  for (const row of rows) {
    const size = JSON.stringify(row).length;
    if (cur.length && (cur.length >= maxRows || bytes + size > maxBytes)) { chunks.push(cur); cur = []; bytes = 0; }
    cur.push(row);
    bytes += size;
  }
  if (cur.length) chunks.push(cur);
  return chunks;
}

/** @returns {{ ok: boolean, errors: string[], warnings: string[] }} */
export function validateExport(data) {
  const errors = [];
  const warnings = [];
  if (!data || typeof data !== 'object') return { ok: false, errors: ['export file is not an object'], warnings };
  if (data.version !== EXPORT_VERSION) errors.push(`unsupported export version ${data.version} (this tool reads version ${EXPORT_VERSION})`);
  if (!data.source?.origin) errors.push('export has no source origin');
  for (const t of TABLES) {
    const rows = data.tables?.[t.name];
    if (!Array.isArray(rows)) { errors.push(`table "${t.name}" is missing`); continue; }
    const seen = new Set();
    rows.forEach((r, i) => {
      if (r?.[t.key] === undefined || r?.[t.key] === null || r?.[t.key] === '') errors.push(`${t.name}[${i}] has no ${t.key}`);
      else if (seen.has(r[t.key])) errors.push(`${t.name} has a duplicate ${t.key}: ${String(r[t.key]).slice(0, 40)}`);
      else seen.add(r[t.key]);
    });
  }
  if (!errors.length) {
    const cats = new Set(data.tables.categories.map((c) => c.id));
    const orphans = data.tables.projects.filter((p) => p.category_id && !cats.has(p.category_id));
    if (orphans.length) warnings.push(`${orphans.length} project(s) reference a category that is not in the export (their category will be cleared by the database)`);
  }
  if (data.tables?.projects?.some((p) => p.private_notes || p.private_details)) {
    warnings.push('projects contain private admin notes; keep the export folder private');
  }
  return { ok: errors.length === 0, errors, warnings };
}

export function summarise(data) {
  return {
    ...Object.fromEntries(TABLES.map((t) => [t.name, data.tables?.[t.name]?.length ?? 0])),
    files: data.files?.length ?? 0,
    storageReferences: countStorageReferences(data.tables, data.source?.origin),
  };
}

// ── REST / storage client (works on any Supabase project given its URL and a service key) ──

export function createClient({ url, key, fetchImpl = fetch }) {
  const base = url.replace(/\/$/, '');
  // New-style keys (sb_secret_...) are not JWTs and go in apikey only; legacy service_role keys are JWTs.
  const auth = { apikey: key, ...(key.startsWith('sb_') ? {} : { Authorization: `Bearer ${key}` }) };
  const call = (path, init = {}) => fetchImpl(`${base}${path}`, { ...init, headers: { ...auth, ...(init.headers || {}) } });
  return { base, origin: originOf(base), call };
}

async function ok(res, what) {
  if (res.ok) return res;
  const text = await res.text().catch(() => '');
  throw new Error(`${what} failed (HTTP ${res.status}): ${text.slice(0, 200)}`);
}

export async function readTable(client, table, key, pageSize = 500) {
  const out = [];
  for (let from = 0; ; from += pageSize) {
    const res = await ok(await client.call(`/rest/v1/${table}?select=*&order=${key}.asc`, {
      headers: { Range: `${from}-${from + pageSize - 1}`, 'Range-Unit': 'items' },
    }), `reading ${table}`);
    const rows = await res.json();
    out.push(...rows);
    if (rows.length < pageSize) return out;
  }
}

export async function countRows(client, table) {
  const res = await ok(await client.call(`/rest/v1/${table}?select=*`, {
    method: 'HEAD', headers: { Prefer: 'count=exact', Range: '0-0', 'Range-Unit': 'items' },
  }), `counting ${table}`);
  const total = (res.headers.get('content-range') || '').split('/')[1];
  return Number(total);
}

/** Insert or update by primary key. Never deletes. */
export async function upsertRows(client, table, key, rows, { onChunk } = {}) {
  let done = 0;
  for (const chunk of chunkBySize(rows)) {
    await ok(await client.call(`/rest/v1/${table}?on_conflict=${key}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(chunk),
    }), `writing ${table}`);
    done += chunk.length;
    if (onChunk) onChunk(done, rows.length);
  }
  return done;
}

export async function listFilesRecursive(client, bucket, prefix = '') {
  const files = [];
  for (let offset = 0; ; offset += 1000) {
    const res = await ok(await client.call(`/storage/v1/object/list/${bucket}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefix, limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } }),
    }), `listing ${bucket}`);
    const entries = await res.json();
    for (const e of entries) {
      const full = prefix ? `${prefix}/${e.name}` : e.name;
      if (e.id === null || e.id === undefined) files.push(...(await listFilesRecursive(client, bucket, full))); // folder
      else files.push({ bucket, path: full, size: e.metadata?.size ?? null });
    }
    if (entries.length < 1000) return files;
  }
}

export async function downloadFile(client, bucket, path) {
  const res = await ok(await client.call(`/storage/v1/object/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`), `downloading ${bucket}/${path}`);
  return new Uint8Array(await res.arrayBuffer());
}

export async function uploadFile(client, bucket, path, bytes) {
  await ok(await client.call(`/storage/v1/object/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`, {
    method: 'POST', headers: { 'Content-Type': contentTypeFor(path), 'x-upsert': 'true' }, body: bytes,
  }), `uploading ${bucket}/${path}`);
}

// ── orchestration (no console, no filesystem: the CLI does that) ────────────

/** @returns {Promise<{ data: object, fileBytes: Map<string, Uint8Array> }>} */
export async function exportAll(client, { now = () => new Date() } = {}) {
  const tables = {};
  for (const t of TABLES) tables[t.name] = await readTable(client, t.name, t.key);
  const files = [];
  const fileBytes = new Map();
  for (const bucket of FILE_BUCKETS) {
    for (const f of await listFilesRecursive(client, bucket)) {
      const bytes = await downloadFile(client, f.bucket, f.path);
      files.push({ bucket: f.bucket, path: f.path, bytes: bytes.length });
      fileBytes.set(`${f.bucket}/${f.path}`, bytes);
    }
  }
  return {
    data: { version: EXPORT_VERSION, exportedAt: now().toISOString(), source: { origin: client.origin }, tables, files },
    fileBytes,
  };
}

/** Plan only: what an import would write. Nothing is touched. */
export function planImport(data, targetOrigin) {
  const sum = summarise(data);
  return { ...sum, rewritesStorageUrls: data.source.origin !== targetOrigin && sum.storageReferences > 0, from: data.source.origin, to: targetOrigin };
}

/** Apply an import. Order matters (categories before projects). Returns before/after counts for verification. */
export async function importAll(client, data, getBytes, { onProgress = () => {} } = {}) {
  const rewritten = rewriteStorageUrls(data.tables, data.source.origin, client.origin);
  for (const t of TABLES) {
    onProgress(`writing ${t.name} (${rewritten[t.name].length})`);
    await upsertRows(client, t.name, t.key, rewritten[t.name]);
  }
  for (const f of data.files) {
    onProgress(`uploading ${f.bucket}/${f.path}`);
    await uploadFile(client, f.bucket, f.path, await getBytes(f));
  }
  const after = {};
  for (const t of TABLES) after[t.name] = await countRows(client, t.name);
  return { after };
}
