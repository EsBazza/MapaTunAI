# MAPATUNAI — Full Audit, Bug List, Rework Plan & Feature Roadmap

Date: 2026-12-13 · Scope: whole repository at `ce7a265` (117 source files, ~16.9k lines in `src/`, 45 scripts, Prisma schema, public data).

---

## 0. Health snapshot

| Check | Result |
| :--- | :--- |
| `npm ci` | OK |
| `tsc --noEmit` | **Pass** (0 errors) |
| `next build` (16.3.4, Turbopack) | **Pass**: 29 routes |
| `eslint src` | **34 errors, 2 warnings** (all `no-explicit-any`, plus an unused var and a stale disable comment) |
| Automated tests | **None exist** (no unit, route or e2e tests) |
| Live probes against the production build + real DB (read-only GETs only) | 11 bugs confirmed at runtime (marked **[confirmed]** below) |

How I tested: read every route handler, lib module and page; ran the build; started `next start` and probed endpoints with
crafted inputs (bad pagination, XSS payloads, path traversal, boundary values, real project IDs). No writes were made to the
database: POST flows (reviews, OTP, AI cache) were verified by reading the code, not by calling them.

The biggest problems:

1. **The core civic feature is broken.** Citizens cannot submit a report from the UI (§1, B1).
2. **Several security holes**: a reflected XSS, an OTP that can be brute-forced, SMS pumping, and unmetered AI/scraper endpoints (B2–B4).
3. **The nightly sync cannot work**, and if it ever did it would corrupt data (B5).
4. **Location data is split-brained.** Filters and stats use one source of truth while the UI shows another, and ~33k placeholder
   coordinates leak into "near me", satellite views and the review geofence (B7, B8).

For a transparency platform, wrong data and wrong attributions are reputational and legal risks, not cosmetic ones. The plan
puts correctness and security before new features.

---

## 1. Bugs & defects

Severity: **P0** = broken core feature or exploitable now · **P1** = wrong/harmful data or serious abuse risk ·
**P2** = functional bug · **P3** = performance · **P4** = code health.

### P0 — fix first

**B1. Citizen reports can never be submitted** [confirmed by reading; single call site]
- `src/app/projects/[id]/components/CommunityTab.tsx:342-351` renders `<ReviewModal>` without `projectLat` / `projectLng`.
- In `src/components/review-modal.tsx:142` `hasProjectCoords` is therefore false, so `geoCheck` is null, `isEligibleByDistance` is false,
  and the submit button is permanently disabled ("You must be within 15 km") at line 466.
- In production the photo upload also returns 503 unless `NEXT_PUBLIC_SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` are set
  (`src/app/api/upload/route.ts:109`). The local `.env` has neither, and a photo is mandatory, so this blocks reports a second time.
- Fix: pass `project.gpsLat/gpsLng`, and block the modal with a clear message for placeholder coordinates (see B7). Make the server
  the only judge of distance. Confirm the storage env in Vercel. Add an e2e test for the whole flow.

**B2. Reflected XSS on `/api/projects/[id]/document`** [confirmed]
- `src/app/api/projects/[id]/document/route.ts:70,147` interpolates the raw `contractId` into HTML. Requesting
  `/api/projects/<img src=x onerror=alert(1)>/document` returns `<span class="code"><img src=x onerror=alert(1)>`, which is script
  execution on the site's own origin.
- Fix: `escapeHtml()` (already in `src/lib/html.ts`), validate the ID shape (`^[A-Z0-9-]{4,20}$`), or replace the HTML with a page
  route that React renders.

**B3. OTP brute force and SMS pumping**
- No failed-attempt counter: `/api/reviews` (`route.ts:173-191`) and `/api/report` (`route.ts:51-58`) accept unlimited guesses at a
  6-digit code during its 5-minute life.
