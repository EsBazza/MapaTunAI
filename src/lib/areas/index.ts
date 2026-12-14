/**
 * Area report cards: every region, province and city or town with its totals,
 * read from AreaStats (written by each import), plus the few live queries a
 * card needs (its flagged projects and top contractors).
 *
 * Counting rules match AreaStats and the rest of the site: a project belongs to
 * the saved (resolved) location, projects DPWH no longer lists are left out,
 * and a project is in a city or town only when it has an exact pin.
 */
import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { STATS_TAG } from '@/lib/stats';
import { regionSlug, slugify } from './slug';
import { byProjects, resolveArea, type AreaLevel, type AreaNode, type AreaTree } from './resolve';

export * from './resolve';

async function loadTree(): Promise<AreaTree> {
  const [regions, provinces, stats] = await Promise.all([
    prisma.region.findMany({ select: { id: true, name: true } }),
    prisma.province.findMany({ select: { id: true, name: true, regionId: true } }),
    prisma.areaStats.findMany({
      select: { level: true, areaId: true, name: true, parentId: true, projects: true, flagged: true, budgetPHP: true },
    }),
  ]);
  const totals = new Map(stats.map((s) => [`${s.level}:${s.areaId}`, s]));
  const node = (level: AreaLevel, id: string, name: string, slug: string, parentId: string | null): AreaNode => {
    const s = totals.get(`${level}:${id}`);
    return { level, id, name, slug, parentId, projects: s?.projects ?? 0, flagged: s?.flagged ?? 0, budgetPHP: s?.budgetPHP ?? 0 };
  };
  const country = totals.get('COUNTRY:PH');
  return {
    country: country ? { projects: country.projects, flagged: country.flagged, budgetPHP: country.budgetPHP } : null,
    regions: regions.map((r) => node('REGION', r.id, r.name, regionSlug(r.name), null)).sort(byProjects),
    provinces: provinces.map((p) => node('PROVINCE', p.id, p.name, slugify(p.name), p.regionId)).sort(byProjects),
    cities: stats
      .filter((s) => s.level === 'CITY')
      .map((s) => node('CITY', s.areaId, s.name, slugify(s.name), s.parentId))
      .sort(byProjects),
  };
}

/** Names and totals of every area; refreshed when an import revalidates the stats tag. */
export const getAreaTree = unstable_cache(loadTree, ['area-tree-v1'], {
  tags: [STATS_TAG],
  revalidate: 6 * 60 * 60,
});

// --- One area's card --------------------------------------------------------

export interface FlaggedProject {
  id: string;
  name: string;
  status: string;
  budgetPHP: number | null;
  progress: number | null;
  infraYear: string | null;
  flagOverpaid: boolean;
  flagStalled: boolean;
  flagNeverStarted: boolean;
  flagOverdue: boolean;
}

export interface AreaContractor {
  id: string;
  name: string;
  revoked: boolean;
  projects: number;
  budgetPHP: number;
  cancelled: number;
}

export interface AreaDetail {
  projects: number;
  budgetPHP: number;
  flagged: number;
  neverStarted: number;
  terminated: number;
  completed: number;
  ongoing: number;
  exactPins: number;
  byYear: Array<{ year: string; projects: number; budgetPHP: number }>;
  flaggedProjects: FlaggedProject[];
  contractors: AreaContractor[];
}

/** Warning signs that count as "flagged": the same rule as AreaStats (src/lib/ingest/area-stats.ts). */
const FLAGGED = Prisma.sql`(p."flagOverpaid" OR p."flagStalled" OR p."flagNeverStarted" OR p."flagOverdue")`;
const FLAG_COUNT = Prisma.sql`(p."flagOverpaid"::int + p."flagStalled"::int + p."flagNeverStarted"::int + p."flagOverdue"::int)`;

function inArea(node: AreaNode): Prisma.Sql {
  const column =
    node.level === 'REGION'
      ? Prisma.sql`p."resolvedRegionId"`
      : node.level === 'PROVINCE'
        ? Prisma.sql`p."resolvedProvinceId"`
        : Prisma.sql`p."resolvedCityPsgc"`;
  return Prisma.sql`${column} = ${node.id} AND p."missingSince" IS NULL`;
}

function years(json: Prisma.JsonValue): AreaDetail['byYear'] {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return [];
  return Object.entries(json as Record<string, { projects?: number; budgetPHP?: number }>)
    .filter(([year]) => /^\d{4}$/.test(year))
    .map(([year, v]) => ({ year, projects: v.projects ?? 0, budgetPHP: v.budgetPHP ?? 0 }))
    .sort((a, b) => a.year.localeCompare(b.year));
}

async function queryAreaDetail(level: AreaLevel, id: string): Promise<AreaDetail> {
  const node = { level, id } as AreaNode;
  const [stats, flaggedProjects, contractors] = await Promise.all([
    prisma.areaStats.findUnique({ where: { level_areaId: { level, areaId: id } } }),
    prisma.$queryRaw<FlaggedProject[]>`
      SELECT p.id, p.name, p.status, p."budgetPHP", p.progress, p."infraYear",
             p."flagOverpaid", p."flagStalled", p."flagNeverStarted", p."flagOverdue"
      FROM "Project" p
      WHERE ${inArea(node)} AND ${FLAGGED}
      ORDER BY ${FLAG_COUNT} DESC, p."budgetPHP" DESC NULLS LAST, p.id
      LIMIT 10`,
    prisma.$queryRaw<AreaContractor[]>`
      SELECT ce.id, ce.name, ce.revoked, count(*)::int AS projects,
             coalesce(sum(p."budgetPHP"), 0)::float8 AS "budgetPHP",
             count(*) FILTER (WHERE p.status = 'Terminated')::int AS cancelled
      FROM "Project" p
      JOIN "ProjectContractor" pc ON pc."projectId" = p.id
      JOIN "ContractorEntity" ce ON ce.id = pc."contractorId"
      WHERE ${inArea(node)}
      GROUP BY ce.id, ce.name, ce.revoked
      ORDER BY 5 DESC, 4 DESC, ce.id
      LIMIT 8`,
  ]);
  return {
    projects: stats?.projects ?? 0,
    budgetPHP: stats?.budgetPHP ?? 0,
    flagged: stats?.flagged ?? 0,
    neverStarted: stats?.neverStarted ?? 0,
    terminated: stats?.terminated ?? 0,
    completed: stats?.completed ?? 0,
    ongoing: stats?.ongoing ?? 0,
    exactPins: stats?.exactPins ?? 0,
    byYear: years(stats?.byYear ?? null),
    flaggedProjects,
    contractors,
  };
}

const cachedAreaDetail = unstable_cache(queryAreaDetail, ['area-detail-v1'], {
  tags: [STATS_TAG],
  revalidate: 6 * 60 * 60,
});

/** The card's figures: cached until the next import, and shared by the page, metadata and share image. */
export const loadAreaDetail = cache((level: AreaLevel, id: string) => cachedAreaDetail(level, id));

/** Resolves the URL segments to an area, or null. Shared by each level's page, metadata and image. */
export const findArea = cache(async (...segments: string[]) => {
  const tree = await getAreaTree();
  const found = resolveArea(tree, segments);
  return found ? { ...found, tree } : null;
});
