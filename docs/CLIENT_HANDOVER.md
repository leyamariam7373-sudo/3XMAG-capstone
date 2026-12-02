# 3XMAG website: handover guide for the owner

This explains what you are taking over, what you must own, and what to do day to day. It avoids jargon; the technical
steps are in the linked documents. Nothing here contains a password or key.

## 1. What the system does
- **The public website** shows your pages, the interactive map of projects and your case studies.
- **The admin area** (`/admin`, sign-in required) lets your team edit page text and photos, and add, change or remove map entries
  and case studies, without touching code. See **`docs/PROJECTS_AND_CASE_STUDIES.md`** for draft, preview, publish, archive and the bin.
- **The inquiry form** has four steps with a progress tracker:
  1. **Contact:** name, email, phone, job title, organisation, company website.
  2. **Project:** industry, project name, location, type or service, description.
  3. **Requirements:** services, timeline, budget, existing datasets available.
  4. **Files and notes:** one KMZ, KML or ZIP up to 50 MB (shapefiles, maps, images and other documents go in the ZIP),
     additional notes, preferred contact method and the optional marketing opt-in.

  Required: name, email, organisation, industry, location, project type and timeline. Visitors can go back without losing
  answers, and a refresh keeps their draft.
- **Every inquiry is saved first**, then copied to **HubSpot** automatically: a **contact** (an existing contact is never overwritten, only
  blanks are filled) and **one note per inquiry** (message, time, page, campaign, project details, file link) with a permanent link to
  the uploaded file. The project name, description, existing datasets and notes arrive together as the
  **message**. A **follow-up task** is created
  only when you have set an owner and a due-date rule; otherwise the dashboard counts it as *queued*. A **company** is linked when the visitor gives a reliable
  company website. The website never creates deals, never sends emails and never signs anyone up to
  marketing.
- If HubSpot is down, nothing is lost. The inquiry stays saved and is retried automatically (5 minutes, then 10, 20 ... up to 6 hours,
  5 tries). After that it is marked *needs attention* and, if you set a chat webhook, one alert is sent.

## 2. Accounts you must own
| Account | What it holds | If you lose access |
|---|---|---|
| **Supabase** project | Map entries, page content, saved inquiries, uploaded files, admin logins, the sync programs | The website cannot load content or take inquiries. Keep at least two people as owners of the Supabase organisation. |
| **HubSpot** account | Contacts, companies, deals, tasks | You lose your CRM. Keep at least two Super Admins. |
| **HubSpot developer app** (only if you use two-way deletion) | Lets HubSpot tell the website a contact was deleted | Deleting in HubSpot no longer removes the website's copy. |
| **Hosting and domain** (wherever the site is published) | The public site | The site goes offline. |
| **Source code** (the repository) | Everything needed to rebuild the site | You cannot make changes. Make sure the repository belongs to 3XMAG, not to an individual. |

## 3. Keys and secrets (what exists, not their values)
Keep the values in a password manager that more than one trusted person can open.
| Name | Where it lives | What it allows | Replace it when |
|---|---|---|---|
| Supabase URL and public (anon) key | Website settings | Public site reads and form submissions; safe to expose, limited by database rules | rarely |
| Supabase service key | Only in a person's terminal when running tools; never saved | Full access to the database | someone who knew it leaves, or it is ever shared |
| HubSpot token (Service Key) | Supabase function secrets | Create, update and delete HubSpot contacts, notes and tasks; read (and optionally create) companies | someone who knew it leaves; if you regenerate it in HubSpot the sync **stops** until you update it |
| Webhook secret | Supabase function secrets, the database webhook, and Supabase Vault | Proves a call to the sync program came from your database | someone who knew it leaves |
| HubSpot app client secret (optional) | Supabase function secrets | Verifies HubSpot's deletion notices | the app is recreated |
Admin logins are individual accounts. Create one per person; remove people who leave.

### Turning off public sign-ups (do this once, before creating logins)
**Every account in your Supabase project is a website administrator.** If sign-ups are left on, anyone can create one.

1. Open your project at <https://supabase.com/dashboard>.
2. In the left menu, click **Authentication**, then **Sign In / Providers**.
3. Under **User Signups**, turn off **Allow new users to sign up**. If **Allow anonymous sign-ins** is on, turn that off too.
   (If you do not see the switch there, open **Email** on the same page.)