- `/api/report` looks up the OTP by phone and code only, not by project, so a code requested for one project works on any project.
- `/api/report/otp` accepts any string as a phone number (`route.ts:22-29`), with no PH format check and no per-IP limit. Anyone can
  make Semaphore send paid SMS to arbitrary numbers, 3 per number every 15 minutes, across unlimited numbers.
- Codes are stored in plaintext. `findFirst` followed by `update` is not atomic, so one code can be redeemed twice in a race.
- Fix: validate `+639XXXXXXXXX`, apply per-IP and per-phone limits in a shared store, store a hashed code with an `attempts` column
  and lock after 5 tries, redeem atomically with `updateMany({ where: { id, used: false } })` and check `count === 1`, and put a bot
  check (Turnstile or BotID) on OTP send.

**B4. Unmetered cost and DoS endpoints (no auth, no real rate limit)**
- `POST /api/ai/summary` and `POST /api/ai/satellite` call Gemini; the satellite route also fetches about 18 imagery tiles and runs
  `sharp`. A script looping over 248k project IDs and 2 languages runs up the bill.
- `POST /api/news` runs 3 to 9 outbound searches plus Gemini, for anyone.
- Every GET for an **unknown** ID on `/api/projects/[id]`, `/api/projects/[id]/document` or `/api/contracts/[id]/pdf` spawns a
  **Python process** with a 20 s timeout (`src/lib/dpwh-scraper.ts:78`).
- The only limiter (`src/lib/api.ts:36`) is in-memory per instance, so it does nothing on serverless.
- Fix: a shared limiter (Upstash Redis from the Vercel Marketplace, or Vercel Firewall rate-limit rules) on every write, AI and
  scrape route. Take the scraper out of the request path (B6). Only generate AI output for existing projects, and precompute it in
  batch for flagged projects.

**B5. Nightly sync can't finish, and would corrupt data if it did** (`src/app/api/cron/sync/route.ts`)
- `maxDuration = 60` (line 10), yet it pages up to 3,000 API pages and then performs about 248k *sequential* upserts, each preceded
  by its own `comment.count` query (line 149). That is hours of work in a 60-second function.
- If it did finish, it would:
  - overwrite `reportCount` (citizen data) with the upstream value (lines 186, 207);
  - overwrite `provinceId`, `gpsLat` and `gpsLng`, undoing the `fix-province-from-gps` work;
  - never set `lastActivityAt`, so `flagStalled` can never fire (B13).
- `/api/seed` duplicates the same logic. Several scripts duplicate it again.
- Fix: rework R1.

**B6. The live DPWH lookup cannot work on Vercel**
- `execFile('python', …)` in a Node function: there is no Python interpreter in the Node runtime, so it always fails, silently.
- Locally it works, and it lets any visitor trigger DB writes (`syncScrapedContractToDb`) by requesting IDs.
- Fix: move the scraper into the batch pipeline (a scheduled job or GitHub Action) and make request handlers read-only.

### P1 — data correctness & integrity

**B7. ~33k placeholder coordinates leak into user-facing features** (one Manila point, `src/lib/coords.ts`)
- `/api/nearby` returns them [confirmed]: within 1 km of Manila City Hall it lists "CONSTRUCTION OF ROAD, BARANGAY BULAY, MAASIN,
  ILOILO". The route has no `isPlaceholderCoords` filter.
- Review geofence (`src/app/api/reviews/route.ts:121`): anyone standing near Manila City Hall passes the 15 km check for all ~33k
  projects, and people at the real site never can.
- `SatelliteTimeline.tsx:39` only checks for non-zero coordinates, so it shows Manila imagery as "the project site".
- Map "Show on map" (`src/app/map/page.tsx:449-458`) falls back to the API coordinates and flies to the Manila point with a pulse marker.
- The highest-budget project in the DB, `18Z00004` (₱13.2B Davao City Bypass), has placeholder coordinates [confirmed].
- Fix: a single `locationQuality` column (R2), enforced in every query and component. Show a "location not confirmed, help us
  locate it" state instead (see F11).

