# Map projects and case studies: owner's guide

For 3XMAG administrators. Sign in at `/admin`.

## The five states

| State | Who can see it | How to get there |
|---|---|---|
| **Draft** | Admins only | Create something new, or restore it |
| **Published** | Everyone | Press **Publish** |
| **Archived** | Admins only (kept for the record) | Press **Archive** |
| **In the bin** | Admins only, with the removal date | Press **Remove** |
| **Deleted** | Gone for good | **Permanently delete** from the bin (asks you to confirm) |

- **Preview** shows the real website as it would look after publishing. It publishes nothing.
- Editing something that is already published changes only your draft. Visitors keep seeing the published version until you press
  **Publish changes**. The badge reads *Live · unpublished changes* meanwhile.
- **Restore** always brings an item back as a draft, so nothing reappears on the website by accident.

## Map pins (Map Management)
1. **New Map Entry**: title, method, category, location and a short public description. It is saved as a draft (dashed pin).
2. Drag the pin, or search for a place, to position it. Positions are saved to your draft at once.
3. **Preview**, then **Publish**. The pin turns solid and appears on the public map.

Unticking **Show pin on the public map** takes effect when you publish. To take a pin off the website immediately, **Archive** it.
Confidential notes do not belong here: keep them in HubSpot.

## Case studies (Case Studies)
Choose a type:
- **Written case study**: title, organization, sector, method, survey date, location, flight altitude, sensor array, summary,
  challenge, methodology, results, cover photo and survey heatmap. It gets its own page at `/case-studies/...`, with a slider that
  compares the photo and heatmap.
- **External report link**: title, sector, organization, date, cover photo and the report's web address (starting `https://`).
  Visitors who click it open the report in a new tab.

**Auto-Fill from Existing Project** copies a map project's title, sector, location, method and summary into the form. It is a copy:
later changes to the project do not change the case study, and the other way round.

Published case studies appear on the **Case Studies** page (linked in the footer), on the matching **industry page**, and on the
**home page** (up to three; tick **Feature on the home page** to put one first). If a case study was filled from a project, that
project's map pin shows **Read case study**.

Name a client only with their permission. The case studies and pins already on the site are sample text from the old website:
check each one is accurate, or remove it, before launch.

## Handover demonstration (about 10 minutes, with the owner signed in)
1. **Case Studies → New Case Study**. Auto-fill from a project, change the title to "Handover test", **Save draft**.
2. Open `/case-studies` in a private window: the test is not there.
3. **Preview**: check the article, the case studies page, the home page and the industry page.
4. **Publish**: refresh the private window; it appears.
5. Edit the title and **Save draft**: the public page keeps the old title. **Publish changes**: it updates.
6. **Archive**: it disappears from the website.
7. **Remove**, open the **Bin** tab, **Restore**: it returns as a draft.
8. **Remove** again, then **Permanently delete**.
9. Repeat steps 1, 3, 4, 6, 7 and 8 with a map pin.

## One-time setup (technical)
Run `supabase/migrations/002_project_workflow.sql` in the Supabase SQL Editor, after the baseline. It adds the states, creates the
case study table, stops the public reading the project table, and loads the previous pins and case studies. Until it has been run,
the website shows those built-in samples and the admin shows a setup message. Each administrator needs their own account
(`node scripts/create-admin.mjs their@email`), with public sign-ups switched off.
