# Google Sheets and Cloudflare setup

## 1. Accounts and access

Use the agency’s Google account to own the spreadsheet, Apps Script deployment, and triggers. Share the spreadsheet as Editor with the three managers using individual Google accounts. Keep general access Restricted. Never publish the spreadsheet to the web.

Use Cloudflare Workers Free with static assets. Select the free plan and a free `workers.dev` address if a custom domain is unnecessary. Traffic is subject to Google and Cloudflare quotas. The site reports a temporary failure when services cannot confirm a save. Free infrastructure does not provide unlimited capacity.

## 2. Spreadsheet and Apps Script

Create or open the agency spreadsheet. Under Extensions → Apps Script, paste `Code.gs` into the project. Enable display of the manifest in project settings and copy `appsscript.json`.

Set these Script Properties under Project Settings.

| Property | Value |
| --- | --- |
| `SPREADSHEET_ID` | `1w4qbwvrNL7H6SIt2hjUkyZYld6a1M-az6dLfzt39CFk` is the configured default. Set this property to override it, including for a test spreadsheet. |
| `API_SECRET` | A long random secret, such as the output of `openssl rand -hex 32` |
| `WEBSITE_URL` | Your public HTTPS website origin, without a trailing slash |

Run `setup` and authorize the requested spreadsheet and trigger permissions. The function creates missing business tabs and installs status dropdown validation. It checks existing headers and stops on a mismatch. It preserves existing records. Correct a mismatch deliberately before rerunning. Keep the following headers in exactly this order.

```text
Parents
Parent ID | Full Name | Contact Number | Location | Class | Subjects | Number of Students | Tuition Time | Monthly Budget | Teacher Preference | Tuition Period | Status | Date

Tutors
Tutor ID | Full Name | Contact Number | Gender | Location | Qualification | Experience | Subjects | Classes | Available Time | CV Link | Status

Vacancies
Vacancy ID | Parent ID | Location | Class | Subjects | Number of Students | Tuition Time | Salary | Teacher Preference | Tuition Period | Status

Applications
Application ID | Vacancy ID | Tutor ID | Status | Date

Placements
Placement ID | Vacancy ID | Tutor ID | Tuition Fee | Tutor Salary | Commission | Payment Status | Start Date | Status

Notifications
Vacancy ID | WhatsApp Message | Status | Date
```

Keep the ID columns and phone columns formatted as Plain text, especially when importing existing records. Protect header rows and ID columns from accidental edits. Managers can use Sheets filters to find Pending entries. Keep record IDs immutable. Avoid deleting historical records because IDs and duplicate detection refer to them. There is no custom dashboard.

Status values are enforced by sheet dropdowns.

| Sheet or field | Allowed values |
| --- | --- |
| Parents | Pending, Matched, Cancelled |
| Tutors | Pending, Verified, Inactive |
| Vacancies | Pending, Open, Closed |
| Applications | Pending, Accepted, Rejected |
| Placements | Active, Completed, Cancelled |
| Notifications | Ready, Posted |
| Payment Status | Unpaid, Partial, Paid |

## 3. Google Forms

Use two Google Forms, one for parents and one for tutors. Link both to this spreadsheet using each Form’s Responses tab. Google creates each response sheet. Rename those response tabs to `Raw_Parent_Responses` and `Raw_Tutor_Responses`. Leave their automatically generated Timestamp columns in place. Do not create blank raw tabs before linking the Forms.

Both Forms should accept public responses without sign-in, email collection, or file uploads. These settings must be checked in the actual Google Forms editor. Forms that require file uploads or workspace-only access will not meet the public flow requirements.

Use the following exact question titles. Mark all required except `CV Link`. Add a required checkbox question titled `Consent` with the single option `I agree to be contacted`.

**Parent questions**

- Full Name
- Contact Number
- Location
- Class
- Subjects
- Number of Students
- Tuition Time
- Monthly Budget
- Teacher Preference
- Tuition Period
- Consent

The earlier contact-information form used Name, Email, Address, Phone number, Students, Time, Salary, and Teacher (male or female). Update its questions to the titles above. Email is unnecessary. Parent financial input must be Monthly Budget. Add Tuition Period and Consent. Old raw rows remain for reference and are not automatically imported. Review and migrate historical data separately if needed.

**Tutor questions**

- Full Name
- Contact Number
- Gender
- Location
- Qualification
- Experience
- Subjects
- Classes
- Available Time
- CV Link
- Consent

