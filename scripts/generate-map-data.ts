/**
 * Builds the map's pin files straight from the database, using each project's
 * saved location (src/lib/location):
 *
 *   public/geo/points.bin.gz – the pins of projects with an exact pin, in the compact
 *                             binary form of src/app/[lang]/map/lib/points-bin.ts, gzipped
 *                             (GPS, GPS_NEAR or MANUAL). Region and province are
 *                             the saved ones, so the map, search and stats agree.
 *                             Metadata carries per-province totals that include
 *                             approximate projects, for the "no exact pin" line.
 *   public/geo/overview.json – the clusters for zoom 0-8, drawn before the map's
 *                             worker has loaded points.bin (same cluster ids).
 *   public/geo/names/N.json – project names in slices of 2,000, same order as
 *                             points.bin (sorted by place, see lib/map-shards).
 *                             The map loads a slice only when it shows its pins.
 *
 * Read-only on the database. Usage: npm run generate:map
 */
import { PrismaClient, type LocationQuality } from '@prisma/client';
import { EXACT_PIN_QUALITIES } from '../src/lib/location/display';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { NAME_SHARD, orderSpatially, writeNameShards } from './lib/map-shards';
import { buildOverview, createClusterIndex, decodePoints } from '../src/app/[lang]/map/lib/cluster-index';
import { decodePointsBin, encodePointsBin } from '../src/app/[lang]/map/lib/points-bin';
import type { PointsFile } from '../src/app/[lang]/map/lib/map-types';

const prisma = new PrismaClient();
const GEO_DIR = path.join(process.cwd(), 'public', 'geo');
const EXACT: LocationQuality[] = [...EXACT_PIN_QUALITIES];
const BATCH = 20000;
const STATUS_LABELS = ['Completed', 'Ongoing', 'Not Yet Started', 'Suspended', 'Other'];

/** Collapse the messy DPWH category labels into a few plain groups. */
function cleanCategory(raw: string | null): string {
  const c = (raw ?? '').toLowerCase();
  if (c.startsWith('road')) return 'Roads';
  if (c.startsWith('bridge')) return 'Bridges';
  if (c.startsWith('flood') || c.startsWith('rain') || c.startsWith('septage') || c.startsWith('dam')) return 'Flood control';
  if (c.startsWith('building') || c.startsWith('hospital')) return 'Buildings';
  if (c.startsWith('water')) return 'Water';
  return 'Other';
}

/** Drops the long DPWH program prefixes so the pin name says what is being built. */
function cleanProjectTitle(raw: string): string {
  if (!raw) return 'DPWH Infrastructure Project';
  let s = raw.trim();
  s = s.replace(/^(?:LOCAL|BASIC)\s+INFRASTRUCTURE\s+PROGRAM\s*(?:\([^)]+\))?\s*[:-]?\s*(?:BUILDINGS?\s+AND\s+OTHER\s+STRUCTURES\s*[:-]?\s*)?(?:MULTI[- ]?PURPOSE[/\w\s]*\s*[:-]?\s*)?/i, '');
  s = s.replace(/^(?:LOCAL|BASIC)\s+INFRASTRUCTURE\s+PROGRAM\s*(?:\([^)]+\))?\s*[:-]?\s*/i, '');
  s = s.replace(/^ORGANIZATIONAL\s+OUTCOME\s+\d+\s*[:-]\s*/i, '');
  s = s.replace(/^(?:ASSET\s+PRESERVATION|NETWORK\s+DEVELOPMENT|FLOOD\s+MANAGEMENT|CONVERGENCE\s+AND\s+SPECIAL\s+SUPPORT)\s*(?:PROGRAM|OF\s+NATIONAL\s+ROADS)?\s*[:-]\s*/i, '');
  s = s.replace(/^[-\s:]+/, '').trim().replace(/\s+/g, ' ');
  if (s.length < 5) s = raw.trim();
  return s.substring(0, 85).replace(/[\x00-\x1F\x7F]/g, ' ').trim();
}

function statusIndex(status: string | null): number {
  const i = STATUS_LABELS.indexOf(status ?? '');
  return i === -1 ? 4 : i;
}

const round5 = (n: number) => Math.round(n * 1e5) / 1e5;