**B8. Two sources of truth for location**
- Display uses the province the GPS point falls in (`src/lib/location.ts`).
- Filtering, stats, choropleth, region filters and contractor aggregates use the stored `provinceId`, which put ~50k projects under
  Ilocos Norte.
- Effects:
  - `?province=Cebu` returns projects the UI then labels as other provinces.
  - Region-page province chips (GPS names) filter against stored names.
  - `/api/stats` totals disagree with the homepage region cards, which come from `ph-3d.json`.
- Fix: R2. Persist the resolved location once and query only that.

**B9. Contractor "connections" can attach to the wrong company** [confirmed]
- `src/app/api/contractors/[id]/connections/route.ts:22-31` falls back to `name contains id`. `/api/contractors/x/connections`
  returned **"ST. TIMOTHY CONSTRUCTION CORPORATION…"**.
- Showing journalistic or congressional "connections" against the wrong firm is a defamation risk.
- Fix: exact ID match only, and return 404 otherwise.

**B10. News matching is too loose to attach to people or companies**
- `scoreArticleRelevance` saves an article at ≥ 0.3. A province name (0.2) plus a keyword such as "dpwh" in the title (0.2) is
  enough, with no contractor match at all (`src/lib/news-scraper.ts:293`).
- Articles about irregularities get stored against unrelated projects and contractors. They are not shown in the UI yet, so fix this
  before surfacing them.
- Fix: require a contractor match (or project name match plus location) and higher thresholds, keep a moderation flag, and never
  auto-publish.

**B11. Contractor entities are not normalized** [confirmed]
- The `Contractor` table contains joint-venture strings as single companies, e.g.
  `ST. TIMOTHY CONSTRUCTION CORPORATION ([REVOKED] 39196) / STX ENTERPRISES (21547)`.
- `cleanContractorName` only strips a *trailing* parenthesis (`src/lib/format.ts:48`).
- The seed script, the sync and the graph route each aggregate differently, so `totalContracts`, `overdueCount` and the "risk"
  filters on `/contractors` are unreliable.
- The `[REVOKED]` license marker is real and valuable signal that is currently thrown away.
- Fix: a `contractorId`-based model (R1/R2). Parse the PCAB ID, the revoked marker and JV membership into a `ProjectContractor` join table.

**B12. Review integrity holes** (`src/app/api/reviews/route.ts`)
- Reports are effectively anonymous and unlimited: the phone is optional and the modal never sends one, while GPS is client-supplied
  and spoofable.
- A phone sent *without* an OTP still stores its hash (lines 142-162), which then blocks the real owner of that number from ever
  reviewing the project ("squatting").
- `reportCount` is incremented by both reviews and reports. GET stats are computed over the latest 50 reviews only (lines 20-43).
- `qualityRating` is hard-coded to 4 in the modal (`review-modal.tsx:28`), so the database is filling with fake 4-star quality scores.
- `photoUrl` accepts any string, including arbitrary external URLs or tracking pixels, and the upload doesn't send `projectId`, so
  every photo lands in `general/`.
- The review insert and the average recompute are not in a transaction. A unique-constraint race returns 500.
- `/api/projects/[id]` is served with `Cache-Control: public, max-age=60`, so `refetch()` after a successful submit can return the
  browser-cached response and the user doesn't see their own report for up to a minute.

**B13. Anomaly flags disagree with their own descriptions** (`src/lib/anomaly-flags.ts`)
- `flagNeverStarted` is true for *Completed* and *Terminated* projects with progress 0 (data glitches), and it ignores reviews,
  counting only the legacy comments.
- `flagStalled` needs `lastActivityAt`, which the bulk pipeline never fills, so it is nearly always false. The UI still promises
  "No progress for 6+ months".
- Fix: define each flag in one place with explicit preconditions, unit-test it, and backfill.