Use checkbox choices for Classes. The shared processor splits Google Forms’ comma-separated checkbox answers. Use these exact choices in both Forms and the website.

| Field | Choices |
| --- | --- |
| Class / Classes | Nursery, LKG, UKG, 1 through 12, Bachelor, Other |
| Number of Students | 1 through 10 |
| Teacher Preference | Male, Female, No preference |
| Tuition Period | Short-term, Long-term, Exam preparation |
| Gender | Male, Female, Other, Prefer not to say |
| Qualification | Higher secondary, Bachelor studying, Bachelor completed, Master studying, Master completed, Other |
| Experience | New tutor, Less than 1 year, 1–3 years, 3–5 years, More than 5 years |

Tuition Time and Available Time are short text answers, allowing ranges such as `5:00 PM – 6:30 PM`. Monthly Budget accepts a nonnegative number up to 1,000,000 NPR. Use the same privacy notice and contact consent as the website.

## 4. Triggers

One agency owner should run `installTriggers` once. It replaces that account’s existing triggers for the same handlers, then installs spreadsheet form-submit, edit, and five-minute announcement reconciliation triggers. Other managers should not install their own copies.

The form-submit trigger processes the submitted raw row using the same `processSubmission` function as the website. Managers’ edits to Vacancies generate or update announcements. The five-minute trigger also picks up changes made through APIs, which do not fire edit triggers.

If a Form response fails, it remains in its raw response tab. Check Apps Script’s Executions page and trigger failure emails. After correcting the row, select that row in Sheets and run `retrySelectedResponse` from the bound script. The row identity is reused for retry deduplication. Never sort raw response tabs in place or delete raw rows. Use filter views so their row-based submission identity remains stable.

## 5. Deploy Apps Script

Choose Deploy → New deployment → Web app. Execute as the agency owner and grant access to Anyone. The endpoint itself checks `API_SECRET` on every request before reading or writing data. Copy the production `/exec` URL.

Keep the API secret exclusively in Apps Script properties and Cloudflare secrets. The endpoint URL is a server-side Worker variable in `wrangler.jsonc`. The shared secret is a Cloudflare secret used by the Worker. Never put them in a `NEXT_PUBLIC_` variable or browser code. For updates, edit the deployment to use a new version and retain the same endpoint URL. Rotate the secret in both services together.

## 6. Deploy the website

Copy `.env.example` to `.env.local` for optional public contact information and your website URL. The existing WhatsApp group invite is retained by default. All public environment values are embedded at build time.

Build and validate the site.

```bash
npm ci
npm run typecheck
node tests/workflows.mjs
npm run build
```

The export is generated in `out`. `wrangler.jsonc` serves this directory and routes `/api/*` through `cloudflare/worker.ts`. The same origin serves the forms and API. There are no Next.js server routes in the static export.

The supplied Apps Script deployment URL is configured in `wrangler.jsonc` as a server-side variable. Authenticate Cloudflare and set `API_SECRET` interactively to the same value stored in Apps Script properties.

```bash
npx wrangler login
npx wrangler secret put API_SECRET
npx wrangler deploy
```

Use Wrangler 4.36 or newer. Choose the free plan. Review the proposed deployment name and account when signing in. Rate limit namespace IDs 1001 and 1002 must be unique within your account for these rules. Change them if another Worker already uses them. Read requests are limited to 30 per minute per IP and writes to six per minute per IP at each Cloudflare location. Cloudflare’s rate limits are approximate and location-scoped. A honeypot, minimum form-fill time, body size cap, and strict same-origin check provide additional basic spam protection.

For local integration preview, copy `.dev.vars.example` to `.dev.vars`, fill the server-side values, and run `npx wrangler dev` after building. `npm run dev` also supports integration testing on port 3000. Its development server loads `.dev.vars` and runs the shared Worker API logic for `/api/*`, including trailing-slash URLs. Restart the server after environment or Worker code changes. The local rate limiter applies across all local clients and resets on restart. Secret files are ignored by Git. Configure deployment secrets separately from local files.

Set Script Property `WEBSITE_URL` and public build variable `NEXT_PUBLIC_SITE_URL` to the deployed URL. Run `syncAnnouncements` to update existing announcement links after changing the domain.

## 7. Manager workflow