4. Click **Save changes**. Leave the **Email** provider itself **on**, or admins cannot sign in.
5. Open **Authentication -> Users** and delete any account you do not recognise.
6. Check it worked: in the project folder run `npm run verify-setup` (`npm.cmd run verify-setup` in PowerShell) and look
   for **PASS** next to "public sign-ups are disabled". If it says **FAIL**, sign-ups are still on, and the check will have
   created a test account starting with `verify-setup-`: delete it under **Users**.

### Creating an admin login or resetting a password
1. Check that public sign-ups are off (the steps above).
2. On Windows, double-click **`scripts\create-admin.cmd`** in the project folder (on any computer: `npm run create-admin`).
3. Answer the questions: the person's email, the **service role key** (Supabase -> Project Settings -> API Keys) and a
   password of at least 12 characters, twice. The key and password stay hidden and are not saved.
4. The person signs in at `/admin`. For an email that already has a login, the same steps change its password.

To remove someone, delete their user in Supabase (Authentication -> Users). The computer needs Node.js and the project's
`.env` file.

## 4. Everyday tasks
- **Edit the site or the map:** sign in at `/admin`. **Map & Case Studies** adds, edits, hides and deletes projects (map pins and case studies). **Website Content** edits the site's text and
  photos: **Section Editor** (pick a page on the left, then a part of it from the list that drops down), **Media Gallery** (every image, grouped by page and
  tab) and **Global & SEO** (brand names, contact details, search listings). The preview shows your drafts; **Publish Live** makes them
  public. Boxes are filled in with what the website shows now; **Restore original** brings back the built-in text or picture. An image
  box marked *Not set* has no picture, so nothing appears on the website until you upload one.
- **Check inquiries are reaching HubSpot:** the dashboard's **HubSpot Sync** card reads *Healthy* when all is well. *Needs attention*
  means some inquiries failed or ran out of retries; an amber line counts follow-ups that are *queued* (no task was created). See the runbook.
- **Follow up on enquiries:** in HubSpot. Open the contact: each inquiry is a **note** on the timeline (with the file link), the
  **Message** holds the latest notes and project details, and the note holds a link to the file the visitor uploaded.

## 5. If something goes wrong
Follow **`docs/hubspot-sync-runbook.md`**: what each situation means, how to replace the HubSpot token, how to re-run an inquiry, and a
5-minute quarterly check you should put in a calendar.

## 6. People's personal data
- The website stores each inquiry (name, email, phone, organisation, job title, project details, message, uploaded file, consent
  choice, and the page and campaign it came from) in Supabase, and copies the contact details, message and file link to HubSpot.
- **Uploaded files are reachable by anyone who has the link.** The link contains a random code and cannot be guessed or listed, and it
  does not expire, which is what lets your team open it from HubSpot later. Anyone you forward it to can open it too.
- **Someone asks to be deleted:** delete their inquiry rows in Supabase. That deletes their uploaded files, the HubSpot notes and tasks for those inquiries and, if the website created
  their HubSpot contact, that contact too. If they were already a HubSpot customer, delete the contact in HubSpot yourself.
- **Deleting in HubSpot:** with the optional two-way setup, deleting a contact in HubSpot also deletes that person's inquiries and files
  from the website. Without it, the website keeps its copy.
- HubSpot keeps deleted contacts, with their data, in a recycle bin for up to 90 days before purging them.
- Marketing opt-in is recorded when ticked but **nothing is subscribed automatically**; no marketing system is connected.

## 7. Decisions 3XMAG still needs to make
The system works without these but should not go live without a decision.
1. **Consent wording** on the form (the current sentence is a placeholder) and what a "yes" should trigger.
2. **How long to keep inquiries** (a retention period). Today they are kept until someone deletes them.
3. **Who owns new contacts** in HubSpot. One fixed person can be set; there is no routing by sector or region.
4. **Who the follow-up tasks go to and how many days to allow** (owner and due-date rule). Until set, follow-ups are queued, not created.
5. **Whether to set up two-way deletion** (a HubSpot developer app).
6. **The HubSpot sales pipeline** (eight stages) and the sample data from the CRM handover pack: to be created in HubSpot by your team.
7. **Whether more than one person needs admin access** and who they are.

