# Robotics supply chain

Private research directory built with Next.js App Router, TypeScript, React, Tailwind, shadcn-style Radix primitives, TanStack Query and Table, React Flow, ELK and Recharts. See [the analyst guide](GUIDE.md) for editing.

## Run locally

Use Node 22.13+ or 24 and npm. From this directory, run `npm ci`. Choose a source below, then `npm run dev` and open port 3000. Use `npm run build` followed by `npm start` for production. Optional settings go in an untracked `.env.local`. See [.env.example](.env.example).

- **Snapshot** is the default. Put an authorized Excel export in `private/research.xlsx` or set WORKBOOK_PATH. Keep the export private. Replace it atomically and click **Refresh data**. The date indicates file modification time in UTC, not a verified publication date. Excel formulas need saved results. The snapshot cannot identify live Google sheet IDs reliably, so edit links require shared or API mode.
- **Sheets API** is the default when GOOGLE_SHEET_ID is set. Enable Sheets API in the Google Cloud project. Use an identity already authorized to read the workbook via Application Default Credentials, or supply GOOGLE_SERVICE_ACCOUNT_JSON as a single-line server secret. Set GOOGLE_SHEET_ID to the ID between /d/ and /edit or the Sheets URL. For an already link-readable workbook, a server-side GOOGLE_SHEETS_API_KEY restricted to Sheets can be used instead. The key takes precedence over other credentials in API mode. Restart after changing secrets. Allow HTTPS to sheets.googleapis.com and the identity provider (typically oauth2.googleapis.com). The app requests read-only scope. Analysts need their own browser access for editing. Never publish the sheet, prefix secrets with NEXT_PUBLIC_, or commit exports.
- **Shared Google Sheet** is the live mode used by this cloud preview. Set GOOGLE_SHEET_ID and `GOOGLE_SHEETS_ACCESS=shared` for a workbook already readable by link. Allow outbound HTTPS to docs.google.com. The server reads the tab index and seven named tables from Google's read-only HTML view, preserving row numbers and link targets. It never embeds the page or runs its scripts. The app only replaces the cached dataset after all seven reads succeed. These are separate requests, so refresh again after finishing a series of edits. This mode depends on Google's HTML layout. If the layout changes or the sheet becomes restricted, use the authenticated API mode. Leave sharing unchanged.
- **Live export** works without API credentials only if the existing sharing settings already permit downloads by link. Set GOOGLE_SHEET_ID and GOOGLE_SHEETS_ACCESS=link. The server requests an XLSX from docs.google.com on each uncached read and checks Google download redirects. Allow the Sheets download host under googleusercontent.com if required. No sign-in cookies are forwarded. Export files lack stable Google tab IDs, so use shared or API mode for edit links. Do not make a private sheet public.
- **Connection checks** — Restart the server after environment changes. Run `npm run validate` from the repository root to test the configured source directly. A blocked proxy requires updating the running environment's outbound allowlist. A Google permission denial requires an authorized reader. HTTP Preview port 3000 controls incoming traffic only. Set SHEETS_SNAPSHOT_FALLBACK=true only with a trusted snapshot of the same workbook. If initial sync fails, the UI flags that backup as stale and retries Google on refresh. Validation and edit redirects never use this fallback.
- **Analyst access** is disabled until ANALYST_PASSWORD contains a random secret of at least 16 characters. Visit `/analyst` to sign in for eight hours. The server filters all subscription responses and verifies the signed cookie before allowing edit redirects. User-facing views only include Core records. Source quotations and narrative can mention external parties. Keep private commentary in Next check or unmapped columns. The base app grants read access to anyone who can reach it. Restrict the host to subscribers with private network access or upstream authentication. Require HTTPS and rate-limit sign-in before exposing it to a team.
- **Vercel** can run the Node routes with a private project, deployment protection and the same live server variables. Use the Next.js preset with the repository root. Serverless files and in-memory caches are not shared across instances. Do not rely on a writable snapshot there.

## Data and customization

`lib/source.ts` returns seven grids from the shared reader, one API request or one file. The one-minute process cache coalesces reads. POST to /api/data forces a reload. Invalid imports retain the last successful response within that process. A browser that loses the network retains its loaded data until navigation or reload. Live mode never silently falls back to a snapshot.

`lib/schema.ts` maps header aliases to fields. `lib/adapter.ts` discovers each header from its ID, keeps row positions for analysts and validates before projection. Keep tab names and unique IDs stable. Unknown columns are ignored in the UI but preserved as blank slots in copy templates. Dates accept ISO, US slash dates and native Excel/Sheets dates.

| Tab | Key | Mapping |
| --- | --- | --- |
| Companies | Company ID | Name, decision, HQ and sites, listing, rationale, scenario and citations |
| Roles | Role ID | Company ID + Layer ID + Category ID, product, make or buy, scope |
| Layers | Layer ID | Group and layer |
| Categories | Category ID | Layer ID and subcategory. Screening is independent of eligibility |
| Relationships | Link ID | From ID, verb, To ID, model and revision, product, quantity, status, confidence and scope |
| Metrics | Metric ID | Company ID, segment, value, unit, basis, period, geography or denominator and calculation |
| Evidence | Evidence ID | Linked IDs, source URL, locator, finding, limitations, dates and policy fields |

`lib/config.ts` controls columns, defaults, filter labels, palette, relationship styles and the story's stable metric selections and captions. Add fields in schema, derive searchable values and conditions in `lib/research.ts`, then render the column or picker in `components/Directory.tsx`. Update chart transformations in ResearchCharts if units or the argument change. Layout and breakpoints live in app/globals.css.

Run `npm test` for fixtures and optional workbook regression tests, `npm run lint` and `npm run validate` for the selected data. Validation returns a nonzero status for quality findings even when records remain usable. The story requires the supplied Digit observations. The network uses named Core links only. Disruption paths are hypotheses limited to two tiers with matching product and version evidence. No category match implies a shared supplier.