1. Review Pending parents and their corresponding Pending vacancies. Their IDs are generated automatically. The vacancy’s public Location and Salary start blank.
2. Enter a general public neighborhood such as Birauta-17, Pokhara. Review Subjects and all other public fields for names, contact numbers, or private addresses before approval. The processor cannot determine whether arbitrary manager-entered text contains a private address.
3. Set Salary independently of Monthly Budget. A vacancy becomes eligible for public display only when Status is Open, Location is filled, and Salary is a valid nonnegative number.
4. The announcement appears in Notifications as Ready. Copy it and post manually in the existing WhatsApp group, then change its status to Posted. Changed public vacancy details regenerate its announcement as Ready. Check the vacancy is still Open before posting an older announcement.
5. Review tutor registrations and set Verified or Inactive as appropriate. Pending and Verified tutors can apply. Inactive tutors cannot apply. Contact number matching identifies a registration but does not prove ownership of the phone, so managers should confirm identity when contacting applicants.
6. Review Applications and mark Accepted or Rejected. Manage Placements manually with separate Tuition Fee, Tutor Salary, Commission, Payment Status, Start Date, and Status values. Set Parents to Matched and close the vacancy when placement is agreed.
7. Set a vacancy to Closed to remove it from subsequent API responses. Existing pages refresh within about a minute or on window focus. The application backend immediately rejects Closed vacancies, including applications from stale browser tabs.

## 8. Reliability and privacy

The processor locks writes to serialize concurrent submissions. Tutor identity uses normalized phone numbers. Nepali ten-digit mobile numbers and their +977 forms match. Application identity uses vacancy plus tutor. Parent retries reuse a browser session request key, and identical normalized parent requirements within 24 hours are deduplicated even with another key. IDs are deterministic hashes, so retries of the same request remain stable. A parent save interrupted before vacancy creation is repaired on retry. A new parent request with changed requirements receives a new identity.

Visitor data is retained only in form memory while filling it. Session storage holds a random retry key, without personal details. Success appears only after the backend flushes the saved data and confirms the workflow. If a response is lost, retry using the same form. Do not interpret a timeout as proof that nothing was saved.

Strings beginning with formula operators are escaped before writing business sheets. The public API returns only the vacancy fields listed in the requirement, using allowlists in both services. No tutor profile endpoint exists. Submission responses contain only confirmation or generic errors. Secrets, private source rows, parent budget, and agency commission are excluded. Avoid entering personal data into public vacancy fields during manager review.

The exact business schemas have no consent or audit columns. Consent is required at ingestion. Google Forms retains its answer in the raw response tab, while website consent is validated without adding schema columns. Establish any additional retention or audit requirements before extending the schema.

## 9. Acceptance checks

Run these with test records in a separate spreadsheet and deployment first.

- Submit a parent form, including a time range. Verify one Parents row and one Pending Vacancies row with matching Parent ID. Verify empty public location and salary. Confirm the visitor sees the team-will-contact-you message.
- Submit the same parent request twice. Confirm duplicates are prevented. Simulate a lost response and retry.
- Register a tutor, then repeat with the same phone in local and +977 format. Confirm a single Pending tutor row. Confirm optional CV Link can be empty.
- Approve a reviewed vacancy with public location and salary. Verify it appears on the website and that one Notifications row contains the correct announcement, salary, time range, and application link.
- Apply using a registered contact number. Confirm one Pending application. Repeat and confirm no duplicate. Apply with an unregistered number and follow registration back to the selected vacancy.
- Close the vacancy. Verify the next API read excludes it and a stale Apply page is rejected.
- Submit each Google Form. Confirm processing matches the website workflow. Test retrying a selected raw response after a simulated failure.
- Inspect `/api/vacancies` and submission responses. Confirm no parent/tutor names, phones, parent IDs, budgets, commissions, or precise addresses appear.
- Test at 320px, 390px, and tablet widths on real browsers. Complete each form with keyboard and touch, test validation and consent, and confirm the class checkboxes, time ranges, loading, error, empty, and success states.
- Temporarily use an invalid Apps Script secret or stop service access. Confirm the site shows failure, keeps entered values, and never reports success. Restore configuration and retry.

The automated tests use mocked Google services to exercise business workflows, interrupted writes, locking failure, duplicate processing, formula escaping, public projections, Worker rate limiting, spam rejection, and service failures. They do not prove live trigger delivery, Google permissions, real quotas, or mobile browser rendering.

## References

Cloudflare documents static asset serving and rate limit bindings, including approximate per-location limits. [Static assets](https://developers.cloudflare.com/workers/static-assets/) · [Rate limiting](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)

Google’s installable triggers run as their creator and do not fire for ordinary script/API edits. [Installable triggers](https://developers.google.com/apps-script/guides/triggers/installable)
