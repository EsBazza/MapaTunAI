# MapaTunAI

A public map of DPWH infrastructure projects in the Philippines (about 270,000 contracts). For each one it shows
what the contract cost, how much has been paid, how far the work is, and the warning signs in the official record.
People near a project can check it and post a report with photos.

Live at **https://mapatunai.vercel.app** (English) and **/fil** (Filipino).

| Document | What it covers |
|---|---|
| [PRODUCT.md](PRODUCT.md) | Who it is for, what it must do, brand commitments |
| [DESIGN.md](DESIGN.md) | Design system: colour, type, components, motion, the phone performance budget |
| [scripts/README.md](scripts/README.md) | Data, map-file and database scripts |
| [AGENTS.md](AGENTS.md) | Rules for coding agents (read the bundled Next.js docs first) |

## What it does

- **Map** (`/map`): every project as a pin, clustered, coloured by warning level. Drill down by region, province,
  city and barangay, or switch to satellite.
- **Project pages** (`/projects/[id]`):
  - budget, payments and progress, with a timeline
  - warning signs and contract documents
  - before/after satellite images
  - an AI summary and "Ask about this project"
  - citizen reports
- **Search** (`/search`): by place, road or bridge name, contract ID, contractor.
- **Area report cards** (`/areas/...`): totals and warning signs per region, province and city.
- **Contractors** (`/contractors`): each company's projects and record.
- **About the data** (`/data`): sources, last import, known gaps.
- **Citizen reports**:
  - people within 15 km of a project can post what they saw, with photos
  - they first confirm a one-time code; there is no moderation queue
  - verified visitors standing at a site can also fix a project's map pin (two people within 150 m)
- **News**: a reviewed list of articles linked to the exact projects they name (`src/data/news.ts`).

## Stack

- **App:** Next.js 16 (App Router) on Vercel, React 19, Tailwind CSS 4
- **Data:** Postgres on Neon through Prisma 6
- **Map:** Mapbox GL with Supercluster in a web worker
- **AI:** Gemini for summaries, questions and report triage
- **Storage:** Vercel Blob (private) for report photos
- **Protection:** Upstash Redis for rate limits, Vercel BotID on write routes
- **Tests:** Vitest for unit tests, Playwright (with axe) on five screen sizes

## Project layout

```
src/
  app/[lang]/        pages; [lang] is "en" or "fil" (English URLs have no prefix, see src/proxy.ts)
    map/             the map: MapView, hooks, layers, the clustering worker
    projects/[id]/   project page and its parts
    areas/ contractors/ search/ data/
  app/api/           route handlers (projects, reports, verification, AI, satellite, revalidate…)
  components/        shared UI (ui/ holds the design-system pieces), report and pin-fix flows, home page
  i18n/              language config, dictionaries (English + Filipino), localized Link
  lib/               domain logic with unit tests next to it:
    ingest/          importing DPWH data, warning signs, area totals
    location/        resolving and crowd-fixing project locations
    reporter/ reports/   verification codes, sessions, reports, photos, AI triage
    search/ areas/   search parsing, area report cards
  data/news.ts       the reviewed news list
prisma/              schema and migrations
public/geo/          map data files (see below)
scripts/             data and maintenance scripts (see scripts/README.md)
e2e/                 Playwright device tests
```

## Map data files (`public/geo/`)

The map loads static files instead of querying the database, so it works on slow phone data.

| File | What it is |
|---|---|
| `points.bin.gz`, `overview.json`, `names/` | Every pin (packed binary), the zoomed-out clusters drawn first, project names in slices |
| `regions.json`, `provinces.json`, `municities.json` | Exact borders. The server reads these to place crowd pins, count area totals and find barangays |
| `display/` | Lighter copies the map draws (regions and provinces simplified to ~200 m, cities exact) |
| `region_centroids.json`, `full_location_hierarchy.json` | Camera fallbacks and the area menus |
| `ph-3d.json` | The home page's 3D country map |

After a data import, rebuild them with `npm run generate:map`. After a border change, run `scripts/simplify-boundaries.mjs`.
Browsers cache `/geo` and `/hero` files for a day, and they change only with a deploy.

## Run it locally

```bash
npm install
cp .env.example .env    # then fill it in (see below)
npm run dev             # http://localhost:3000
```

`.env.example` lists every variable with a comment. The ones that matter most:

| Variable | What it is |
|---|---|
| `DATABASE_URL`, `DIRECT_URL` | The **dev** Neon project. Production's URLs live under `PROD_DATABASE_URL` / `PROD_DIRECT_URL`, and no code reads them |
| `NEXT_PUBLIC_MAPBOX_TOKEN` | Mapbox public token |
| `GEMINI_API_KEY` | Summaries, "Ask about this project", report triage |
| `PHONE_HASH_SECRET`, `REPORTER_SESSION_SECRET` | Reporter hashing and the 30-day verified-device cookie (32+ characters each) |
| `CRON_SECRET` | Bearer token for `/api/revalidate` and `/api/verify/health` |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Upstash Redis for rate limits (falls back to memory locally) |
| `DEMO_OTP_BYPASS` | `"true"` lets the test contact skip the real code locally and on previews (never on production) |

## Checks

```bash
npm run lint
npx tsc --noEmit
npm test                         # unit tests (Vitest)
npx playwright test              # device tests on 5 screen sizes; starts its own server
npx next build
```

- **Verification flows:** run them against `npm run dev` (`E2E_BASE_URL=http://localhost:3000`). Vercel BotID only exists on Vercel, so they fail on a local `next start`.
- **Cached totals:** after changing data in the dev database, POST `/api/revalidate` (Bearer `CRON_SECRET`), or cached pages keep the old totals.

## Deploying and the database

- **A push to `main` deploys production.** Work on a branch and open a pull request. CI runs lint, types, unit tests, the build and the device tests, all against the dev database.
- **Migrations are applied by hand:** dev first, then production, with `npx prisma migrate deploy` and `.env` pointing at the right database. Check the host before any write.
- **Free plan limits:** production is on Neon's free plan (1 GB, and history counts toward it), so keep bulk writes small or spread out.
- **Data updates:** the nightly DPWH sync is switched off (see `scripts/README.md`). The data is as of the last import shown on `/data`.
