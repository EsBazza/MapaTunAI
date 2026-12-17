# MapaTunAI

A public map of DPWH infrastructure projects in the Philippines: what each contract cost, how much was paid,
how far the work is, and the warning signs in the record. People near a project can check it and post a report
with photos.

Live at **https://mapatunai.vercel.app** (English) and `/fil` (Filipino).

- [PRODUCT.md](PRODUCT.md): who it is for and what it must do
- [DESIGN.md](DESIGN.md): the design system
- [scripts/README.md](scripts/README.md): data, map-file and database scripts

## Stack

Next.js 16 (App Router) on Vercel, Postgres on Neon via Prisma, Mapbox GL for the map, Gemini for summaries and
questions, Vercel Blob for report photos, Upstash Redis for rate limits, Vercel BotID on the write routes.
Read `node_modules/next/dist/docs/` before writing Next.js code (see [AGENTS.md](AGENTS.md)).

## Run it locally

```bash
npm install
cp .env.example .env    # then fill it in (see below)
npm run dev             # http://localhost:3000
```

`.env.example` lists every variable. The ones that matter most:

| Variable | What it is |
|---|---|
| `DATABASE_URL`, `DIRECT_URL` | The **dev** Neon project. Production's URLs live under `PROD_DATABASE_URL` / `PROD_DIRECT_URL` and no code reads them |
| `NEXT_PUBLIC_MAPBOX_TOKEN` | Mapbox public token |
| `GEMINI_API_KEY` | Project summaries and "Ask about this project" |
| `PHONE_HASH_SECRET`, `REPORTER_SESSION_SECRET` | Reporter hashing and the 30-day verified-device cookie (32+ characters each) |
| `CRON_SECRET` | Bearer token for `/api/revalidate` and `/api/verify/health` |
| `DEMO_OTP_BYPASS` | `"true"` lets the test address skip the real code locally and on previews (never on production) |

## Checks

```bash
npm run lint
npx tsc --noEmit
npm test                         # unit tests (Vitest)
npx playwright test              # device tests on 5 screen sizes; starts its own server
npx next build
```

Run the phone-verification flows against `npm run dev`: Vercel BotID only exists on Vercel. After changing data in the
dev database, POST `/api/revalidate` (Bearer `CRON_SECRET`) or cached pages keep the old totals.

## Deploying and the database

- **A push to `main` deploys production.** Work on a branch and open a pull request; CI runs lint, types, unit tests,
  the build and the device tests against the dev database.
- **Migrations are applied by hand**, dev first, then production: `npx prisma migrate deploy` with `.env` pointing at
  the right database. Check the host before any write.
- Production is on Neon's free plan (1 GB, history included): keep bulk writes small or spread out.
