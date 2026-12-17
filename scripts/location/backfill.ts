/**
 * Saves one trusted location per project (resolvedProvinceId, resolvedRegionId,
 * resolvedCityPsgc, locationQuality), first match wins: a real GPS pin, the DPWH record province, the
 * implementing office's province, then a province named in the title (full rules: src/lib/location/resolve.ts).
 * The map, search and area totals all read these columns.
 *
 *  1. Rebuilds src/lib/location/office-table.json from projects with a real pin
 *     (the sync uses the same table, so commit it after a run).
 *  2. Resolves every project and prints counts, the biggest changes and samples.
 *  3. With --apply, writes only the rows that changed. MANUAL and CROWD rows are never touched,
 *     then recomputes the area report-card totals, which read these columns.
 *
 * DRY RUN by default. Writing needs both flags, because .env may point at production:
 *   npx tsx --env-file=.env --tsconfig tsconfig.json scripts/location/backfill.ts
 *   npx tsx --env-file=.env --tsconfig tsconfig.json scripts/location/backfill.ts --apply --host=<db host>
 */
import fs from 'fs';
import path from 'path';
import { Prisma, PrismaClient, type LocationQuality } from '@prisma/client';
import { loadLocationContext } from '@/lib/location/context';
import { officeCode, type OfficeTableFile } from '@/lib/location/office';
import { shouldResolve, OFFICE_PROVINCE_SHARE, MIN_OFFICE_SAMPLE, type ResolvedLocation } from '@/lib/location/resolve';
import { isPlaceholderCoords } from '@/lib/coords';
import { computeAreaStats, writeAreaStats } from '@/lib/ingest/area-stats';

const APPLY = process.argv.includes('--apply');
const HOST_ARG = process.argv.find((a) => a.startsWith('--host='))?.slice('--host='.length);
const BATCH = 1000;
const OFFICE_TABLE_PATH = path.join(process.cwd(), 'src', 'lib', 'location', 'office-table.json');

const prisma = new PrismaClient();

interface Row {
  id: string;
  name: string;
  gpsLat: number;
  gpsLng: number;
  provinceId: string;
  locationQuality: LocationQuality;
  resolvedProvinceId: string | null;
  resolvedRegionId: string | null;
  resolvedCityPsgc: string | null;
}

const bump = <K>(m: Map<K, number>, k: K, by = 1) => m.set(k, (m.get(k) ?? 0) + by);
const top = <K>(m: Map<K, number>, n: number) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n);

function checkHost() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  const host = new URL(url).hostname;
  if (!HOST_ARG) throw new Error(`--apply needs --host=${host} to confirm which database to write to`);
  if (HOST_ARG !== host) throw new Error(`--host=${HOST_ARG} does not match DATABASE_URL host ${host}`);
  return host;
}

