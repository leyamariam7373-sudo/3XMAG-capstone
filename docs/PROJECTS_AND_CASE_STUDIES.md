# Map pins and case studies: owner's guide

For 3XMAG administrators. Sign in at `/admin` and open **Map & Case Studies**.

## One list of projects
Every map pin and case study comes from the same project list. A project holds its title, category, method and method
tags, location, location precision, coordinates and summary and, if you choose, its case study.

| State | Who can see it | How to get there |
|---|---|---|
| **Draft** | Admins only | New projects start here, or **Move to draft** |
| **Active** | Everyone: pin on the map and case study on the website | **Make active** |
| **Archived** | Admins only, kept for the record | **Archive** |
| **Deleted** | Gone for good | **Delete** (asks you to confirm) |

**Record details** (never shown to visitors) hold the project ID, source reference, claim owner, clearance (Public, NDA or
partner review), language, last technical review date, next review date and approvals. Each approval records who
gave it and when; you can change both, and unticking removes them.

**A project can only be Active with a complete record:** summary, category, location, source reference, claim owner, Public
clearance and both review dates. The list shows **record incomplete** and **review due** where they apply. Nothing is taken
off the website automatically when a review date passes: review it, or **Archive** it.

**Text, pin position and photos are approved separately** (**Text approved**, **Pin position approved**, **Photos
approved**). A project can only be Active with every tick it needs: a pin position only if it has coordinates, photos only
if it has any. Changing one of these unticks only its own approval, so get that approval again before saving an active
project, or move it to draft while you wait. A tick records who put their name to it; it cannot check that 3XMAG agreed.

- **Saving an active project updates the website immediately.** To work on something privately, move it to draft first.
- **Preview** shows the website as it would look with the project saved and active. It saves nothing.
- A project without coordinates has no pin; its case study can still be active.

## Private files
Project documents (raw data, grids, boundaries, reports, imagery) are kept in Supabase, not in this website: sign in to the
Supabase dashboard and open **Storage > project-files**. The store is private, with no public links. Make one folder per
project, named after its Project ID. Anyone with access to the Supabase project can see these files.

## Adding a pin
**New Project**, fill in the details, search for a place or type coordinates, then **Save**. To move a pin, change its
location or coordinates in the form (pins cannot be dragged). Solid pins are active; dashed pins are hidden.

## Adding a case study
Under **Case study** choose **Case study**. It gets its own page at `/case-studies/...`. Fill in the boxes in the order visitors read
them: question, approach, findings, value (optional) and limits. Add photos and links below them; flight altitude, sensor
array, survey date, organization and attribution are under **More details**. The bar at the bottom lists what is still
needed to make the project Active; click an item to jump to its box. An active case study needs a summary.

**Add link** puts a link on that page to a published study, news article or PDF. Add as many as you need; the **label** is the
text visitors see. Links open in a new tab.

Tick **Show on the home page** (then **Save**) to list it there. The home page shows two at most, beside the
**View All Case Studies** box; unticked ones do not appear on it. Case studies also appear on the matching industry page, and the project's
map pin shows **Read case study**.

Name a client only with their permission, and check every entry is accurate before making it active.
Confidential notes do not belong here: keep them in HubSpot.

## One-time setup (technical)
In the Supabase SQL Editor run the files in `supabase/sql/` in order: see "Create the database" in `docs/MIGRATING.md`.
Each administrator needs their own account (`scripts\create-admin.cmd`), with public sign-ups switched off.
