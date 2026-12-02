/**
 * Starting a project from an inquiry that is already in the database.
 *
 * Only the project's own details are used: where it is, what kind of work, which industry. Nothing personal (name, email,
 * phone, the visitor's message) and not the organisation's name, which may only be shown publicly with permission.
 * The result is an ordinary DRAFT: it is not on the website until its record is complete, approved and published.
 */
import { emptyProject, METHOD_OPTIONS } from './projectModel.js';

const text = (value) => String(value || '').trim();

/** The category whose name fits the industry the visitor chose, or the first category when none does. */
export function categoryForIndustry(industry, categories = []) {
  const wanted = text(industry).toLowerCase();
  const by = (re) => categories.find((c) => re.test(String(c.name || '').toLowerCase()) || re.test(String(c.id || '').toLowerCase()));
  if (/mining|energy|oil|gas|mineral/.test(wanted)) return by(/mining|energy/)?.id;
  if (/defen[cs]e|military|security/.test(wanted)) return by(/defen[cs]e/)?.id;
  if (/environment|water|conservation|hydrolog/.test(wanted)) return by(/environment/)?.id;
  if (/research|education|collab|academ|university/.test(wanted)) return by(/collab|research/)?.id;
  return undefined;
}

/** The survey method the work most likely needs, from the kind of work described. Defaults to the first method. */
export function methodForWork(kind) {
  const k = text(kind).toLowerCase();
  if (/ground/.test(k)) return METHOD_OPTIONS.find((m) => /ground/i.test(m));
  if (/gravity/.test(k)) return METHOD_OPTIONS.find((m) => /gravity/i.test(m));
  if (/\bamt\b|magnetotelluric/.test(k)) return METHOD_OPTIONS.find((m) => /amt/i.test(m));
  return undefined;
}

const dateOf = (iso) => text(iso).slice(0, 10);

/** A short mark that ties the project back to its inquiry (kept in the private "Source reference"). */
export const inquiryMark = (inquiry) => `Inquiry ${text(inquiry?.id).slice(0, 8)}`;

export function projectFromInquiry(inquiry, categories = [], userEmail = '') {
  const base = emptyProject();
  const where = text(inquiry?.project_location);
  const kind = text(inquiry?.project_type);
  const category = categoryForIndustry(inquiry?.industry, categories);
  return {
    ...base,
    title: where ? `${where}${kind ? `: ${kind}` : ''}` : kind,
    location: where,
    method: methodForWork(kind) || base.method,
    // a first sentence in the style of the existing ones: place, then the work. Only what the visitor said about the project.
    public_summary: where && kind ? `${where} — ${kind}.` : '',
    category_id: category || base.category_id,
    source_reference: `${inquiryMark(inquiry)}, received ${dateOf(inquiry?.created_at)}`.trim(),
    claim_owner: userEmail || '',
  };
}

/** How an inquiry is described in the list: no personal details. */
export function inquiryLabel(inquiry) {
  const where = text(inquiry?.project_location);
  const kind = text(inquiry?.project_type);
  return {
    title: where || kind || 'Inquiry without a location',
    detail: [kind && where ? kind : '', text(inquiry?.industry), text(inquiry?.timeline)].filter(Boolean).join(' · '),
    date: dateOf(inquiry?.created_at),
  };
}