async function main() {
  if (APPLY) console.log(`APPLY to ${checkHost()}`);
  else console.log('DRY RUN (nothing is written to the database)');

  const t0 = Date.now();
  const [rows, provinces, regions] = await Promise.all([
    prisma.$queryRaw<Row[]>`SELECT id, name, "gpsLat", "gpsLng", "provinceId", "locationQuality",
      "resolvedProvinceId", "resolvedRegionId", "resolvedCityPsgc" FROM "Project"`,
    prisma.province.findMany({ select: { id: true, name: true } }),
    prisma.region.findMany({ select: { id: true, name: true } }),
  ]);
  const provinceName = new Map(provinces.map((p) => [p.id, p.name]));
  const regionName = new Map(regions.map((r) => [r.id, r.name]));
  console.log(`Loaded ${rows.length.toLocaleString()} projects in ${((Date.now() - t0) / 1000).toFixed(1)}s`);

  // ── 1. Office table from real pins ────────────────────────────────────────
  const empty: OfficeTableFile = { generatedAt: '', offices: {} };
  const geoOnly = await loadLocationContext(prisma, { officeTable: empty, withCities: false });
  const table: OfficeTableFile = { generatedAt: new Date().toISOString(), offices: {} };
  for (const r of rows) {
    if (isPlaceholderCoords(r.gpsLat, r.gpsLng)) continue;
    const hit = geoOnly.provinceAt(r.gpsLng, r.gpsLat);
    const code = officeCode(r.id);
    if (!hit || !code) continue;
    const entry = (table.offices[code] ??= { n: 0, provinces: {}, regions: {} });
    entry.n++;
    if (hit.provinceId) {
      const psgc = geoOnly.provincePsgcById.get(hit.provinceId)!;
      entry.provinces[psgc] = (entry.provinces[psgc] ?? 0) + 1;
    }
    if (hit.regionId) {
      const psgc = geoOnly.regionPsgcById.get(hit.regionId)!;
      entry.regions[psgc] = (entry.regions[psgc] ?? 0) + 1;
    }
  }
  table.offices = Object.fromEntries(Object.entries(table.offices).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(OFFICE_TABLE_PATH, JSON.stringify(table, null, 1) + '\n');
  console.log(`Office table: ${Object.keys(table.offices).length} offices → ${path.relative(process.cwd(), OFFICE_TABLE_PATH)}`);

  // ── 2. Resolve ────────────────────────────────────────────────────────────
  const ctx = await loadLocationContext(prisma, { officeTable: table });
  const byQuality = new Map<string, number>();
  const transitions = new Map<string, number>();
  const gpsVsOffice = new Map<string, number>();
  const samples = new Map<string, Array<{ row: Row; loc: ResolvedLocation }>>();
  const seen = new Map<string, number>();
  const changed: Array<{ id: string; loc: ResolvedLocation }> = [];
  let manual = 0;
  let withCity = 0;

  for (const row of rows) {
    if (!shouldResolve(row.locationQuality)) {
      manual++;
      continue;
    }
    const loc = ctx.resolve({ contractId: row.id, gpsLat: row.gpsLat, gpsLng: row.gpsLng, recordProvinceId: row.provinceId, title: row.name });
    bump(byQuality, loc.quality);
    if (loc.cityPsgc) withCity++;

    if (loc.provinceId !== row.provinceId) {
      const to = loc.provinceId ? provinceName.get(loc.provinceId) : loc.regionId ? `(region) ${regionName.get(loc.regionId)}` : '(unknown)';
      bump(transitions, `${provinceName.get(row.provinceId)} → ${to} [${loc.quality}]`);
    }
    if (loc.quality === 'GPS' && loc.provinceId) {
      const office = ctx.offices.get(officeCode(row.id) ?? '');
      if (office && office.n >= MIN_OFFICE_SAMPLE && office.topProvince && office.topProvince.share >= OFFICE_PROVINCE_SHARE && office.topProvince.id !== loc.provinceId) {
        bump(gpsVsOffice, `pin ${provinceName.get(loc.provinceId)} vs office ${provinceName.get(office.topProvince.id)}`);
      }
    }

    // Reservoir sample of 8 per quality.
    const n = bump(seen, loc.quality).get(loc.quality)!;
    const list = samples.get(loc.quality) ?? [];
    if (list.length < 8) list.push({ row, loc });
    else if (Math.random() < 8 / n) list[Math.floor(Math.random() * 8)] = { row, loc };
    samples.set(loc.quality, list);

    if (
      loc.quality !== row.locationQuality ||
      loc.provinceId !== row.resolvedProvinceId ||
      loc.regionId !== row.resolvedRegionId ||
      loc.cityPsgc !== row.resolvedCityPsgc
    ) {
      changed.push({ id: row.id, loc });
    }
  }

  // ── Report ────────────────────────────────────────────────────────────────
  console.log('\nBy quality:');
  for (const q of ['GPS', 'GPS_NEAR', 'RECORD', 'OFFICE', 'NAME', 'REGION_ONLY', 'UNKNOWN']) {
    console.log(`  ${q.padEnd(12)} ${String(byQuality.get(q) ?? 0).padStart(8)}`);
  }
  if (manual) console.log(`  MANUAL/CROWD (kept) ${manual}`);
  console.log(`  …with a city/municipality: ${withCity.toLocaleString()}`);

  console.log('\nBiggest changes vs the DPWH record province:');
  for (const [k, v] of top(transitions, 25)) console.log(`  ${String(v).padStart(6)}  ${k}`);

  console.log(`\nReal pin disagrees with a ≥${OFFICE_PROVINCE_SHARE * 100}% office (pin wins; review): ${[...gpsVsOffice.values()].reduce((a, b) => a + b, 0)}`);
  for (const [k, v] of top(gpsVsOffice, 10)) console.log(`  ${String(v).padStart(6)}  ${k}`);

  console.log('\nSamples:');
  for (const [q, list] of samples) {
    console.log(`  ${q}`);
    for (const { row, loc } of list) {
      const where = loc.provinceId ? provinceName.get(loc.provinceId) : loc.regionId ? `${regionName.get(loc.regionId)} (region only)` : '?';
      console.log(`    ${row.id.padEnd(10)} ${String(where).padEnd(24)} ${row.name.slice(0, 90)}`);
    }
  }

  console.log(`\nRows to write: ${changed.length.toLocaleString()}`);
  if (!APPLY) {
    console.log('Nothing was written to the database. Re-run with --apply --host=<db host> to save.');
    return;
  }

  let done = 0;
  for (let i = 0; i < changed.length; i += BATCH) {
    const chunk = changed.slice(i, i + BATCH);
    const values = Prisma.join(
      chunk.map(({ id, loc }) => Prisma.sql`(${id}, ${loc.provinceId}, ${loc.regionId}, ${loc.cityPsgc}, ${loc.quality})`)
    );
    await prisma.$executeRaw`
      UPDATE "Project" AS p SET
        "resolvedProvinceId" = v.prov::text,
        "resolvedRegionId"   = v.reg::text,
        "resolvedCityPsgc"   = v.city::text,
        "locationQuality"    = v.q::text::"LocationQuality",
        "locationResolvedAt" = now()
      FROM (VALUES ${values}) AS v(id, prov, reg, city, q)
      WHERE p.id = v.id AND p."locationQuality" NOT IN ('MANUAL', 'CROWD')`;
    done += chunk.length;
    process.stdout.write(`\rwritten ${done.toLocaleString()}/${changed.length.toLocaleString()}`);
  }
  // The area report cards count projects by these columns; without this they wait for the next import.
  if (changed.length) {
    const areas = await computeAreaStats(prisma);
    await writeAreaStats(prisma, areas);
    console.log(`\nArea totals rewritten: ${areas.length.toLocaleString()} rows (pages update within 6 h, or POST /api/revalidate).`);
  }
  console.log(`\nDone in ${((Date.now() - t0) / 1000).toFixed(0)}s.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
