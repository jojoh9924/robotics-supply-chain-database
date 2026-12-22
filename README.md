# Robotics supply chain

Private research directory built with Next.js App Router, TypeScript, React, Tailwind, shadcn-style Radix primitives, TanStack Query and Table, React Flow, ELK and D3. See [the analyst guide](GUIDE.md) for editing.

## Run on your computer

Install [Node.js 24 LTS](https://nodejs.org/) with npm and [Git](https://git-scm.com/downloads). Anyone with access to this repository can run these commands in a terminal on Windows, macOS or Linux.

```sh
git clone https://github.com/jojoh9924/robotics-supply-chain-database.git
cd robotics-supply-chain-database
npm ci
npm run local
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). Keep the terminal running. Press **Ctrl+C** to stop. To start again, run `npm run local` from the project folder. For a different port, use `npm run local -- --port 3100` and open [http://127.0.0.1:3100](http://127.0.0.1:3100).

After a Git update, stop the server with **Ctrl+C** and restart it. Both `npm run local` and `npm run dev` check for missing dependencies and run `npm install --include=dev --no-save` only when needed. If you see a missing module error such as `d3-geo`, run `npm ci` in the project folder to reinstall the versions in the lockfile, then `npm run local`. This preserves your `.env.local` and private workbook.

The local server listens only on your computer. Each person runs their own copy. With no configured data source, the development server shows **Demo · Fictional data**. Try searching for Juniper and opening Network or Map. The five fictional companies require no Google account.

## Connect authorized research

The repository excludes the research data, spreadsheet ID and credentials. For an existing link-readable Google Sheet, create a file named `.env.local` beside `package.json` with these two lines. Replace the placeholder with the URL provided by the workbook owner.

```dotenv
GOOGLE_SHEET_ID=YOUR_GOOGLE_SHEETS_URL
GOOGLE_SHEETS_ACCESS=shared
```

Alternatively, put an authorized Excel export in `private/research.xlsx`. Stop and restart the server after configuring a source. Check for **Live** or **Snapshot** in the header. Configured source failures never trigger the demo. Leave sharing permissions unchanged and keep your settings file private.

## Other run modes and settings

Use `npm run dev` for development with Next.js host defaults. For a production build, configure a research source, run `npm run build`, then `npm start -- --hostname 127.0.0.1 --port 3000`. Production requires real data. See [.env.example](.env.example) for available settings.

- **Snapshot** works when no Google Sheet is configured. Put an authorized Excel export in `private/research.xlsx` or set WORKBOOK_PATH. Keep the export private. Replace it atomically and click **Refresh data**. The date indicates file modification time in UTC, not a verified publication date. Excel formulas need saved results. The snapshot cannot identify live Google sheet IDs reliably, so edit links require shared or API mode.
- **Sheets API** is the default when GOOGLE_SHEET_ID is set. Enable Sheets API in the Google Cloud project. Use an identity already authorized to read the workbook via Application Default Credentials, or supply GOOGLE_SERVICE_ACCOUNT_JSON as a single-line server secret. Set GOOGLE_SHEET_ID to the ID between /d/ and /edit or the Sheets URL. For an already link-readable workbook, a server-side GOOGLE_SHEETS_API_KEY restricted to Sheets can be used instead. The key takes precedence over other credentials in API mode. Restart after changing secrets. Allow HTTPS to sheets.googleapis.com and the identity provider (typically oauth2.googleapis.com). The app requests read-only scope. Analysts need their own browser access for editing. Never publish the sheet, prefix secrets with NEXT_PUBLIC_, or commit exports.
- **Shared Google Sheet** is the live mode used by this cloud preview. Set GOOGLE_SHEET_ID and `GOOGLE_SHEETS_ACCESS=shared` for a workbook already readable by link. Allow outbound HTTPS to docs.google.com. The server reads the tab index and seven named tables from Google's read-only HTML view, preserving row numbers and link targets. It never embeds the page or runs its scripts. The app only replaces the cached dataset after all seven reads succeed. These are separate requests, so refresh again after finishing a series of edits. This mode depends on Google's HTML layout. If the layout changes or the sheet becomes restricted, use the authenticated API mode. Leave sharing unchanged.
- **Live export** works without API credentials only if the existing sharing settings already permit downloads by link. Set GOOGLE_SHEET_ID and GOOGLE_SHEETS_ACCESS=link. The server requests an XLSX from docs.google.com on each uncached read and checks Google download redirects. Allow the Sheets download host under googleusercontent.com if required. No sign-in cookies are forwarded. Export files lack stable Google tab IDs, so use shared or API mode for edit links. Do not make a private sheet public.
- **Connection checks** — Restart the server after environment changes. Run `npm run validate` from the repository root to test the configured source directly. A blocked proxy requires updating the running environment's outbound allowlist. A Google permission denial requires an authorized reader. HTTP Preview port 3000 controls incoming traffic only. Set SHEETS_SNAPSHOT_FALLBACK=true only with a trusted snapshot of the same workbook. If initial sync fails, the UI flags that backup as stale and retries Google on refresh. Validation and edit redirects never use this fallback.
- **Analyst access** is disabled until ANALYST_PASSWORD contains a random secret of at least 16 characters. Visit `/analyst` to sign in for eight hours. The server filters all subscription responses and verifies the signed cookie before allowing edit redirects. User-facing views only include Core records. Source quotations and narrative can mention external parties. Keep private commentary in Next check or unmapped columns. The base app grants read access to anyone who can reach it. Restrict the host to subscribers with private network access or upstream authentication. Require HTTPS and rate-limit sign-in before exposing it to a team.
- **Vercel** can run the Node routes with a private project, deployment protection and the same live server variables. Use the Next.js preset with the repository root. Serverless files and in-memory caches are not shared across instances. Do not rely on a writable snapshot there.

## Headquarters map

Map shows a separate headquarters pin for each Core company and shares the Directory filters. Select a pin or the crosshair beside a company to zoom to its location and see its address and supplied coordinates. Use the crosshair when pins overlap. Select the company name to open its profile. Turn on **Group nearby pins** to see numbered clusters while zoomed out.

The world map is bundled with the app. When you zoom in, your browser requests tiles for the visible area directly from tile.openstreetmap.org. If street tiles are unavailable, the pins and company details remain accessible. **Open street map** opens the selected coordinates on OpenStreetMap.

The server reads `Headquarters address` and `HQ country` from Companies. Optional decimal `HQ latitude` and `HQ longitude` take priority. The next choice is a cached building or street match for the exact address. Otherwise the app looks up the municipality locally and labels it a city estimate. Unmatched records remain in the list. Production sites are separate. Press **Refresh data** after changing addresses or coordinates.

For a small, one-time import of **public business addresses only**, review the [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/) and run `npm run geocode -- --public-addresses` on one authorized machine with the real source configured. This sends address text and country codes to nominatim.openstreetmap.org. It uses a single worker, spaces requests by at least 1.2 seconds, and caches hits and misses in ignored `private/geocodes.json`. Keep the cache private and reuse it. Do not schedule this command or use it for personal or confidential addresses. The app does not call the service on page loads or refresh. For ongoing or large imports, use coordinates from an approved provider in the sheet.

The map uses [Natural Earth](https://www.naturalearthdata.com/) via world-atlas and [GeoNames](https://www.geonames.org/) city data under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), normalized for address matching. Geocoding data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL.

## Data and customization

`lib/source.ts` returns seven grids from the shared reader, one API request or one file. The one-minute process cache coalesces reads. POST to /api/data forces a reload. Invalid imports retain the last successful response within that process. A browser that loses the network retains its loaded data until navigation or reload. Live mode never silently falls back to a snapshot.

`lib/schema.ts` maps header aliases to fields. `lib/adapter.ts` discovers each header from its ID, keeps row positions for analysts and validates before projection. Keep tab names and unique IDs stable. Unknown columns are ignored in the UI but preserved as blank slots in copy templates. Dates accept ISO, US slash dates and native Excel/Sheets dates.

| Tab | Key | Mapping |
| --- | --- | --- |
| Companies | Company ID | Name, decision, HQ country, address, optional coordinates, sites, listing, rationale, scenario and citations |
| Roles | Role ID | Company ID + Layer ID + Category ID, product, make or buy, scope |
| Layers | Layer ID | Group and layer |
| Categories | Category ID | Layer ID and subcategory. Screening is independent of eligibility |
| Relationships | Link ID | From ID, verb, To ID, model and revision, product, quantity, status, confidence and scope |
| Metrics | Metric ID | Company ID, segment, value, unit, basis, period, geography or denominator and calculation |
| Evidence | Evidence ID | Linked IDs, source URL, locator, finding, limitations, dates and policy fields |

`lib/config.ts` controls columns, defaults, filter labels, palette and relationship styles. Add fields in schema, derive searchable values and conditions in `lib/research.ts`, then render the column or picker in `components/Directory.tsx`. Layout and breakpoints live in app/globals.css.

Run `npm test` for fixtures and optional workbook regression tests, `npm run lint` and `npm run validate` for the selected data. Validation returns a nonzero status for quality findings even when records remain usable. The demo uses fictional carts and synthetic metrics from `lib/demo.ts`. The Network page shows named Core links in Relationships and lets you compare companies or models in Compare. No category match implies a shared supplier.
