# Backend contract

The website talks to its platform (today: Supabase) only through the modules in this folder. The app code never imports
a provider library directly; it uses `src/lib/repositories/*`, which read from `backends/index.js`. To run on another
platform, write a new folder that exports exactly the functions below and point `index.js` at it.
`backends/contract.test.js` fails if a backend is missing any of them.

Conventions every function follows:
- It never throws for an ordinary failure. When the platform is not configured or a call fails it returns `null`
  (reads) or `false` (writes) after logging a warning, so the website keeps working on its built-in defaults.
- Return values are plain objects shaped as described here, never provider-specific response objects.

| Module | Export | Returns |
|---|---|---|
| `projects` | `getProjects()` | admin: every map project, drafts and bin included, or `null` |
| | `getPublishedProjects()` | public: `{ status: 'ok', items }` (published snapshots), `{ status: 'unavailable' }` (not set up) or `{ status: 'error' }` |
| | `saveProject(project)` | `{ ok, record?, error? }`: insert or update the draft; never changes status or what is published |
| | `publishProject(id)` | `{ ok, record?, error? }`: copy the draft to the published snapshot |
| | `setProjectStatus(id, 'draft'\|'archived'\|'binned')` | `{ ok, record?, error? }`: anything but published removes the snapshot |
| | `deleteProject(id)` | `{ ok, error? }`: permanent |
| `caseStudies` | `getCaseStudies`, `getPublishedCaseStudies`, `saveCaseStudy`, `publishCaseStudy`, `setCaseStudyStatus`, `deleteCaseStudy` | same shapes as `projects` |
| `categories` | `getCategories()` | `Array<{id,name,color}> \| null` |
| | `saveCategory(category)` | `boolean` |
| | `setCategoryColor(id, color)` | `boolean` |
| `content` | `getSiteContent()` | `{ [section]: { [key]: {label,type,draft,published,alt} } } \| null` |
| | `publishSiteContent(allContent, author?)` | `boolean` (also records a revision snapshot) |
| `storage` | `STORAGE_BUCKETS` | `{ INQUIRY_FILES, SITE_IMAGES }` (bucket names) |
| | `uploadFile(bucket, path, file, options?)` | `{ path, publicUrl } \| null` |
| | `getFileUrl(bucket, path)` | `string` |
| `inquiries` | `add(entry)` | `{ success, inquiry?, duplicate?, error? }` (idempotent on the entry's `id`, a UUID) |
| `health` | `getInquirySyncHealth()` | `{ total, linked, unlinked, stalled }`, **no personal data**, or `null` |
| `changeFeed` | `subscribeToWebsiteChanges({projects?, site_content?, categories?})` | `unsubscribe()` function (no-op if unsupported) |
| `auth` | `authAvailable` | `boolean` |
| | `signInWithPassword(email, password)` | `{ user, error? }` |
| | `signOut()` | `Promise<void>` |
| | `getCurrentUser()` | `user \| null` |
| | `onAuthChange(callback)` | `unsubscribe()` function |

## Not covered by this folder (also platform-specific)
- `supabase/` at the repository root: the database schema (`migrations/`), security rules, the `sync-hubspot` and
  `hubspot-webhook` Edge Functions, the database webhook and the scheduled retry. A new platform needs equivalents: a database
  with the same tables and row-level access rules, a way to call a function whenever an inquiry row is inserted, updated or
  deleted, somewhere to run that function (it is plain TypeScript: `core.ts` in each function folder holds all the logic and
  contains no platform code), and a scheduler that calls it every 5 minutes.
- `scripts/`: operator tools (`create-admin`, `verify-setup`, `content-transfer`, `hubspot-check`) that call the platform's APIs.
