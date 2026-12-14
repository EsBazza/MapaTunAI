# scripts/

Everything here runs by hand from the repo root. **Scripts that write to the database use `DATABASE_URL` from `.env`.**
Point `.env` at the Neon `dev` branch, never at production, unless you mean to change production.

## Map and boundary data (writes files in `public/geo/`)

| Script | What it does | Run after |
|---|---|---|
| `generate-map-data.ts` (`npm run generate:map`) | Reads projects and writes `points.json` plus the name slices in `names/` | any data change |
| `reshard-map-data.ts` | Re-slices names for an existing `points.json` without touching the database | changing the slice size |
| `round-boundaries.ts` | Rounds `regions.json`, `provinces.json` and `municities.json` to 5 decimals | any `download-faeldon-*` |
| `download-faeldon-medres.mjs` | Downloads region and province boundaries (faeldon/philippines-json-maps 2023) | — |
| `download-faeldon-municities.mjs` | Downloads city and municipality boundaries into `municities.json` | — |
| `download-faeldon-2023.mjs` | Downloads the low-res 2023 province and district sets | — |
| `prepare-geojson.mjs` | Combines the raw region and province files into the served files | downloads |
| `build_full_location_hierarchy.mjs` | Builds `full_location_hierarchy.json` (region → province → city) from the raw city files | downloads |
| `generate-real-centroids.ts` (`npm run generate:centroids`) | Writes `region_centroids.json` (bounds, centre, zoom per area) | downloads |
| `build-ph-3d.mjs` | Builds `ph-3d.json` for the landing page's 3D map | `generate-map-data` |
| `make-hero-bridge.py` | Cuts the hero bridge image into the three animated pieces | changing the photo |

## Database

| Script | What it does |
|---|---|
| `init-db.ts` | Seeds the official regions and provinces (PSA PSGC) into an empty database |
| `seed-all.ts` (`npm run seed`) | Full seed for a fresh database |
| `location/backfill.ts` | Saves one resolved location per project (see `docs/superpowers/plans/2026-12-13-location-fix.md`) |
| `parse_contracts.ts` | Extracts bills of quantities from contract documents with Gemini (costs money; ask first) |
| `verify-migration.ts` (`npm run db:verify-copy`) | Compares row counts and checksums between two databases. Read-only |

## DPWH ingest (`scripts/ingest/`)

One pipeline brings DPWH's data in. `.github/workflows/sync.yml` runs it every night at 02:00 Philippine time;
you can also run it by hand.

| Script | What it does |
|---|---|
| `ingest/fetch.py` | Downloads DPWH's public project list to NDJSON (`pip install -r scripts/ingest/requirements.txt`). About 2 hours; `--pages N` for a test, `--resume` after an interruption |
| `ingest/run.ts` | Imports a download: new and changed projects, projects DPWH dropped, warning signs, contractor companies, area totals, history. Dry run unless `--apply` |
| `ingest/recompute-flags.ts` | Recomputes warning signs and the old contractor totals on their own. Dry run unless `--apply` |

```bash
python scripts/ingest/fetch.py --out data/ingest/dpwh.ndjson --pages 2
npx tsx --env-file=.env scripts/ingest/run.ts data/ingest/dpwh.ndjson            # dry run
npx tsx --env-file=.env scripts/ingest/run.ts data/ingest/dpwh.ndjson --apply    # writes
npm run generate:map                                                              # then refresh the map files
```

The logic lives in `src/lib/ingest/` with unit tests. It never overwrites citizen data, AI summaries or a location
a person set (`MANUAL`). The first `--apply` run saves no change history (its differences include clean-up of older
imports); later runs save a snapshot for every project that changed.

| Other ingest script | What it does |
|---|---|
| `sync_documents_from_scraper.py` | Loads contract documents from a local scraper archive |
