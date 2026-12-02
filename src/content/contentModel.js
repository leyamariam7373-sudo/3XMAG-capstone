/**
 * contentModel.js: pure rules for website content (no React, no network, unit-tested).
 *
 * Shape (same as the site_content table, grouped by section):
 *   { [section]: { [key]: { label, type, draft, published, alt, publishedAlt } } }
 *
 * `draft` / `alt` are what the admin is editing; `published` / `publishedAlt` are what visitors see.
 */

import { FIELDS, FIELD_LIST } from './siteContentSchema.js';

/** Key names used by the previous editor. */
const RENAMED_KEYS = {
  'methods.mag.photo': 'methods.uav_mag.photo',
  'hardware.drone.photo_propulsion': 'hardware.drone.photo_frame',
};

// Nothing is filled in until an admin saves something: '' means "show the built-in text or image" (see readValue).
const itemFor = (f) => ({
  label: f.label,
  type: f.type,
  draft: '',
  published: '',
  ...(f.type === 'image' ? { alt: '', publishedAlt: '' } : {}),
});

export function buildInitialContent() {
  const content = {};
  for (const f of FIELD_LIST) {
    if (!content[f.section]) content[f.section] = {};
    content[f.section][f.key] = itemFor(f);
  }
  return content;
}

export const getItem = (content, key) => content?.[FIELDS[key]?.section]?.[key];

/** True when something about this item has not been published yet. */
export function isChanged(item) {
  if (!item || typeof item !== 'object') return false;
  if (item.draft !== item.published) return true;
  return item.alt !== undefined && item.publishedAlt !== undefined && item.alt !== item.publishedAlt;
}

/** [{ section, key, item }] for every unpublished change. */
export function listChanges(content) {
  const out = [];
  for (const [section, items] of Object.entries(content || {})) {
    for (const [key, item] of Object.entries(items || {})) if (isChanged(item)) out.push({ section, key, item });
  }
  return out;
}

const withItem = (content, section, key, item) => ({ ...content, [section]: { ...(content[section] || {}), [key]: item } });

export function setDraft(content, key, value) {
  const f = FIELDS[key];
  if (!f) return content;
  return withItem(content, f.section, key, { ...(getItem(content, key) || itemFor(f)), draft: value });
}

export function setAlt(content, key, alt) {
  const f = FIELDS[key];
  if (!f) return content;
  const item = getItem(content, key) || itemFor(f);
  return withItem(content, f.section, key, { ...item, publishedAlt: item.publishedAlt ?? item.alt ?? f.alt ?? '', alt });
}

export function discardDraft(content, key) {
  const f = FIELDS[key];
  const item = getItem(content, key);
  if (!f || !item) return content;
  return withItem(content, f.section, key, {
    ...item, draft: item.published, ...(item.publishedAlt !== undefined ? { alt: item.publishedAlt } : {}),
  });
}

/** Only the changed items, in the shape publishSiteContent() expects. */
export function changedContent(content) {
  const out = {};
  for (const { section, key, item } of listChanges(content)) {
    if (!out[section]) out[section] = {};
    out[section][key] = item;
  }
  return out;
}

/**
 * After a successful publish of `sent`, mark exactly those values as live. An edit typed while the publish was in
 * flight stays an unpublished change.
 */
export function markPublished(content, sent) {
  let next = content;
  for (const [section, items] of Object.entries(sent || {})) {
    for (const [key, item] of Object.entries(items)) {
      const current = next[section]?.[key];
      if (!current) continue;
      next = withItem(next, section, key, {
        ...current, published: item.draft, ...(item.alt !== undefined ? { publishedAlt: item.alt } : {}),
      });
    }
  }
  return next;
}

/** Apply what the database says is published. An unpublished local edit is kept. */
export function mergeRemote(local, remote) {
  let next = local || buildInitialContent();
  for (const [section, items] of Object.entries(remote || {})) {
    for (const [rawKey, row] of Object.entries(items || {})) {
      const key = RENAMED_KEYS[rawKey] || rawKey;
      const f = FIELDS[key];
      if (!f || f.section !== section) continue; // retired keys are ignored
      const item = getItem(next, key) || itemFor(f);
      const dirtyValue = item.draft !== item.published;
      const published = row.published ?? item.published;
      const merged = { ...item, published, draft: dirtyValue ? item.draft : published };
      if (f.type === 'image') {
        const publishedAlt = row.alt || '';
        const dirtyAlt = item.publishedAlt !== undefined && item.alt !== item.publishedAlt;
        merged.publishedAlt = publishedAlt;
        merged.alt = dirtyAlt ? item.alt : publishedAlt;
      }
      next = withItem(next, section, key, merged);
    }
  }
  // Something published earlier that the database no longer holds (removed, or the database was reset) must not live
  // on in this browser. An edit that was never published is kept.
  const held = new Set(Object.values(remote || {}).flatMap((items) => Object.keys(items || {}).map((k) => RENAMED_KEYS[k] || k)));
  for (const [section, items] of Object.entries(next || {})) {
    for (const [key, item] of Object.entries(items || {})) {
      if (held.has(key) || !FIELDS[key]) continue;
      const clean = buildInitialContent()[section]?.[key];
      if (!clean) continue;
      next = withItem(next, section, key, isChanged(item) ? { ...clean, draft: item.draft, ...(item.alt !== undefined ? { alt: item.alt } : {}) } : clean);
    }
  }
  return next;
}

/** What to keep on this device: only items that differ from the built-in defaults. */
export function toStored(content) {
  const out = {};
  for (const f of FIELD_LIST) {
    const item = getItem(content, f.key);
    if (!item) continue;
    const base = itemFor(f);
    if (['draft', 'published', 'alt', 'publishedAlt'].every((p) => item[p] === base[p])) continue;
    out[f.key] = { draft: item.draft, published: item.published, alt: item.alt, publishedAlt: item.publishedAlt };
  }
  return out;
}

export function fromStored(stored) {
  let content = buildInitialContent();
  for (const [key, saved] of Object.entries(stored || {})) {
    const f = FIELDS[key];
    if (!f || !saved) continue;
    const item = { ...getItem(content, key) };
    for (const p of ['draft', 'published', 'alt', 'publishedAlt']) if (typeof saved[p] === 'string') item[p] = saved[p];
    content = withItem(content, f.section, key, item);
  }
  return content;
}

/**
 * The value of a field.
 *   'published' (visitors) and 'draft' (admin preview): an empty value falls back to the built-in default.
 *   'editor': exactly what has been saved, '' when nothing has. Optional slots have an empty default.
 */
export function readValue(content, key, mode = 'published') {
  const f = FIELDS[key];
  if (!f) return '';
  if (mode === 'editor') return getItem(content, key)?.draft ?? '';
  const value = getItem(content, key)?.[mode];
  // Nothing saved: the built-in wording. A box left empty on purpose is saved as blank space and stays empty.
  if (typeof value === 'string' && value !== '') return value.trim() === '' ? '' : value;
  return f.def;
}

export function readAlt(content, key, mode = 'published') {
  const f = FIELDS[key];
  if (!f) return '';
  const item = getItem(content, key);
  const alt = mode === 'draft' ? item?.alt : (item?.publishedAlt ?? item?.alt);
  return alt || f.alt || '';
}

export const toLines = (value) => String(value || '').split('\n').map((s) => s.trim()).filter(Boolean);