async function main() {
  // ── Areas, as saved in the database ──────────────────────────────────────
  const regionRows = await prisma.region.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } });
  const provinceRows = await prisma.province.findMany({
    select: { id: true, name: true, regionId: true },
    orderBy: [{ regionId: 'asc' }, { name: 'asc' }],
  });
  const regionIndex = new Map(regionRows.map((r, i) => [r.id, i]));
  const provinceIndex = new Map(provinceRows.map((p, i) => [p.id, i]));

  // ── Per-province totals, pinned or not ───────────────────────────────────
  const totals = await prisma.$queryRaw<Array<{ provinceId: string; count: bigint; flagged: bigint; budget: number | null }>>`
    SELECT "resolvedProvinceId" AS "provinceId",
           COUNT(*) AS count,
           COUNT(*) FILTER (WHERE "flagOverpaid" OR "flagStalled" OR "flagNeverStarted" OR "flagOverdue") AS flagged,
           SUM("budgetPHP")::float8 AS budget
    FROM "Project"
    WHERE "resolvedProvinceId" IS NOT NULL AND "missingSince" IS NULL
    GROUP BY "resolvedProvinceId"`;
  const provinceTotals = provinceRows.map(() => ({ count: 0, flagged: 0, budgetK: 0 }));
  for (const t of totals) {
    const i = provinceIndex.get(t.provinceId);
    if (i === undefined) continue;
    provinceTotals[i] = { count: Number(t.count), flagged: Number(t.flagged), budgetK: Math.round((t.budget ?? 0) / 1000) };
  }
  // Projects DPWH no longer lists keep their pages but leave the map and its totals.
  const allProjects = await prisma.project.count({ where: { missingSince: null } });

  // ── Exact pins ───────────────────────────────────────────────────────────
  const cats: string[] = [];
  const catIndex = new Map<string, number>();
  const cols = { i: [] as string[], x: [] as number[], y: [] as number[], b: [] as number[], g: [] as number[], s: [] as number[], r: [] as number[], v: [] as number[], f: [] as number[], c: [] as number[] };
  const names: string[] = [];

  let cursor: string | undefined;
  for (;;) {
    const rows = await prisma.project.findMany({
      take: BATCH,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      orderBy: { id: 'asc' },
      where: { locationQuality: { in: EXACT }, missingSince: null },
      select: {
        id: true,
        name: true,
        gpsLat: true,
        gpsLng: true,
        budgetPHP: true,
        progress: true,
        status: true,
        category: true,
        resolvedProvinceId: true,
        resolvedRegionId: true,
        flagOverpaid: true,
        flagStalled: true,
        flagNeverStarted: true,
        flagOverdue: true,
        flagPaymentPending: true,
      },
    });
    if (!rows.length) break;

    for (const p of rows) {
      const cat = cleanCategory(p.category);
      if (!catIndex.has(cat)) {
        catIndex.set(cat, cats.length);
        cats.push(cat);
      }
      // Bitmask read by the cluster worker: 1 overpaid, 2 stalled, 4 never started, 8 overdue, 16 payment pending
      let flags = 0;
      if (p.flagOverpaid) flags |= 1;
      if (p.flagStalled) flags |= 2;
      if (p.flagNeverStarted) flags |= 4;
      if (p.flagOverdue) flags |= 8;
      if (p.flagPaymentPending) flags |= 16;

      cols.i.push(p.id);
      cols.x.push(round5(p.gpsLng));
      cols.y.push(round5(p.gpsLat));
      cols.b.push(Math.round((p.budgetPHP || 0) / 1000));
      cols.g.push(Math.round((p.progress || 0) * 10) / 10);
      cols.s.push(statusIndex(p.status));
      cols.r.push(p.resolvedRegionId ? regionIndex.get(p.resolvedRegionId) ?? -1 : -1);
      cols.v.push(p.resolvedProvinceId ? provinceIndex.get(p.resolvedProvinceId) ?? -1 : -1);
      cols.f.push(flags);
      cols.c.push(catIndex.get(cat) as number);
      names.push(cleanProjectTitle(p.name));
    }
    cursor = rows[rows.length - 1].id;
    console.log(`  ${cols.i.length.toLocaleString()} pins…`);
  }

  // Nearby pins next to each other, so one screen of pins needs one or two name slices.
  const ordered = orderSpatially(cols, names);

  const points = {
    version: 2,
    generatedAt: new Date().toISOString(),
    count: cols.i.length,
    budgetUnit: 1000,
    unpinned: allProjects - cols.i.length,
    metadata: {
      regions: regionRows.map((r) => r.name),
      provinces: provinceRows.map((p) => p.name),
      provinceToRegion: provinceRows.map((p) => regionIndex.get(p.regionId) ?? -1),
      statusLabels: STATUS_LABELS,
      provinceTotals,
    },
    cats,
    nameShard: NAME_SHARD,
    ...ordered.cols,
  };

  const pointsBin = encodePointsBin(points as unknown as PointsFile);
  // mtime 0 keeps the file identical when the pins are (no needless git changes).
  const pointsGz = zlib.gzipSync(pointsBin, { level: 9 });
  pointsGz.fill(0, 4, 8);
  fs.writeFileSync(path.join(GEO_DIR, 'points.bin.gz'), pointsGz);
  for (const old of ['points.json', 'points.bin']) fs.rmSync(path.join(GEO_DIR, old), { force: true }); // older formats

  // The zoomed-out clusters, built exactly as the worker builds them from points.bin.
  const overviewIndex = createClusterIndex();
  overviewIndex.load(decodePoints(decodePointsBin(pointsBin)).features);
  const overviewJson = JSON.stringify(buildOverview(overviewIndex, points.count, cats, points.generatedAt));
  fs.writeFileSync(path.join(GEO_DIR, 'overview.json'), overviewJson);
  const namesJson = JSON.stringify(ordered.names);
  const shards = writeNameShards(GEO_DIR, ordered.names);

  const mb = (n: number) => (n / 1e6).toFixed(2);
  const gz = (s: string | Uint8Array) => zlib.gzipSync(s).length;
  const noArea = cols.v.filter((v) => v === -1).length;
  console.log(`points.bin:  ${points.count.toLocaleString()} pins, ${mb(pointsBin.length)} MB (${mb(pointsGz.length)} MB as points.bin.gz)`);
  console.log(`overview:    ${mb(overviewJson.length)} MB (${(gz(overviewJson) / 1024).toFixed(0)} KB gzipped)`);
  console.log(`names:       ${mb(namesJson.length)} MB in ${shards} slices (${mb(gz(namesJson))} MB gzipped in total)`);
  console.log(`left off (no exact pin): ${points.unpinned.toLocaleString()} of ${allProjects.toLocaleString()}`);
  console.log(`pins without a province: ${noArea}`);
  console.log(`categories: ${cats.join(', ')}`);
}

main()
  .catch((err) => {
    console.error('Map data generation failed:', err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
