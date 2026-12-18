# VidyaGhar Pokhara

A public tuition agency website using Next.js static exports, a Cloudflare Worker API proxy, and private Google Sheets managed by three agency managers. The original logo and branding are preserved.

## Local checks

```bash
npm ci
npm run typecheck
node tests/workflows.mjs
npm run build
```

`npm run dev` serves the frontend and the shared Worker API logic together on port 3000, using the server-only settings in `.dev.vars`. Restart it after changing those settings. Local rate limits apply to the development server as a whole. Build first, copy `.dev.vars.example` to `.dev.vars`, configure its values, then use `npx wrangler dev` to serve the exported site and API together. Wrangler requires version 4.36 or later for rate limiting bindings. It is a deployment tool, with no application runtime dependency.

Read [the complete setup guide](google-apps-script/SETUP.md) before deployment. Live Google connectivity must be tested with the agency’s spreadsheet and deployment credentials.

## Structure

- `app/find-a-tutor`, `app/become-a-tutor`, and `app/apply` contain the dedicated public pages.
- `components/Vacancies.tsx` reads approved vacancies through the API.
- `cloudflare/worker.ts` authenticates to Apps Script, limits requests, and filters API responses.
- `google-apps-script/Code.gs` processes website and Google Forms submissions using the same validation and locking logic.
- `tests/workflows.mjs` exercises Apps Script with an in-memory spreadsheet and tests the Worker boundary. These tests do not contact Google.

The website polls vacancies every 60 seconds while visible and refreshes on window focus. Application validation always checks the current vacancy status. Parent budget, contact information, tutor profiles, and commission stay private.
