# scripts/

Everything here runs by hand from the repo root. **Scripts that write to the database use `DATABASE_URL` from `.env`.**
Local `.env` points at the separate dev Neon project (`ep-morning-art`). Production (`ep-fancy-cherry`) is under
`PROD_DATABASE_URL` and is written to only on purpose.

## Map and boundary data (writes files in `public/geo/`)

| Script | What it does | Run after |
|---|---|---|
| `generate-map-data.ts` (`npm run generate:map`) | Reads projects and writes `points.bin.gz`, `overview.json` (the zoomed-out clusters drawn first) and the name slices in `names/` (layout in `lib/map-shards.ts`) | any data change |
| `download-faeldon-medres.mjs` | Downloads region and province boundaries (faeldon/philippines-json-maps 2023) | — |
| `download-faeldon-municities.mjs` | Downloads city and municipality boundaries into `municities.json` and `2023/muni_lookup.json` | — |
| `add-huc-municities.mjs` | Adds the 16 highly urbanized cities the 2023 city files leave out | `download-faeldon-municities` |
| `prepare-geojson.mjs` | Combines the raw region and province files into the served files | downloads |
| `round-boundaries.ts` | Rounds `regions.json`, `provinces.json` and `municities.json` to 5 decimals | any boundary change |
| `simplify-boundaries.mjs` (`node`) | Writes the lighter copies the map draws, in `display/`: regions and provinces simplified to ~200 m, cities exact. The server keeps reading the exact files | `round-boundaries` |
| `build_full_location_hierarchy.mjs` | Builds `full_location_hierarchy.json` (region → province → city) from the raw city files | downloads |
| `generate-real-centroids.ts` (`npm run generate:centroids`) | Writes `region_centroids.json` (bounds, centre, zoom per area) | downloads |
| `build-ph-3d.mjs` (`npx tsx`) | Builds `ph-3d.json` for the home page's 3D map | `generate-map-data` |
| `make-hero-bridge.py` | Cuts the hero bridge image into the three animated pieces | changing the photo |

## Database

| Script | What it does |
|---|---|
| `init-db.ts` | Seeds the official regions and provinces (PSA PSGC) into an empty database |
| `seed-all.ts` (`npm run seed`) | Full seed for a fresh database |
| `location/backfill.ts` | Saves one resolved location per project. Dry run unless both write flags are given |
| `dev-refresh-totals.ts` | Rebuilds area and contractor totals on the dev database after copying projects into it. Refuses production |
| `import-document-links.ts` | Fills contract document links from a saved copy of DPWH's project API (no requests to DPWH) |
| `parse_contracts.ts` | Extracts bills of quantities from contract documents with Gemini (costs money; ask first) |

## Content checks

| Script | What it does |
|---|---|
| `news/check.ts` | Checks that every project, contractor and province linked from `src/data/news.ts` exists. Read-only; run it against production before merging a news change |
| `i18n-review-list.ts` | Writes `docs/i18n/fil-review.md`: every English string beside its Filipino version, for a reviewer |

## DPWH ingest (`scripts/ingest/`)

**The nightly sync is off** (`SYNC_ENABLED` is not `true`, so `.github/workflows/sync.yml` skips its schedule).
`fetch.py` gets past DPWH's bot check by imitating a browser. Don't run it, revive it or improve it. A file of DPWH's
project list that someone downloads themselves can still be imported with `run.ts`.

| Script | What it does |
|---|---|
| `ingest/run.ts` | Imports a download: new and changed projects, projects DPWH dropped, warning signs, contractor companies, area totals, history. Dry run unless `--apply` |
| `ingest/recompute-flags.ts` | Recomputes warning signs on their own. Dry run unless `--apply` |
| `ingest/fetch.py` | The downloader the sync used (see above) |

```bash
npx tsx --env-file=.env scripts/ingest/run.ts data/ingest/dpwh.ndjson            # dry run
npx tsx --env-file=.env scripts/ingest/run.ts data/ingest/dpwh.ndjson --apply    # writes
npm run generate:map                                                              # then refresh the map files
```

The logic lives in `src/lib/ingest/` with unit tests. It never overwrites citizen data, AI summaries or a location
people set (`MANUAL`, `CROWD`). Each `--apply` after the first saves a history snapshot for every project that changed.