### P2 — functional bugs

| # | Bug | Where | Status |
| :--- | :--- | :--- | :--- |
| B14 | Search page "warning sign" filter lowercases values, so `neverStarted` becomes `neverstarted` and `paymentPending` becomes `paymentpending`, and both are silently ignored | `src/app/search/page.tsx:76` | confirmed |
| B15 | Suggested query "Overdue projects" returns 0 results; multi-word queries AND every token across 6 fields (so "in" matches everything); no flag or place intent parsing | `search/page.tsx:10`, `api/projects/route.ts:64-88` | confirmed |
| B16 | Unvalidated params: `?page=abc` gives 500; `?limit=-5` is accepted (Prisma reads it from the end); `/api/news?limit=abc` gives 500; `/api/nearby` accepts `radius=5000` (4.4 s) and rejects lat/lng = 0 | several routes | confirmed |
| B17 | `contractorExact` loads at most 2,000 rows then filters in memory, so totals and pages are wrong for big contractors; `limit=500` makes `total` equal the page length | `api/projects/route.ts:34-55,169-172` | read |
| B18 | `/regions/[region]` is orphaned (nothing links to it), builds its province list from the current 18-row page, and uses pre-redesign styling | `src/app/regions/[region]/page.tsx:36-45` | read |
| B19 | `/api/locations/barangays` puts the unsanitized `cityPsgc` into `path.join` (reads any `*.json`; low impact, but sanitize) and writes cache files at runtime (read-only FS on Vercel). `/api/locations/boundary` depends on git-ignored `raw_*` folders, so "Cebu City" returns an empty boundary in a real deploy | `barangays/route.ts:41,114-125`; `boundary/route.ts:30,145` | confirmed |
| B20 | Legacy citizen-report system (`Comment`, `/api/report`, `/api/report/otp`, `/api/report/corroborate`) is not reachable from the UI and comments are never displayed; reviews and comments double-count `reportCount` | — | read |
| B21 | Orphaned endpoints with no UI consumer: `/api/map/clusters` (1.5 MB response), `/api/map/choropleth`, `/api/contractors/graph`, `/api/contractors/[id]/connections`, `/api/contracts/[id]/boq`, `/api/contracts/[id]/pdf`, `/api/news`, `/api/locations/boundary`, `/api/nearby` (map near-me uses the worker) | — | read |
| B22 | Unencoded IDs in URLs: `useProject` → `/api/projects/${id}`, search cards → `/map?project=${id}`, `project-card.tsx` | `hooks/use-projects.ts:166` etc. | read |
| B23 | `env.ts` claims vars are "validated at import time", but they throw lazily mid-request; the missing Supabase config only shows up when a citizen uploads | `src/lib/env.ts` | read |

### P3 — performance (measured against the real DB from this machine)

| Endpoint / page | Time / size | Cause |
| :--- | :--- | :--- |
| `/api/stats` (homepage) | **9.0 s** | Full `Region ⋈ Province ⋈ Project` aggregate on every miss; only CDN-cached |
| `/api/projects?q=bridge cebu` | 5.2 s | `ILIKE '%…%'` OR-ed across 6 columns and 2 joins, no trigram/FTS index |
| `/api/map/choropleth` | 5.3 s | Two `groupBy`s over 248k rows (and unused) |
| `/projects/[id]` SSR | 4.1 s | `generateMetadata` queries the DB, then the client fetches the same project again (double load, no SSR content) |
| `/map` payload | **≈5.7 MB gzipped** per visit | `points.json` (12.6 MB, 2.6 MB gz) + `names.json` (20.7 MB, 3.0 MB gz); heavy on PH mobile data |
| `public/` | **≈90 MB of unused JSON** shipped and publicly downloadable | `geo/all_projects.json` (65 MB), `initial_clusters.json`, `nationwide_accurate_summary.json`, `city_barangays.json`, `data/ph-provinces.json` + `data/ph-regions.json` (duplicates of `geo/`) |
| Boundary/barangay routes | — | Re-read and `JSON.parse` multi-MB files (`municities.json` 7.4 MB) on every request |