## 8. Known limits
- A person who submits twice has **one** HubSpot contact with **two notes**; the contact's Message and file link show the **latest** inquiry.
- Consent evidence is kept in the website database, not in HubSpot (page and campaign are in each note).
- Every signed-in admin can do everything; there are no separate roles and no second-step (MFA) sign-in yet.
- Unpublished drafts are kept only in the browser you edit in: another admin or another computer does not see them until you publish.
- A few things are not editable in **Website Content**: map pins and case studies (use **Map & Case Studies**) and the messages shown when a file upload or the connection fails. Changing the wording of a
  choice on the inquiry form changes only what visitors see; the answer saved and sent to HubSpot stays the same.
- Page photos are saved inside the content records rather than as separate files. This works, but very large or many photos make the
  content heavy and each publish stores another copy in the edit history. Moving photos into file storage is a recommended improvement.
- HubSpot's own setting that links contacts to companies by email domain stays as configured in HubSpot.

## 9. Switching from localhost to your web address
The site is currently set up for local use: search engines are blocked and the site map points to `localhost`. Do these
once, when the real address is ready. In the examples, replace `https://www.example.com` with your address (`https`,
no slash at the end).

1. **Hosting settings.** Add these, then rebuild and publish (they are read when the site is built, so saving them alone
   changes nothing):

   | Setting | Value |
   |---|---|
   | `VITE_SITE_URL` | `https://www.example.com` |
   | `VITE_SUPABASE_URL` | the same value as in your local `.env` |
   | `VITE_SUPABASE_ANON_KEY` | the same value as in your local `.env` |
   | `VITE_CARTO_API_KEY` | your map key. If CARTO limits the key to certain web addresses, add the new one there. |
   | `VITE_HUBSPOT_PORTAL_ID` | optional: your HubSpot account number, for visitor analytics (see `docs/hubspot-analytics.md`). Leave out for no analytics. |

   Build command: `npm run build`. Folder to publish: `dist`.

2. **Let search engines in.** Replace everything in `public/robots.txt` with:

   ```
   User-agent: *
   Disallow: /admin

   Sitemap: https://www.example.com/sitemap.xml
   ```

3. **Update the site map.** In `public/sitemap.xml`, replace every `http://localhost:5173` with your address. Then:
   - add a `<url>` entry for each Active case study (its address is shown under the project form, for example
     `https://www.example.com/case-studies/mer-bleue-uav-magnetic-anomaly-pilot`), and remove it if you archive one;
   - remove the `/procedures` entry if you do not want that page found (no menu links to it).

4. **Sharing picture.** In `index.html`, change both `content="/hero-bg.png"` lines (`og:image` and `twitter:image`) to
   `content="https://www.example.com/hero-bg.png"`. Link previews on social media need the full address.

5. **Page addresses.** On Netlify, `public/_redirects` already makes links such as `/about` open directly. On any other
   host, set it to serve `index.html` for every address that is not a file.

6. **Publish again, then check on the live address:**
   - `/robots.txt` and `/sitemap.xml` show your address and no `localhost`;
   - `/about`, `/case-studies` and an industry page open when typed straight into the address bar;
   - the map loads, and you can sign in at `/admin`;
   - a test inquiry made with made-up details (an `@example.com` email) arrives; delete it afterwards (section 6).

7. **Tell Google (optional).** Add the site in Google Search Console and submit `https://www.example.com/sitemap.xml`.

Local development keeps working: leave `VITE_SITE_URL` empty in your own `.env`. If you commit the live versions of
`robots.txt` and `sitemap.xml`, that is fine on localhost too.

## 10. Moving everything to your own Supabase account later
This is designed to be a checklist, not a rebuild: **`docs/MIGRATING.md`** (about an hour), plus one tool that copies your map
entries, text, photos and edit history to the new project (`scripts/content-transfer.mjs`). Moving to a database that is *not* Supabase is a
separate project; the code is organised so the change is confined to one folder (`src/lib/backends/`, see its README).
After any move, run `node scripts/verify-setup.mjs`. Every line should say PASS.

## 11. Where things are
| I want to... | Open |
|---|---|
| Put the site on its real web address | Section 9 above |
| Check or repair the HubSpot sync | `docs/hubspot-sync-runbook.md` |
| Set up a new Supabase project, connect HubSpot, or move | `docs/MIGRATING.md` |
| See how the work compares with the CRM handover pack | `docs/HANDOVER_COMPLIANCE.md` |
| Understand how the code is organised for another developer | `supabase/README.md` and `src/lib/backends/README.md` |
