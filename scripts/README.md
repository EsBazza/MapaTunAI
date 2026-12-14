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

## DPWH ingest (being replaced)

The Python scripts below are the current way data gets in. Phase 2 of the roadmap replaces them with one pipeline
(`scripts/ingest/` plus a nightly GitHub Action), and they will be deleted then.

| Script | What it does |
|---|---|
| `sync_live_dpwh.py` | Pages the DPWH transparency API with `curl_cffi` (Chrome impersonation) and upserts projects |
| `fetch_dpwh_contract.py` | Fetches one contract's detail record |
| `sync_documents_from_scraper.py` | Loads contract documents from a local scraper archive |
| `sync_from_dpwh_scraper.py` | Loads projects from a local scraper archive (`.tar`) |
| `ingest_all_dpwh.py` | One-time bulk load from the Hugging Face parquet dataset |

**Note:** these scripts compute their own flags, which disagree with `src/lib/anomaly-flags.ts`. Recompute the flags after running any of them.
