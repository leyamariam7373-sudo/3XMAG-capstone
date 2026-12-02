# Inquiry analytics in HubSpot

The website sends every inquiry to HubSpot. By default, what the visitor said about the project (industry, kind of work,
place, timeline, budget, services) goes into the contact's **note**. That is good for reading, but HubSpot cannot count or chart
a note. This guide makes those answers **contact properties**, so HubSpot's own **dashboards and reports** can show them. Nothing is
built into the website for this: the charts live in HubSpot.

## What gets recorded (and what never does)

Ten properties, in a group called **3XMAG inquiry details**:
industry, project type, project location, timeline, budget range, services of interest, the page the inquiry came from, and the three
UTM campaign fields. Never sent: the marketing consent, the message text, and the uploaded file. (Name, email, phone, company
and job title are sent as before.)

An existing contact keeps everything staff typed. Only these ten properties are updated, and they always show the latest inquiry.

## One-time setup (about 10 minutes)

1. **Create the properties.** In a terminal, with a token that has the scopes `crm.schemas.contacts.read` and
   `crm.schemas.contacts.write` (the sync's own token may not; add the scopes in HubSpot, or use another token for this one run):
   ```
   set HUBSPOT_ACCESS_TOKEN=your-token
   node scripts/hubspot-create-properties.mjs          (shows what it would do)
   node scripts/hubspot-create-properties.mjs --apply  (creates them)
   ```
   It is safe to run again, deletes nothing and touches no contact. Use a demo HubSpot account first if you have one.
2. **Turn it on.** The website only sends the properties once they exist, otherwise HubSpot would refuse the inquiry:
   ```
   npx supabase secrets set HUBSPOT_ANALYTICS_PROPERTIES=true
   npx supabase functions deploy sync-hubspot
   ```
3. **Test it.** Send one fictional inquiry on the website and open the contact in HubSpot: the "3XMAG inquiry details" section should be filled in.

Inquiries sent before this was switched on do not have the properties. Only new inquiries (and edits to them) fill them.

## The dashboard in HubSpot

HubSpot: **Reporting, then Dashboards, then Create dashboard**, and add these reports (Create report, Single object, Contacts).
The menu names change a little between HubSpot versions, and some report types depend on your HubSpot plan.

| Report | Chart | Setup |
|---|---|---|
| Inquiries per month | Column | Contacts, group by **Create date** (month) |
| Pipeline status | Donut or bar | Contacts, group by **Lead status** (or **Lifecycle stage**) |
| Inquiries by industry | Bar | Contacts, group by **Inquiry: industry** |
| Where inquiries come from | Bar | Contacts, group by **Inquiry: page it came from** or **Inquiry: UTM source** |
| Project types and places | Bar or table | Group by **Inquiry: project type** or **Inquiry: project location** |
| Timeline and budget | Bar | Group by **Inquiry: timeline** / **Inquiry: budget range** |
| Open follow-ups | Table | Tasks due, if you use the follow-up task |

For "New / Under review / Contacted / Closed" style tracking, use **Lead status** and move contacts through it in HubSpot as
people work on them. The website does not set it, so your team stays in control.

## Good to know

- HubSpot counts **contacts**, not inquiries. A person who sends two inquiries is one contact, with the properties of the latest.
- The first time a contact is created, "Create date" is the inquiry date. A repeat inquiry from the same person does not
  change it.
- The properties are plain text, so a changed answer wording on the form shows up as a new value in a chart.
- To stop sending them, remove the secret `HUBSPOT_ANALYTICS_PROPERTIES` and redeploy the function. The properties stay in HubSpot.

## Website visitor analytics (traffic)

The inquiry reports above count the people who contact you. To see all visitors (visits, pages, where they come from, devices), the website can
load HubSpot's tracking code. It is **off** until you give it your HubSpot account number, and **opt-in** for visitors.

1. **Find your account number.** It is the number in your HubSpot address (`app-na3.hubspot.com/contacts/NUMBER/...`) or under
   Settings, Tracking and analytics. It is not a secret.
2. **Set it** as `VITE_HUBSPOT_PORTAL_ID` in the hosting service's environment settings (and in `.env` if you build locally), then redeploy.
3. **What visitors see:** a small notice in the corner, "We use cookies to count visits..." with **Accept** and **Decline**. Nothing is
   loaded and no cookie is set until they press Accept. Their choice is remembered in that browser.
4. **Where you see it:** HubSpot, Reporting, Analytics tools, Traffic analytics (and add the reports to your dashboard). Page changes inside the
   site are reported as page views.

It never runs in the admin, in the admin's preview, or on your own computer while developing. It only counts visitors who accept, so the
numbers are lower than the real traffic. To change a decision, a visitor clears the site's data in their browser.