### P4 — code health

- **Zero tests.** The pure logic (flags, risk score, geofence, contractor parsing, AI output coercion, location resolution) is very testable.
- **Ingestion logic is copied** across `api/cron/sync`, `api/seed`, `lib/dpwh-scraper.ts` and about 15 scripts (TS and Python) with
  different rules (B5, B11).
- **About 45 ad-hoc scripts**, many one-off (`test_*.ts`, `inspect_*.py`, `fast_realign.py` vs `realign_locations.py`) and undocumented.
- **Dead schema and config**:
  - `AgencyAccount` (never seeded, since `seedAgencyAccounts` returns 0), `Politician`, `UnitPriceBenchmark` / `BillOfQuantity` /
    `EngineerSignature` (no populator in `src/`), `Comment`, `JWT_SECRET`;
  - `jsonwebtoken` and `bcryptjs` are runtime deps used only by scripts;
  - `react-simple-maps`, `topojson-client` and `d3-geo` are unused by the app;
  - `@types/*` packages sit in `dependencies`.
- **Lint**: 34 `any` errors (boundary, barangays, choropleth, geo-spatial, news-scraper, boq).
- **Docs**: the README links to `../PHILTRACE_DOCUMENTATION.md`, outside the repo, and quotes a "26-endpoint API". PhilTrace and
  MAPATUNAI branding are mixed (`seed-all.ts`, demo e-mails).
- **Free-form strings**: `status` and `category` are free text (e.g. "Bridges, Other Buildings, Roads"), so category filters use
  `contains` and miscount.
- **Inconsistent UI**: `/search` and `/regions` still use the old gray/blue styling, unlike the redesigned token system.

---

## 2. Reworks (architecture)

**R1. One ingestion pipeline** (`src/lib/ingest/*`, used by cron, seed and scripts)
- Fetch → normalize (status enum, category list, contractor parsing) → resolve location (R2) → compute flags (one module) →
  bulk upsert in chunks of 1–5k via `INSERT … ON CONFLICT` → aggregate contractors in SQL.
- Never touch citizen-owned columns (`reportCount`, `avgRating`, `reviewCount`) or manually corrected locations.
- Run it as a durable, resumable job instead of one 60 s function: Vercel Workflow, or a cron that processes one cursor page per run
  and records progress in `SyncLog`. New scheduled work should use Vercel Schedules (`crons` still works). The Python/TLS-impersonation
  document scraper runs here (GitHub Action or offline worker), never in a request.
- Write a `ProjectSnapshot` row whenever money, progress or status changes. This is the foundation for F5.

**R2. Location as data, not a render-time guess**
- Add `resolvedProvinceId`, `resolvedRegionId` and `locationQuality` (`GPS` | `RECORD` | `PLACEHOLDER` | `CROWD_VERIFIED`).
- Backfill once with `geo-spatial.ts`. That module also needs a fix: it returns the *first* bbox candidate when no polygon contains the
  point, and only tests outer rings, so holes are ignored.
- Index the new columns and point stats, filters, choropleth, contractor aggregates, `points.json` generation and `displayLocation`
  at them.
- Placeholder projects get excluded from geofenced reviews, satellite and near-me, and get a "help locate this project" call to action.

**R3. Citizen reporting v2**
- Merge `Comment` and `Review` into one `CitizenReport` model and one flow (photo + observation + rating).
- Verification tiers shown honestly in the UI: unverified / phone-verified / multiple corroborations.
- OTP hardening from B3. Photos must come from our bucket: check the host and the `review-photos/{projectId}/` prefix. Optionally read
  EXIF time and GPS as a soft signal.
