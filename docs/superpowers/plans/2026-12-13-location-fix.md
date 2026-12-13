# Plan: one trusted location per project (audit R2, fixes B7 + B8)

## Why

Today each page works out where a project is in its own way:

- **Display** (`src/lib/location.ts`) guesses on every request. It loads a 12.5 MB polygon file
  (`spatial_province_polygons.json`, which uses pre-2019 names such as ARMM) and runs a point-in-polygon test.
- **Filters, search, `/api/stats`, the choropleth and contractor totals** use the stored `provinceId`.
- **The map and the homepage 3D cards** use region and province indices baked into `points.json` and `ph-3d.json` by scripts.

So the same project can be in Cebu on one page and Ilocos Norte on another. On top of that, 32,699 projects sit on one placeholder pin
in Manila.

Goal: work out each project's location **once**, save it with a quality label, and have every page, filter, count and map file read
that saved value.

## What the data says (measured on production, read-only, 2026-12-13)

| | Projects |
| :--- | ---: |
| Total | 246,176 |
| Real coordinates | 213,477 |
| … inside a province polygon (2023 PSGC `provinces.json`) | 211,211 |
| … stored province agrees with the GPS province | 205,532 (97%) |
| … stored province disagrees with the GPS province | 5,679 |
| … outside every polygon (coast or offshore) | 2,266 |
| On the Manila placeholder pin | 32,699 |
| … stored under Ilocos Norte (the old importer's catch-all) | 6,648 |
| … stored under another province | 26,051 |

**Most disagreements come from province-name mismatches, not wrong pins.**
- The polygons split NCR into four districts and list Isabela City separately; the database has "Metropolitan Manila" and Basilan.
- The newer provinces (Davao Occidental, Maguindanao del Norte/Sur) are in the database, but older rows still carry the parent
  province.

**The contract ID names the DPWH office that runs the project, and that predicts the province very well.**
- In `24CD0103`, `CD` is the implementing district office.
- 204 of the 227 office codes have at least 90% of their GPS-located projects in a single province.
- 29,058 of the 32,699 placeholder projects belong to one of those offices.
- 30,499 belong to an office that is at least 95% in a single region.
- Single-letter codes (e.g. `D`) are regional offices and `Z` is the central office. Neither predicts a province.

**For placeholder projects, the stored province is usually right.** It matches the office's province for 24,798 of 26,051 rows (95%).
The rest are bugs in `src/lib/province-normalizer.ts`:
- `"Quezon City DEO"` → strip " City DEO" → "Quezon" → **Quezon province** (505 rows; really Metro Manila).
- `"Cagayan de Oro City DEO"` → the partial `includes` match → **Cagayan** (109 rows; really Misamis Oriental).
- `"Isabela City DEO"` → **Isabela** (53 rows; really Basilan).
- Region-level records fall through to "any province in that region". That is where the Ilocos Norte catch-all comes from: of the 6,648
  rows, only 1,203 are Ilocos Norte by office.

**The nightly sync never runs.** `vercel.json` schedules `/api/cron/sync`, but the route only exports `POST`, and Vercel Cron sends
`GET`. Confirm in the Vercel logs.
- Nothing will overwrite a backfill in the meantime.
- The resolver still has to be wired into the sync paths, so that a fixed sync doesn't reintroduce the bugs.

## Design

### Location quality levels

```prisma
enum LocationQuality {
  GPS          // real coordinates inside a province polygon
  GPS_NEAR     // real coordinates just off the coast, within 10 km of a province (nearest wins)
  RECORD       // no real pin; DPWH record province, consistent with the implementing office
  OFFICE       // no real pin; record missing or contradicted, province inferred from an office that is ≥90% one province
  NAME         // no real pin; province named in the project title (added during Phase A, see below)
  REGION_ONLY  // only the region is known (regional or impure office, region ≥95%)
  UNKNOWN
  MANUAL       // reserved: set by a person (later: crowd location fixing). The resolver never overwrites it.
}
```

Only `GPS` and `GPS_NEAR` count as an **exact pin**. Pages may show a pin, satellite imagery, "near me" results and the report geofence
only for those.

### Schema (new migration, additive)

On `Project`:
- `resolvedProvinceId String?` → `Province`, with `@@index`.
- `resolvedRegionId String?` → `Region`, with `@@index`. Stored separately because `REGION_ONLY` rows have no province.
- `resolvedCityPsgc String?`: municipality or city from `municities.json`, filled for exact-pin rows only. Nothing uses it yet; it lays
  the groundwork for area report cards (F3).
- `locationQuality LocationQuality @default(UNKNOWN)`, with `@@index`.
- `implementingOffice String?`: the raw DPWH office string (e.g. "Quezon City DEO") from the sync. Today it is thrown away after the
  lookup.
- `locationResolvedAt DateTime?`

`provinceId` stays as the **record** province. Phase B renames the relation to `recordProvince` (same column), so that every place
still reading it fails to compile and gets moved over. It also becomes nullable, so a record that can't be mapped no longer needs a
fake province.

### One geography module: `src/lib/location/`

- **`polygons.ts`**: loads `public/geo/provinces.json` (2023 PSGC, 88 features) once.
  - Uses `pointInPolygons` from `src/lib/geo-bounds.ts`, which handles holes.
  - When no polygon contains the point, returns **nothing**. Today's `geo-spatial.ts` returns the first bounding-box candidate instead.
  - Provides `nearestProvince(lng, lat, maxKm)` for `GPS_NEAR`.
- **`names.ts`**: maps polygon names to database provinces in a single table.
  - The four NCR districts → Metropolitan Manila.
  - City of Isabela → Basilan.
  - The unnamed BARMM Special Geographic Area (`adm2_psgc 1909900000`) → BARMM region with no province.
  - A unit test asserts that every one of the 88 features maps.
- **`office.ts`**:
  - `officeCode(contractId)` parses `^\d{2}([A-Z]{1,2}|[A-Z]\d)`.
  - The office table, `office-table.json`, is generated from GPS-located rows: for each code, the share of projects per province and
    per region. It is committed and regenerated by each backfill.
- **`resolve.ts`**: a pure function. Given `{gpsLat, gpsLng, recordProvinceId, contractId, currentQuality}` plus the tables, it returns
  `{provinceId, regionId, cityPsgc, quality}`. It tries these in order:
  1. A `MANUAL` value already set → keep it.
  2. Real coordinates inside a polygon → `GPS`. If the GPS province disagrees with a ≥90% office, GPS still wins; the row is counted in
     the dry-run report so a person can review it.
  3. Real coordinates within 10 km of a polygon → `GPS_NEAR`.
  4. Record province present, not the catch-all, and either agrees with the office or the office is not ≥90% → `RECORD`.
     A record that contradicts a ≥90% office → `OFFICE`. This catches the Quezon, Cagayan and Isabela bugs without special cases.
  5. Office ≥90% one province → `OFFICE`.
  6. Office ≥95% one region → `REGION_ONLY`.
  7. Otherwise `UNKNOWN`.
- **`display.ts`**: replaces `displayLocation`. It reads the saved columns only, with no file reads at request time. It returns
  `{province, region, quality, exactPin, label}`, with these labels:
  - `GPS`: "Batangas".
  - `RECORD` / `OFFICE`: "Batangas · approximate".
  - `REGION_ONLY`: "CALABARZON · province not confirmed".
  - `UNKNOWN`: "Location not confirmed".
- `isPlaceholderCoords` stays, but only the resolver uses it. Everything else asks `exactPin`.

Expected result, estimated from the probe (the dry run prints the exact numbers):
- About 211k `GPS` and up to about 2.3k `GPS_NEAR`.
- About 25k `RECORD`, about 4k `OFFICE`, about 1.5k `REGION_ONLY` and about 2k `UNKNOWN`.

So roughly 9 in 10 placeholder projects get a province, and nearly all the rest at least get a region.

## Phase A result (done 2026-12-13)

Applied on production Neon: migrations `20261214090000_location_resolved` and `20261214100000_location_quality_name`, then the
backfill. A second run finds 0 rows to change.

| Quality | Projects |
| :--- | ---: |
| GPS | 211,287 |
| GPS_NEAR | 2,120 |
| RECORD | 25,966 |
| OFFICE | 3,831 |
| NAME | 1,942 |
| REGION_ONLY | 777 |
| UNKNOWN | 253 |

- **NAME level.** The first run left 863 projects unknown, among them the Davao City Bypass (`18Z00004`: central office `Z`, catch-all
  record). So a title step was added after OFFICE (`src/lib/location/title.ts`). It counts only province names and city names, never
  plain municipality names. Where phrases overlap the longest one wins, and when several provinces are named the last mention wins. A
  regional office restricts the match to its own region. Names that are really people or streets are skipped ("MANUEL L. QUEZON
  ELEMENTARY SCHOOL", "RIZAL AVENUE").
- **Spot checks.** `18Z00004` → Davao del Sur (NAME); `16OC0005` (Parañaque) → Metro Manila (OFFICE); `16AA0185` → Ilocos Norte
  (RECORD). No placeholder row is marked as an exact pin, and every saved region matches its province's region. Ilocos Norte holds
  5,200 projects, down from 11,266.
- **1,357 real pins disagree with a ≥90% office.** They are mostly in neighbouring provinces (Rizal or Bulacan vs Metro Manila). The pin
  wins. About 30 pins sit in Metro Manila for offices in faraway provinces; those may be near-placeholder pins worth a later look.
- **No Neon branch.** There is no Neon API key or CLI on this machine. The backfill ran straight on production instead, which was safe
  because nothing reads the new columns until Phase B.
- **Office table** committed at `src/lib/location/office-table.json`; it is regenerated by every backfill run.
- **`src/lib/dpwh-scraper.ts` turned out to be unused** (nothing imports it since Phase 0). It is not wired to the resolver and is
  deleted in Phase C instead.

## Phase B result (done 2026-12-14)

Migration `20261214120000_record_province_optional` applied on production (`provinceId` may be null; the relation is now
`recordProvince`). Every reader uses the saved location:

- **APIs:** `/api/projects` (search also matches the saved province and region; `province` and `region` filters use exact names;
  new `location=exact|approximate`), project detail, share card, AI summary, BOQ benchmarks, news, stats (grouped by saved region,
  plus `unknownLocation`), nearby, satellite, reports, uploads and corroboration. The last five now gate on `locationQuality` (GPS,
  GPS_NEAR or MANUAL) instead of the placeholder check. The unused `/api/map/clusters` and `/api/map/choropleth` were deleted.
- **Pages:** the project header shows the saved province, an "Approximate" badge and one line on where the location comes from;
  "Show on map", the satellite photo, the year-by-year satellite view and reports appear only for exact pins.
- **Map:** `scripts/generate-map-data.ts` now reads the database directly (the `all_projects.json` step and
  `compact-map-data.mjs` are gone). `points.json` holds the 213,407 exact pins under their saved region and province, plus
  per-province totals that include approximate projects. Picking a region or province shows "N more projects here have no exact
  pin yet" with a list. Older names in the area list (Compostela Valley, North Cotabato, Maguindanao) map to the current provinces.
- **Homepage:** `ph-3d.json` counts 245,070 projects by saved province (31,739 of them approximate); 1,106 have no province.

Checks: `/api/stats` totals 246,176 (245,923 in regions + 253 unknown). Cebu: 9,183 projects (7,798 exact, 1,385 approximate).
`18Z00004` → Davao del Sur · approximate. Nearby at the Manila placeholder point returns no placeholder rows.

## Phases

### Phase A: columns, resolver, backfill (no visible change)

1. Migration `…_location_resolved`, generated with `prisma migrate diff` as before and applied with `prisma migrate deploy`.
2. `src/lib/location/*` as above, with vitest coverage:
   - each step of the resolve order;
   - holes, the NCR merge, Isabela City, the offshore snap;
   - the office code parser;
   - every polygon name mapping;
   - display labels.
3. `scripts/location/build-office-table.ts` and `scripts/location/backfill.ts`.
   - **Dry run by default.** It prints:
     - counts per quality;
     - a before/after matrix against the current displayed province;
     - 10 random samples per quality, with project names to check by eye;
     - the "GPS disagrees with office" list.
   - `--apply` writes in batches of 1,000 (`UPDATE … FROM (VALUES …)`). It is idempotent and never touches `MANUAL` rows.
   - **Safety:** your local `.env` points at production, so `--apply` also needs `--host=<db host>` matching `DATABASE_URL`.
4. Run on a **Neon branch** copied from production first (Neon console → Branches → Create; or `neonctl`). Check the numbers, then run
   on production.
5. Wire the resolver into every write path:
   - `api/cron/sync`, `api/seed`, `src/lib/dpwh-scraper.ts`;
   - store `implementingOffice`;
   - remove the partial `includes` match and the "first province in region" fallback from `province-normalizer.ts`.

   The sync's `GET` handler is still left for the pipeline plan (R1), but its writes become correct.

### Phase B: every reader switches to the saved location

| Where | Change |
| :--- | :--- |
| `api/projects` | `province` / `region` filters match `resolvedProvinceId` / `resolvedRegionId` by exact name (no `contains`). Search tokens match the resolved names. Remove the per-row `displayLocation` rewrite of `province`. Add an optional `location=exact|approximate` filter. |
| `api/projects/[id]`, `share-data.ts`, `ai-project.ts` | Return `location: {province, region, quality, exactPin, label}`. The AI prompt says "approximate" when there is no exact pin. |
| `api/stats` | Group by `resolvedRegionId` directly (no join through `Province`), plus an "unknown location" bucket, so the totals add up to 246,176. |
| `api/nearby`, `api/projects/[id]/satellite`, `api/ai/satellite`, `api/reports`, `api/reports/upload` | Gate on `exactPin`, not coordinate tolerance. |
| `CommunityTab`, `ReportFlow`, `SatelliteTimeline`, `DrillDownPanel`, map "Show on map" | Use `exactPin` from the API. The satellite tab and "Show on map" are hidden for approximate projects. |
| `api/contracts/[id]/boq` | Use `resolvedRegionId`. |
| `api/map/clusters`, `api/map/choropleth` | No consumer (audit B21): delete them instead of migrating. |
| Project page header | Location line with an "approximate" badge, and a one-line explanation for non-exact projects. |

**Map files:** merge `generate-map-data.ts` and `compact-map-data.mjs` into one script that reads the database directly.
- This removes the 62 MB `all_projects.json` step.
- `points.json` gets only exact-pin projects, so no more 32k pins stacked on Manila City Hall.
- Region and province indices come from the database tables.
- The map's area panel shows "N more projects here have no exact pin", linking to the filtered list.

**Homepage:** `build-ph-3d.mjs` counts per resolved province from the database (all levels with a province), so the 3D cards and
`/api/stats` match.

### Phase C: cleanup (after a few days live)

- Delete `geo-spatial.ts`, `spatial_province_polygons.json` (12.5 MB) and `all_projects.json` (62 MB).
- Delete the one-off realign scripts: `fix-province-from-gps.ts`, `fast_realign.py`, `realign_locations.py`.
- Delete the unused `src/lib/dpwh-scraper.ts`.
- Note in the README how to rerun the backfill.

## Checks

- **Static and unit:** tsc, vitest, eslint on the touched files, `next build`.
- **Dry-run numbers:** close to the estimates above.
- **Spot checks:**
  - 10 samples per quality read correctly from the project name.
  - `18Z00004` (Davao City Bypass, ₱13.2B) → Davao del Sur, approximate.
  - The Quezon City, Cagayan de Oro and Isabela City rows land in Metro Manila, Misamis Oriental and Basilan.
- **Consistency:**
  - `/api/stats` total = 246,176.
  - The ph-3d province counts plus region-only plus unknown = the same total.
  - `?province=Cebu` returns only rows labelled Cebu.
  - The region page chips match the list counts.
- **Map:** no point within 0.001° of the placeholder in `points.json`. The download gets about 13% smaller.
- **Reports:** the geofence and the "I saw this too" check still work on an exact-pin project. They are refused on an approximate one.
- **Speed:** `/api/projects` no longer loads polygons per request. Record the response times before and after.
- **Production:** smoke test the same URLs as the last deploy, plus `/map`, `/search?province=Cebu` and an approximate project page.

## Rollout and rollback

1. **Phase A:** one commit and deploy (additive migration, no reader changes), then the backfill on a Neon branch, then on production.
2. **Phase B:** one commit, then regenerate the map files and the homepage data, then deploy.
3. **Phase C:** one commit, a few days later.

**Rollback:** `provinceId` and the coordinates are never modified, so reverting the Phase B commit restores today's behaviour. The new
columns can stay.

Effort: about 4–5 days (A: 2, B: 2, C: half a day).

## Decisions for the owner (recommendations first)

1. **Approximate projects in counts and filters:** include `RECORD` and `OFFICE` projects in their province's counts and filters,
   labelled "approximate" *(recommended)*. The alternative is counting only exact pins and dropping about 30k projects from area totals.
2. **Reports on approximate projects:** keep them blocked for now *(recommended)*, because the 15 km check needs a real pin. The later
   "help locate this project" feature can unlock them.
3. **The 32k Manila pins:** remove them from the map and list them in the area panel *(recommended)*. The alternative is a faded pin at
   the province centre.
