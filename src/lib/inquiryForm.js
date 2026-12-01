/**
 * inquiryForm.js: the rules of the consultation wizard, kept separate from the screen so they can be unit-tested.
 *
 * Six short steps: 1 Contact, 2 Organisation, 3 Project, 4 Description, 5 Requirements, 6 Files and notes.
 * Nothing here touches React, the network or a database.
 */

export const STEPS = [
  { num: 1, key: 'contact', label: 'Contact', title: 'Contact Details', blurb: 'How should our team reach you?' },
  { num: 2, key: 'organization', label: 'Organisation', title: 'Your Organisation', blurb: 'Tell us about your organisation and the industry you work in.' },
  { num: 3, key: 'project', label: 'Project', title: 'Your Project', blurb: 'Tell us about your project. Please do not include sensitive coordinates or confidential files.' },
  { num: 4, key: 'description', label: 'Description', title: 'Project Description', blurb: '' },
  { num: 5, key: 'requirements', label: 'Requirements', title: 'Requirements', blurb: 'Not sure which services you need? Leave them blank and we will review the options with you.' },
  { num: 6, key: 'files', label: 'Files', title: 'Files and Notes', blurb: 'Optional. Add anything that helps us understand the site.' },
];
export const TOTAL_STEPS = STEPS.length;

export const TIMELINE_OPTIONS = ['Known date', 'Flexible', 'Exploring options'];
export const BUDGET_OPTIONS = ['Not yet defined', 'Under $25,000', '$25,000 – $50,000', '$50,000 – $100,000', '$100,000 – $250,000', '$250,000+'];

/** The timeline as it is stored and sent to HubSpot: a known date travels with it. */
export const timelineText = (d) => (d.timeline === 'Known date' && d.timelineDate ? `Known date: ${d.timelineDate}` : d.timeline);

export const emptyForm = () => ({
  // Step 1: Contact
  name: '', email: '', phone: '', preferredContactMethod: '',
  // Step 2: Organisation
  organization: '', jobTitle: '', industry: '',
  // Step 3: Project
  projectName: '', projectLocation: '', projectType: '',
  // Step 4: Description
  projectDescription: '',
  // Step 5: Requirements
  servicesOfInterest: [], timeline: '', timelineDate: '', budgetRange: '',
  // Step 6: Files and notes
  areaOfInterestFiles: [], // File objects: never saved in the draft (browsers cannot serialise them)
  comments: '',
  marketingConsent: false, // never saved in the draft: consent must be given freshly
});

// The written answers that have no database column of their own travel together in the enquiry's message, which is
// stored and shown on the HubSpot note. Together their length limits stay under the database's 10,000 characters.
const MESSAGE_PARTS = [
  ['Project name', 'projectName'],
  ['Project description', 'projectDescription'],
  ['Additional requirements or notes', 'comments'],
];
export const messageText = (d) => MESSAGE_PARTS
  .map(([label, key]) => [label, String(d[key] || '').trim()])
  .filter(([, value]) => value)
  .map(([label, value]) => `${label}: ${value}`)
  .join('\n\n');

// ── file (one area-of-interest file per inquiry) ───────────────────────────

export const FILE_RULES = {
  maxFiles: 1,
  maxBytes: 50 * 1024 * 1024,                 // also enforced by the storage bucket
  extensions: ['.kmz', '.kml', '.zip'],       // a shapefile is sent as ONE .zip of its parts; also enforced by the database
};

export const extensionOf = (name) => {
  const i = String(name).lastIndexOf('.');
  return i < 0 ? '' : String(name).slice(i).toLowerCase();
};

export const formatBytes = (n) => {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
};

/**
 * Decide whether a newly chosen file can be used. With one file per inquiry, a new valid file REPLACES the old one;
 * an invalid file is rejected with a plain-language reason and the current file is kept.
 * @returns {{ files: Array<{name:string,size:number}>, errors: string[] }}
 */
export function addFiles(existing, incoming, rules = FILE_RULES) {
  const errors = [];
  let files = [...existing];
  for (const f of incoming) {
    const ext = extensionOf(f.name);
    if (!rules.extensions.includes(ext)) {
      errors.push(`"${f.name}" was not added: ${ext || 'this file type'} is not supported. Use a KMZ, a KML or a ZIP file. A shapefile goes in one ZIP.`);
    } else if (f.size === 0) {
      errors.push(`"${f.name}" was not added: the file is empty.`);
    } else if (f.size > rules.maxBytes) {
      errors.push(`"${f.name}" was not added: it is ${formatBytes(f.size)} and the limit is ${formatBytes(rules.maxBytes)}.`);
    } else if (rules.maxFiles === 1) {
      files = [f]; // replaces the previous choice
    } else if (files.some((x) => x.name === f.name && x.size === f.size)) {
      // the same file chosen twice: ignore
    } else if (files.length >= rules.maxFiles) {
      errors.push(`"${f.name}" was not added: you can attach up to ${rules.maxFiles} files.`);
    } else {
      files.push(f);
    }
  }
  return { files, errors };
}