- All writes in one transaction. A moderation state (`PENDING` | `PUBLISHED` | `HIDDEN`) with a small admin view (F11).
- Corroboration keyed by verified phone hash or device token, not by IP.

**R4. Shared abuse protection**
- One `rateLimit()` backed by Redis (Upstash) with presets per route class: AI, OTP, upload, write, scrape.
- Bot protection (BotID or Turnstile) on OTP send and report submit.
- Delete or lock (cron-secret) the routes nobody uses: B20, B21.

**R5. Server-render the project page**
- Make `/projects/[id]` a server component that loads the project once (`cache()`d and shared with `generateMetadata` and the OG
  image), and hydrate only the interactive islands (tabs, satellite, report modal).
- Tag-based revalidation on report submit instead of `max-age=60` on a personal-feeling response (fixes the B12 staleness).
- Read `node_modules/next/dist/docs/` for the Next 16 caching APIs before writing this (per AGENTS.md).

**R6. Map data delivery**
- Generate `points` at sync time with a content hash in the filename and serve it `immutable`.
- Drop `names.json` from the initial load: fetch names for the visible list or popup by ID (a small batch endpoint), or ship
  per-region name shards.
- Longer term: PMTiles or vector tiles.
- Delete the ≈90 MB of unused JSON. Load boundary data once per instance and memoize it.

**R7. API hygiene**
- `zod` schemas per route, plus a shared `parsePagination()` (clamp page ≥ 1, 1 ≤ limit ≤ 100).
- One error shape. Typed responses shared with the hooks.

**R8. Search that understands people**
- `pg_trgm` GIN indexes on `name` and `contractorRaw`, or Postgres FTS with a `tsvector` column.
- Stop-word removal. Intent parsing: "overdue", "late" → `flag=overdue`; place names → the resolved province or city filter;
  contract-ID pattern → direct hit.
- Make the suggestion chips real filtered queries.

---

## 3. New features (ranked by value for the mission vs. effort)

| # | Feature | Why it matters | Depends on |
| :--- | :--- | :--- | :--- |
| F1 | **Contractor profile pages** `/contractors/[id]`: SSR, shareable OG image, portfolio map, delay and termination record, JV partners, **PCAB revoked status** | Contractors are the main accountability unit; data already exists but is only shown as cards | B11, R1 |
| F2 | **Procurement red flags** from `biddersJson`: single-bidder awards, the same bidders repeatedly, award ≥ 99% of ABC, recurring JV pairs | Among the strongest transparency signals; the data is already collected | R1 |
| F3 | **Area report cards** for province, city and barangay (SSR), replacing the orphaned `/regions` page: totals, worst projects, share flagged, top contractors | Local relevance drives sharing; fixes B18 | R2 |
| F4 | **Crowd location fixing**: "This pin is wrong / help locate this project", with moderated proposals | Turns the ~33k placeholder projects into a participation hook | R2, R3, F11 |
| F5 | **History and change feed**: per-project timeline of payments, progress and status from snapshots, plus a site-wide "what changed since last sync" (new flags, payment jumps with no progress) | Today only current state exists; change over time is where anomalies show | R1 |
| F6 | **Evidence pack export**: one PDF with records, satellite before/after, citizen photos and timeline, plus a prefilled eFOI / COA request template | Gives citizens and journalists something actionable | R5 |
| F7 | **"Possible ghost projects" ranking**: batch-run the satellite AI on projects paid ≥ 80% with low progress, rank "no visible change" cases with careful wording and a disclaimer | The headline promise of the product, done responsibly | B4/R4, R1 |
| F8 | **Watchlist and alerts** for a project, area or contractor, via e-mail, SMS (reuse OTP) or web push | Brings people back; needs light accounts | R3, R4 |
| F9 | **Open data**: CSV/JSON export of any filtered list, a documented rate-limited public API, and a data-quality page (placeholder count, misfiled count, last sync) | Credibility and reuse by researchers and newsrooms | R2, R7 |
| F10 | **Low-data / PWA field mode**: installable, photo capture queued offline and sent when back online | Reporters are on mobile data at the site | R3 |
| F11 | **Moderator console**: report queue, location proposals, takedowns, audit log | Required before reports and news go public at scale | R3 |
| F12 | **Full Filipino UI** (today only the AI summary has EN/FIL) | Reach | — |
| F13 | **Observability**: sync dashboard from `SyncLog`, error tracking, custom metrics on AI and OTP spend | Catch silent failures like B5 and B6 | R1 |

