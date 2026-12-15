/**
 * Precomputes totals for the country, each region, province and city into
 * AreaStats, so pages read one row instead of counting 270k projects.
 * Areas come from the saved location (resolved*), the same one every page uses.
 */
import fs from 'fs';
import path from 'path';
import { Prisma, type AreaLevel, type PrismaClient } from '@prisma/client';
import { psgc10 } from '@/lib/location/names';
import { EXACT_PIN_IN } from '@/lib/location/sql';

/** Warning signs that count as "flagged" (payment pending does not; see anomaly-flags.ts). */
const FLAGGED = Prisma.sql`("flagOverpaid" OR "flagStalled" OR "flagNeverStarted" OR "flagOverdue")`;
const EXACT = Prisma.sql`"locationQuality" ${EXACT_PIN_IN}`;

export interface AreaRow {
  level: AreaLevel;
  areaId: string;
  name: string;
  parentId: string | null;
  projects: number;
  budgetPHP: number;
  flagged: number;
  neverStarted: number;
  terminated: number;
  completed: number;
  ongoing: number;
  exactPins: number;
  byYear: Record<string, { projects: number; budgetPHP: number }>;
}

interface Totals {
  area: string | null;
  parent: string | null;
  year: string | null;
  projects: bigint;
  budget: number | null;
  flagged: bigint;
  never_started: bigint;
  terminated: bigint;
  completed: bigint;
  ongoing: bigint;
  exact: bigint;
}

/** City names by 10-digit PSGC, from the polygons the resolver uses. */
function cityNames(): Map<string, string> {
  const file = path.join(process.cwd(), 'public/geo/municities.json');
  const { features } = JSON.parse(fs.readFileSync(file, 'utf8')) as {
    features: Array<{ properties: { adm3_psgc?: number | string; name?: string; adm3_en?: string } }>;
  };
  return new Map(features.map((f) => [psgc10(f.properties.adm3_psgc), f.properties.name || f.properties.adm3_en || '']));
}

async function totalsBy(db: PrismaClient, area: Prisma.Sql, parent: Prisma.Sql): Promise<Totals[]> {
  return db.$queryRaw<Totals[]>`
    SELECT ${area} AS area, ${parent} AS parent, "infraYear" AS year,
           COUNT(*) AS projects,
           SUM("budgetPHP") AS budget,
           COUNT(*) FILTER (WHERE ${FLAGGED}) AS flagged,
           COUNT(*) FILTER (WHERE "flagNeverStarted") AS never_started,
           COUNT(*) FILTER (WHERE status = 'Terminated') AS terminated,
           COUNT(*) FILTER (WHERE status = 'Completed') AS completed,
           COUNT(*) FILTER (WHERE status = 'On-Going') AS ongoing,
           COUNT(*) FILTER (WHERE ${EXACT}) AS exact
    FROM "Project"
    WHERE ${area} IS NOT NULL AND "missingSince" IS NULL
    GROUP BY 1, 2, 3`;
}

/** Folds per-year rows into one row per area. Cities split across provinces keep the larger one as parent. */
export function foldTotals(level: AreaLevel, rows: Totals[], nameOf: (id: string) => string | undefined): AreaRow[] {
  const byArea = new Map<string, AreaRow & { parentVotes: Map<string | null, number> }>();
  for (const r of rows) {
    if (!r.area) continue;
    let a = byArea.get(r.area);
    if (!a) {
      a = {
        level, areaId: r.area, name: nameOf(r.area) ?? r.area, parentId: null,
        projects: 0, budgetPHP: 0, flagged: 0, neverStarted: 0, terminated: 0, completed: 0, ongoing: 0, exactPins: 0,
        byYear: {}, parentVotes: new Map(),
      };
      byArea.set(r.area, a);
    }
    const n = Number(r.projects);
    a.projects += n;
    a.budgetPHP += r.budget ?? 0;
    a.flagged += Number(r.flagged);
    a.neverStarted += Number(r.never_started);
    a.terminated += Number(r.terminated);
    a.completed += Number(r.completed);
    a.ongoing += Number(r.ongoing);
    a.exactPins += Number(r.exact);
    a.parentVotes.set(r.parent, (a.parentVotes.get(r.parent) ?? 0) + n);
    const y = r.year ?? 'unknown';
    const year = (a.byYear[y] ??= { projects: 0, budgetPHP: 0 });
    year.projects += n;
    year.budgetPHP += r.budget ?? 0;
  }
  return [...byArea.values()].map(({ parentVotes, ...a }) => {
    let parent: string | null = null;
    let best = -1;
    for (const [p, n] of parentVotes) if (n > best) [parent, best] = [p, n];
    return { ...a, parentId: parent };
  });
}

export async function computeAreaStats(db: PrismaClient): Promise<AreaRow[]> {
  const [regions, provinces] = await Promise.all([
    db.region.findMany({ select: { id: true, name: true } }),
    db.province.findMany({ select: { id: true, name: true } }),
  ]);
  const regionName = new Map(regions.map((r) => [r.id, r.name]));
  const provinceName = new Map(provinces.map((p) => [p.id, p.name]));
  const cities = cityNames();

  const [country, byRegion, byProvince, byCity] = await Promise.all([
    totalsBy(db, Prisma.sql`'PH'`, Prisma.sql`NULL::text`),
    totalsBy(db, Prisma.sql`"resolvedRegionId"`, Prisma.sql`NULL::text`),
    totalsBy(db, Prisma.sql`"resolvedProvinceId"`, Prisma.sql`"resolvedRegionId"`),
    totalsBy(db, Prisma.sql`"resolvedCityPsgc"`, Prisma.sql`"resolvedProvinceId"`),
  ]);
  return [
    ...foldTotals('COUNTRY', country, () => 'Philippines'),
    ...foldTotals('REGION', byRegion, (id) => regionName.get(id)),
    ...foldTotals('PROVINCE', byProvince, (id) => provinceName.get(id)),
    ...foldTotals('CITY', byCity, (id) => cities.get(id)),
  ];
}

/** Replaces every AreaStats row in one transaction, so readers never see a half-written table. */
export async function writeAreaStats(db: PrismaClient, rows: AreaRow[]): Promise<void> {
  await db.$transaction(
    async (tx) => {
      await tx.areaStats.deleteMany({});
      for (let i = 0; i < rows.length; i += 1000) {
        await tx.areaStats.createMany({ data: rows.slice(i, i + 1000) });
      }
    },
    { timeout: 60_000 },
  );
}
