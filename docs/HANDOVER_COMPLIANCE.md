# Compliance with `3XMAG_Demo_CRM_Handover.pdf` (v1.0, 12 Nov 2026)

The HubSpot integration uses a Supabase **Database Webhook** that calls the `sync-hubspot` function (the architecture you asked for)
**and** implements everything the CRM handover specifies: contact match, company by domain, one note per inquiry, one follow-up task or
a visible queue, sync statuses, retries with backoff, locking, alerts, consent kept separate. This page records, requirement by
requirement, what is met and how it is proven.

**Evidence:** 39 unit tests for the sync (`npm run test:sync`: in-memory HubSpot, database with the atomic claim, and storage; the handover's
acceptance tests 1-8 are tests of the same numbers), 13 for the optional HubSpot-deletion function, 24 for the form rules and 11
render checks (`npm run test:form`). `scripts/hubspot-check.mjs` re-runs the acceptance tests against a **real** HubSpot demo
account; `scripts/verify-setup.mjs` checks a real Supabase project. **Not yet run live against this design:** both scripts and a real
form submission. Statuses that depend on them say "live run pending".

**Form fields:** the form does not ask for a company website, so on the live form no company is matched or linked, although the
database and the sync still handle it.

**Status key:** MET-UNIT = proven by the in-memory tests. MET-CODE = by design / inspection. PARTIAL. NOT MET. NOT DONE (still open). N/A.

## Contacts, companies, deals, activities (handover page 2)
| Requirement | Status | Note |
|---|---|---|
| Contact: first name, last name, email, job title | MET-UNIT | `firstname`, `lastname`, `email`, `jobtitle` |
| Contact: lifecycle stage, owner | MET-UNIT | Set on **new** contacts only (`lead`; owner from `HUBSPOT_CONTACT_OWNER_ID`); never touched on existing ones |
| Match the contact by email; never duplicate | MET-UNIT | Search first; HubSpot's 409 "already exists" (including search-index lag) reuses that contact |
| Preserve existing non-blank CRM values | MET-UNIT | An existing contact is only **filled where blank**; non-blank values and lifecycle stage survive (acceptance 2) |
| Company matched by a reliable domain and associated with the contact | MET-UNIT | Domain from the form's website field only (never guessed from an email); webmail domains, invalid or two matches: no company, status recorded. Optional creation (`HUBSPOT_CREATE_COMPANIES`) |
| Deals are created by sales staff, never automatically | MET-UNIT | No deal call exists (asserted in test) |
| Each inquiry is a separate CRM event | MET-UNIT | **One note per inquiry**, associated with the contact and the company; a repeat visitor has one contact and several notes (acceptance 3) |
| Follow-up task with owner and due date | MET-UNIT | Created only when task flag + owner + due-days are all configured (due 10:00 Toronto time, DST-correct); a missing permission (403) or setting leaves it **queued**, never lost |
| Let HubSpot calculate system fields | MET-CODE | Nothing system-managed is written |

## Website inquiry flow (handover page 5)
| Step / rule | Status | Note |
|---|---|---|
| Validate and save with a unique submission id before any CRM call | MET-CODE | Row `id` is a UUID made in the browser (a duplicate submit is stored once); the database validates email, lengths, file path |
| Keep consent evidence separately; an inquiry alone never enrols anyone in marketing | MET-UNIT | Consent value, wording and a database-clock timestamp stay in Supabase; nothing consent-related is sent to HubSpot (acceptance 7) |
| Retain message, timestamp, page path and campaign source | MET-UNIT | All four are written into the HubSpot **note** |
| Track synchronisation status | MET-UNIT | `pending / processing / synced / failed / requires_attention`, attempts, next retry, sanitised error; shown on the dashboard card |
| Retry failures; reprocessing never duplicates | MET-UNIT | Backoff 5 min doubling to 6 h, 5 tries, then `requires_attention`; each HubSpot id is saved as soon as it exists, unique indexes forbid reusing a note/task id, and a duplicate webhook is a no-op (acceptance 4, 8) |
| Locking | MET-CODE + MET-UNIT | `claim_inquiry_for_sync` / `claim_due_inquiries` are atomic in the database (10-minute lock, crashed runs recovered). The SQL itself is exercised only by the live run |
| Alert when a person is needed | MET-UNIT | One alert per inquiry to `ALERT_WEBHOOK_URL` carrying an id and a reason, never personal data. Optional: needs a chat webhook URL |
| Tokens on the server, minimal scopes | MET-CODE | Contacts read+write, companies read (+ write only if companies are created); token only in Supabase secrets |
| Mask emails and message bodies in logs and stored errors | MET-UNIT | Logs hold ids and actions; error text is stripped of emails |
| No custom HubSpot properties required | MET-UNIT | The file link goes in the note; nothing to create in HubSpot |
| Uploaded files private | **NOT MET (by request)** | Files are public to anyone with the link (random UUID names, no listing). That gives HubSpot staff a permanent link |

## Deletions
| Behaviour | Status |
|---|---|
| Delete an inquiry in Supabase -> its file, HubSpot note and task are deleted; the HubSpot contact is deleted only if the website created it and no other inquiry uses it | MET-UNIT (deliberately stricter than "always delete") |
| Delete a contact in HubSpot -> that person's inquiries and files are deleted from Supabase | Built and unit-tested (signature check, replay protection). **Optional and needs a HubSpot developer app; not set up** |
| Personal data is blanked before deletion | **NOT MET**: normal HubSpot deletion keeps the data in the recycle bin for up to 90 days |

## Pipeline, fixtures, acceptance (handover pages 3, 4, 6)
| Item | Status |
|---|---|
| "Sales Pipeline" (8 stages), baseline fixtures (8 companies, 12 contacts, 10 deals), activity recipe | NOT DONE: built by hand in HubSpot; the fixture files were never supplied |
| Sales vs delivery (one sale, correct won totals) | NOT VERIFIED: HubSpot configuration |
| Acceptance 1 new contact; 2 existing contact preserved; 3 repeat contact, separate inquiry | MET-UNIT; live run pending (`hubspot-check.mjs`) |
| Acceptance 4 duplicate submission; 5 company by domain; 6 missing/ambiguous domain | MET-UNIT; live run pending |
| Acceptance 7 consent false/true; 8 outage then recovery without duplicates | MET-UNIT; live run pending |

## Decisions the handover leaves to 3XMAG
| Decision | Current behaviour |
|---|---|
| Source of truth; sync direction | Website -> HubSpot for create and update. Deletion can flow both ways (HubSpot -> Supabase only if the optional webhook is set up) |
| Owner assignment | One configurable owner for new contacts and one for tasks; no routing |
| Consent wording | Placeholder sentence in `InquiryForm.jsx`; needs approval |
| Retention period | **Not implemented** |
| Error escalation | Dashboard card, plus an optional chat alert (`ALERT_WEBHOOK_URL`) |