---

## 4. Execution roadmap

**Phase 0 — Hotfixes (≈1 day)**
- B1: pass coordinates; block placeholder projects in the modal.
- B2: escape and validate the document route.
- B9: exact contractor match only.
- B14: stop lowercasing the flag value.
- B16 + R7 basics: `parsePagination`, clamp radius and limits.
- B22: encode IDs in URLs.
- B12 staleness: `cache: 'no-store'` on the refetch after submit.
- Stop the bleeding on B4: require an existing project before any AI call, take the Python scraper out of GET handlers, and put
  `/api/news` POST, `/api/seed` and the legacy `/api/report*` behind `CRON_SECRET` or delete them.
- Verify the Supabase storage env in Vercel.

**Phase 1 — Security & abuse (2–3 days)**
- R4 shared limiter + bot check.
- B3 OTP hardening.
- B12 review integrity: no hash without OTP, photo URL allow-list, transaction, real quality input or remove it.

**Phase 2 — Data correctness (≈1 week)**
- R2 migration + backfill, which resolves B7 and B8.
- B13 flag definitions, tested and backfilled.
- B11 contractor normalization (`ProjectContractor`, PCAB ID, revoked flag).
- B10 news matching rules.
- Regenerate `points.json` and `ph-3d.json` from the resolved data so the map, homepage and stats agree.

**Phase 3 — Pipeline (≈1 week)**
- R1 resumable ingest + snapshots.
- Fix the cron schedule and runtime; consolidate scripts into `scripts/ingest/*` with a README; delete one-offs.

**Phase 4 — Performance (3–4 days)**
- Trigram/FTS indexes (R8).
- Precomputed region/province stats table refreshed by the pipeline (makes `/api/stats` instant).
- R5 SSR project page.
- R6 map payload; delete the 90 MB of dead data.

**Phase 5 — Tests & hygiene (runs alongside Phases 1–4)**
- Vitest unit tests for `anomaly-flags`, `geo`, `format.parseContractors`, `ai-summary.coerce*`, `location`, `satellite-releases`.
- Route tests against a throwaway Postgres (Docker or a Neon branch) for reviews, OTP and projects pagination.
- Playwright e2e: submit report, map loads pins, search filters, contractor drawer.
- Fix the 34 lint errors and add `lint` + `tsc` + tests to CI.
- Remove dead models, deps and env; fix the README; unify branding; restyle `/search` with the design tokens.

**Phase 6 — Features**
- F1 → F2 → F3 → F11 → F4 → F5 → F6 → F7 → F9 → F8 → F10 → F12.
- F11 (moderation) must land before any feature that publishes citizen or news content at scale.

---

## 5. Decisions needed from the owner

1. **Report verification**: require phone OTP for every report (stronger, but adds friction and SMS cost), or allow unverified reports
   clearly labelled as such?
2. **Hosting**: is production on Vercel? That decides how the Python scraper and runtime file writes get replaced (B6, B19).
3. **Storage**: is the Supabase `review-photos` bucket provisioned in production? Without it reports return 503.
4. **Legacy `Comment` / `/api/report` system**: merge into the new report model (recommended) or delete?
5. **Accounts**: are light accounts (phone or e-mail magic link) acceptable for watchlists and moderators (F8, F11)?
6. **Public naming of "risk"**: the legal and editorial wording for F7, plus the disclaimer text, should be approved before launch.
