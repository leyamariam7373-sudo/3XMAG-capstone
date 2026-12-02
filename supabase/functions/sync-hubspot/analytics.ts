// analytics.ts: the HubSpot contact properties that make the inquiries REPORTABLE in HubSpot's own dashboards.
//
// By default everything an inquiry says about the project (industry, kind of work, place, timeline, budget, services,
// the page it came from) is written into the contact's note, which HubSpot cannot count or chart. With these properties
// HubSpot can: "inquiries by industry", "by month", "by page", "by lead status" are ordinary dashboard reports.
//
// Opt-in: the properties must exist in HubSpot first (scripts/hubspot-create-properties.mjs creates them), then set the
// function secret HUBSPOT_ANALYTICS_PROPERTIES=true. Never sent: anything personal or the marketing consent.
// Pure logic: no Deno, network or database imports (so the script and the tests can use it too).

type Row = Record<string, unknown>;
const text = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim());

export type AnalyticsProperty = { name: string; label: string; description: string; value: (row: Row) => string };

export const GROUP_NAME = 'inquiry_details';
export const GROUP_LABEL = '3XMAG inquiry details';

export const ANALYTICS_PROPERTIES: AnalyticsProperty[] = [
  { name: 'inquiry_industry', label: 'Inquiry: industry', description: 'The industry chosen on the website inquiry form (the latest inquiry).', value: (r) => text(r.industry) },
  { name: 'inquiry_project_type', label: 'Inquiry: project type', description: 'The kind of project described on the inquiry form.', value: (r) => text(r.project_type) },
  { name: 'inquiry_project_location', label: 'Inquiry: project location', description: 'Where the project is, as typed on the inquiry form.', value: (r) => text(r.project_location) },
  { name: 'inquiry_timeline', label: 'Inquiry: timeline', description: 'The timeline chosen on the inquiry form.', value: (r) => text(r.timeline) },
  { name: 'inquiry_budget_range', label: 'Inquiry: budget range', description: 'The budget range chosen on the inquiry form.', value: (r) => text(r.budget_range) },
  { name: 'inquiry_services', label: 'Inquiry: services of interest', description: 'The services ticked on the inquiry form, separated by semicolons.', value: (r) => (Array.isArray(r.services_of_interest) ? r.services_of_interest.map(text).filter(Boolean).join('; ') : '') },
  { name: 'inquiry_source_page', label: 'Inquiry: page it came from', description: 'The website page the visitor was on when they sent the inquiry.', value: (r) => text(r.page_path) },
  { name: 'inquiry_utm_source', label: 'Inquiry: UTM source', description: 'Campaign source recorded with the inquiry.', value: (r) => text(r.utm_source) },
  { name: 'inquiry_utm_medium', label: 'Inquiry: UTM medium', description: 'Campaign medium recorded with the inquiry.', value: (r) => text(r.utm_medium) },
  { name: 'inquiry_utm_campaign', label: 'Inquiry: UTM campaign', description: 'Campaign name recorded with the inquiry.', value: (r) => text(r.utm_campaign) },
];

export const ANALYTICS_NAMES = new Set(ANALYTICS_PROPERTIES.map((p) => p.name));

/** The reportable properties for an inquiry. Empty values are left out, so a blank form field never erases anything. */
export function analyticsProperties(row: Row): Record<string, string> {
  const out: Record<string, string> = {};
  for (const p of ANALYTICS_PROPERTIES) {
    const v = p.value(row);
    if (v) out[p.name] = v;
  }
  return out;
}
