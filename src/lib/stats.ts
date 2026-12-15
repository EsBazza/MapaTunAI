/**
 * National and per-region totals for the landing page. Reads the totals each
 * import precomputes (AreaStats); until the first sync has run, counts
 * from the projects instead. Cached until the sync calls /api/revalidate.
 */
import { unstable_cache } from 'next/cache';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export const STATS_TAG = 'stats';

export interface RegionStats {
  name: string;
  totalProjects: number;
  flaggedProjects: number;
  totalBudget: number;
  anomalyDensity: number;
}

/** Live totals for one province (the 3D map lays these over its saved shapes). */
export interface ProvinceStats {
  name: string;
  projects: number;
  flagged: number;
  budgetPHP: number;
}

export interface NationalStats {
  regions: RegionStats[];
  provinces: ProvinceStats[];
  /** Projects we could not place in any region. */
  unknownLocation: { totalProjects: number; totalBudget: number };
  totalContracts: number;
  totalBudget: number;
  totalFlagged: number;
  /** When DPWH's data was last imported. */
  lastSync: string | null;
}

function region(name: string, totalProjects: number, flaggedProjects: number, totalBudget: number): RegionStats {
  return { name, totalProjects, flaggedProjects, totalBudget, anomalyDensity: totalProjects > 0 ? flaggedProjects / totalProjects : 0 };
}

function finish(
  regions: RegionStats[],
  provinces: ProvinceStats[],
  country: { projects: number; budget: number; flagged: number },
  lastSync: Date | null,
): NationalStats {
  regions.sort((a, b) => b.anomalyDensity - a.anomalyDensity);
  const placed = regions.reduce((s, r) => ({ projects: s.projects + r.totalProjects, budget: s.budget + r.totalBudget }), { projects: 0, budget: 0 });
  return {
    regions,
    provinces,
    unknownLocation: { totalProjects: country.projects - placed.projects, totalBudget: country.budget - placed.budget },
    totalContracts: country.projects,
    totalBudget: country.budget,
    totalFlagged: country.flagged,
    lastSync: lastSync?.toISOString() ?? null,
  };
}

async function fromAreaStats(): Promise<NationalStats | null> {
  const [rows, lastRun] = await Promise.all([
    prisma.areaStats.findMany({
      where: { level: { in: ['COUNTRY', 'REGION', 'PROVINCE'] } },
      select: { level: true, name: true, projects: true, flagged: true, budgetPHP: true },
    }),
    prisma.syncRun.findFirst({ where: { status: 'SUCCEEDED' }, orderBy: { finishedAt: 'desc' }, select: { finishedAt: true } }),
  ]);
  const country = rows.find((r) => r.level === 'COUNTRY');
  if (!country) return null;
  return finish(
    rows.filter((r) => r.level === 'REGION').map((r) => region(r.name, r.projects, r.flagged, r.budgetPHP)),
    rows.filter((r) => r.level === 'PROVINCE').map((r) => ({ name: r.name, projects: r.projects, flagged: r.flagged, budgetPHP: r.budgetPHP })),
    { projects: country.projects, budget: country.budgetPHP, flagged: country.flagged },
    lastRun?.finishedAt ?? null,
  );
}

/** Before the first sync: the same totals, counted from the projects. */
async function fromProjects(): Promise<NationalStats> {
  const flagged = Prisma.sql`("flagStalled" OR "flagNeverStarted" OR "flagOverdue" OR "flagOverpaid")`;
  const [rows, provinces, country, last] = await Promise.all([
    prisma.$queryRaw<Array<{ name: string; projects: number; budget: number; flagged: number }>>`
      SELECT r.name, COUNT(p.id)::int AS projects, COALESCE(SUM(p."budgetPHP"), 0)::float AS budget,
             COUNT(p.id) FILTER (WHERE ${flagged})::int AS flagged
      FROM "Region" r LEFT JOIN "Project" p ON p."resolvedRegionId" = r.id
      GROUP BY r.id, r.name`,
    prisma.$queryRaw<ProvinceStats[]>`
      SELECT pr.name, COUNT(p.id)::int AS projects, COUNT(p.id) FILTER (WHERE ${flagged})::int AS flagged,
             COALESCE(SUM(p."budgetPHP"), 0)::float AS "budgetPHP"
      FROM "Province" pr JOIN "Project" p ON p."resolvedProvinceId" = pr.id AND p."missingSince" IS NULL
      GROUP BY pr.id, pr.name`,
    prisma.$queryRaw<Array<{ projects: number; budget: number; flagged: number }>>`
      SELECT COUNT(*)::int AS projects, COALESCE(SUM("budgetPHP"), 0)::float AS budget,
             COUNT(*) FILTER (WHERE ${flagged})::int AS flagged
      FROM "Project"`,
    prisma.project.findFirst({ orderBy: { updatedAt: 'desc' }, select: { updatedAt: true } }),
  ]);
  return finish(
    rows.map((r) => region(r.name, r.projects, r.flagged, r.budget)),
    provinces,
    country[0] ?? { projects: 0, budget: 0, flagged: 0 },
    last?.updatedAt ?? null,
  );
}

async function loadNationalStats(): Promise<NationalStats> {
  try {
    const stats = await fromAreaStats();
    if (stats) return stats;
  } catch (err) {
    // The pipeline tables may not exist yet on this database.
    console.warn('AreaStats unavailable, counting projects instead:', err instanceof Error ? err.message : err);
  }
  return fromProjects();
}

// v2: adds provinces. A new key, so an older cached copy without them is never served.
export const getNationalStats = unstable_cache(loadNationalStats, ['national-stats-v2'], {
  tags: [STATS_TAG],
  // A safety net if a sync's revalidate call never arrives.
  revalidate: 6 * 60 * 60,
});