export const removeFile = (files, index) => files.filter((_, i) => i !== index);

// ── validation ──────────────────────────────────────────────────────────────

/** Accepts example.com, www.example.com or https://example.com/path */
export const looksLikeDomain = (v) => {
  const host = String(v).trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/^www\./, '').split(/[/?#]/)[0];
  return /^([a-z0-9-]+\.)+[a-z]{2,}$/.test(host);
};

/** @returns {Record<string,string>} field -> message (empty object = step is valid) */
export function validateStep(step, d) {
  const e = {};
  if (step === 1) {
    if (!d.name.trim()) e.name = 'Your name is required.';
    if (!d.email.trim()) e.email = 'Email address is required.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) e.email = 'Please provide a valid email address.';
  }
  if (step === 2) {
    if (!d.organization.trim()) e.organization = 'Organisation is required.';
    if (!d.industry) e.industry = 'Industry selection is required.';
  }
  if (step === 3) {
    if (!d.projectLocation.trim()) e.projectLocation = 'Project location is required.';
    if (!d.projectType.trim()) e.projectType = 'Project type or service is required.';
  }
  if (step === 5) {
    if (!d.timeline) e.timeline = 'Choose a desired timeline.';
    // budget is optional: it must never block a first enquiry
  }
  // steps 4 (description) and 6 (files, notes, marketing choice) are entirely optional
  return e;
}

/** First step with a problem (so a final submit can jump the visitor back to it), or null. */
export function firstInvalidStep(d) {
  for (let s = 1; s <= TOTAL_STEPS; s++) {
    const errors = validateStep(s, d);
    if (Object.keys(errors).length) return { step: s, errors };
  }
  return null;
}

// ── draft (survives a page refresh; never holds files or consent) ───────────

export const DRAFT_KEY = '3xmag_inquiry_draft_v1';
export const DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function serializeDraft(data, step, now = Date.now()) {
  const { areaOfInterestFiles, marketingConsent, ...safe } = data; // eslint-disable-line no-unused-vars
  return JSON.stringify({ v: 1, savedAt: now, step, data: safe });
}

/** @returns {{ data: object, step: number, savedAt: number } | null} null when absent, expired, or not trustworthy */
export function restoreDraft(raw, now = Date.now()) {
  if (!raw) return null;
  let parsed;
  try { parsed = JSON.parse(raw); } catch { return null; }
  if (!parsed || parsed.v !== 1 || typeof parsed.savedAt !== 'number') return null;
  if (now - parsed.savedAt > DRAFT_TTL_MS || parsed.savedAt > now + 60_000) return null;
  const base = emptyForm();
  const data = { ...base };
  // Only known fields, only the right types: a tampered or older draft can never inject anything else.
  for (const key of Object.keys(base)) {
    if (key === 'areaOfInterestFiles' || key === 'marketingConsent') continue;
    const v = parsed.data?.[key];
    if (Array.isArray(base[key])) { if (Array.isArray(v) && v.every((x) => typeof x === 'string')) data[key] = v; }
    else if (typeof v === 'string') data[key] = v;
  }
  // a choice that is no longer offered is asked again
  if (!TIMELINE_OPTIONS.includes(data.timeline)) data.timeline = '';
  if (!BUDGET_OPTIONS.includes(data.budgetRange)) data.budgetRange = '';
  const step = Number.isInteger(parsed.step) && parsed.step >= 1 && parsed.step <= TOTAL_STEPS ? parsed.step : 1;
  const hasContent = Object.entries(data).some(([k, v]) => (Array.isArray(v) ? v.length : v !== base[k]));
  return hasContent ? { data, step, savedAt: parsed.savedAt } : null;
}

// ── submission helpers ──────────────────────────────────────────────────────

/** A real UUID: the storage rules require the first folder of an upload to be one. */
export function newUuid(c = globalThis.crypto) {
  if (c?.randomUUID) return c.randomUUID();
  const b = new Uint8Array(16);
  c.getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40; // version 4
  b[8] = (b[8] & 0x3f) | 0x80; // variant
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

const CONTENT_TYPES = {
  '.kml': 'application/vnd.google-earth.kml+xml',
  '.kmz': 'application/vnd.google-earth.kmz',
  '.zip': 'application/zip',
};
export const contentTypeFor = (name) => CONTENT_TYPES[extensionOf(name)] || 'application/octet-stream';

/**
 * Where the chosen file will be stored: `<random UUID>-<safe original name>` in the inquiry-files bucket.
 * The random UUID makes the permanent public link impossible to guess.
 * @returns {{ name: string, path: string, contentType: string }}
 */
export function planUpload(file, uuid = newUuid()) {
  const ext = extensionOf(file.name);
  const stem = file.name.slice(0, file.name.length - ext.length).replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^\.+/, '').slice(0, 120) || 'file';
  return { name: file.name, path: `${uuid}-${stem}${ext}`, contentType: file.type || contentTypeFor(file.name) };
}
