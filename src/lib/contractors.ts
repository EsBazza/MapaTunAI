/**
 * Contractor companies, read from ContractorEntity and ProjectContractor (built
 * by each import from the projects' contractor field: src/lib/ingest/contractor-entities.ts).
 * The list, the contractor page and every count on it come from these two
 * tables, so they always agree.
 */
import { cache } from 'react';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { EXACT_PIN_IN } from '@/lib/location/sql';
import { biddingSignals, parseBidders, type BiddingSignals } from '@/lib/procurement-flags';

/** ContractorEntity ids: "pcab-17267", or a cuid for the few companies with no licence number. */
export const CONTRACTOR_ID = /^[A-Za-z0-9_-]{1,64}$/;

export type ContractorRisk = 'clean' | 'cancelled';

export const RISK_WHERE: Record<ContractorRisk, Prisma.ContractorEntityWhereInput> = {
  clean: { terminatedCount: 0 },
  cancelled: { terminatedCount: { gt: 0 } },
};

export const SORT_FIELDS = ['totalValuePHP', 'totalContracts', 'avgProgress', 'terminatedCount', 'neverStartedCount', 'name'] as const;
export type ContractorSort = (typeof SORT_FIELDS)[number];

export const CONTRACTOR_SELECT = {
  id: true,
  name: true,
  pcabId: true,
  revoked: true,
  aliases: true,
  totalContracts: true,
  totalValuePHP: true,
  avgProgress: true,
  terminatedCount: true,
  neverStartedCount: true,
  jointCount: true,
} satisfies Prisma.ContractorEntitySelect;

export type ContractorSummary = Prisma.ContractorEntityGetPayload<{ select: typeof CONTRACTOR_SELECT }>;

/**
 * Companies whose name or a former name contains `q`, or whose PCAB licence is
 * `q`. 6,800 rows: a plain scan is a few milliseconds.
 */
export async function searchContractorIds(q: string): Promise<string[]> {
  const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const licence = /^\d{3,6}$/.test(q.trim()) ? q.trim() : null;
  const rows = await prisma.$queryRaw<Array<{ id: string }>>`
    SELECT id FROM "ContractorEntity"
    WHERE name ILIKE ${like}
       OR array_to_string(aliases, ' | ') ILIKE ${like}
       ${licence ? Prisma.sql`OR "pcabId" = ${licence}` : Prisma.empty}`;
  return rows.map((r) => r.id);
}

export interface ContractorDetail extends ContractorSummary {
  byStatus: Array<{ status: string; projects: number }>;
  byYear: Array<{ year: string; projects: number; budgetPHP: number }>;
  provinces: Array<{ name: string; projects: number }>;
  partners: Array<{ id: string; name: string; revoked: boolean; shared: number }>;
  /** Up to 150 distinct spots (rounded to ~1 km) of projects with an exact pin. */
  pins: Array<[number, number]>;
  pinned: number;
  bidding: BiddingSignals;
  /** Projects of any contractor with a bidder list: how much of the record the signals can see. */
  biddingCoverage: number;
}

const EXACT = Prisma.sql`p."locationQuality" ${EXACT_PIN_IN}`;

export const loadContractor = cache(async (id: string): Promise<ContractorDetail | null> => {
  if (!CONTRACTOR_ID.test(id)) return null;
  const entity = await prisma.contractorEntity.findUnique({ where: { id }, select: CONTRACTOR_SELECT });
  if (!entity) return null;

  const [byStatus, byYear, provinces, partners, pins, pinned, bids, biddingCoverage] = await Promise.all([
    prisma.$queryRaw<Array<{ status: string; projects: number }>>`
      SELECT p.status, count(*)::int AS projects
      FROM "ProjectContractor" pc JOIN "Project" p ON p.id = pc."projectId"
      WHERE pc."contractorId" = ${id}
      GROUP BY 1 ORDER BY 2 DESC`,
    prisma.$queryRaw<Array<{ year: string; projects: number; budgetPHP: number }>>`
      SELECT p."infraYear" AS year, count(*)::int AS projects, sum(p."budgetPHP")::float8 AS "budgetPHP"
      FROM "ProjectContractor" pc JOIN "Project" p ON p.id = pc."projectId"
      WHERE pc."contractorId" = ${id} AND p."infraYear" ~ '^[0-9]{4}$'
      GROUP BY 1 ORDER BY 1`,
    prisma.$queryRaw<Array<{ name: string; projects: number }>>`
      SELECT pr.name, count(*)::int AS projects
      FROM "ProjectContractor" pc
      JOIN "Project" p ON p.id = pc."projectId"
      JOIN "Province" pr ON pr.id = p."resolvedProvinceId"
      WHERE pc."contractorId" = ${id}
      GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 6`,
    prisma.$queryRaw<Array<{ id: string; name: string; revoked: boolean; shared: number }>>`
      SELECT e.id, e.name, e.revoked, count(*)::int AS shared
      FROM "ProjectContractor" mine
      JOIN "ProjectContractor" other ON other."projectId" = mine."projectId" AND other."contractorId" <> mine."contractorId"
      JOIN "ContractorEntity" e ON e.id = other."contractorId"
      WHERE mine."contractorId" = ${id}
      GROUP BY 1, 2, 3 ORDER BY 4 DESC, 2 LIMIT 8`,
    prisma.$queryRaw<Array<{ lng: number; lat: number }>>`
      SELECT round(p."gpsLng"::numeric, 2)::float8 AS lng, round(p."gpsLat"::numeric, 2)::float8 AS lat
      FROM "ProjectContractor" pc JOIN "Project" p ON p.id = pc."projectId"
      WHERE pc."contractorId" = ${id} AND ${EXACT} AND p."gpsLat" IS NOT NULL AND p."gpsLng" IS NOT NULL
      GROUP BY 1, 2 ORDER BY count(*) DESC LIMIT 150`,
    prisma.$queryRaw<Array<{ n: number }>>`
      SELECT count(*)::int AS n
      FROM "ProjectContractor" pc JOIN "Project" p ON p.id = pc."projectId"
      WHERE pc."contractorId" = ${id} AND ${EXACT}`,
    prisma.$queryRaw<Array<{ projectId: string; biddersJson: string }>>`
      SELECT d."projectId", d."biddersJson"
      FROM "ProjectContractor" pc JOIN "ContractDocument" d ON d."projectId" = pc."projectId"
      WHERE pc."contractorId" = ${id} AND d."biddersJson" IS NOT NULL`,
    prisma.contractDocument.count({ where: { biddersJson: { not: null } } }),
  ]);

  const records = bids.flatMap((r) => {
    const bidders = parseBidders(r.biddersJson);
    return bidders ? [{ projectId: r.projectId, bidders }] : [];
  });

  return {
    ...entity,
    byStatus,
    byYear,
    provinces,
    partners,
    pins: pins.map((p) => [p.lng, p.lat]),
    pinned: pinned[0]?.n ?? 0,
    bidding: biddingSignals(records),
    biddingCoverage,
  };
});
