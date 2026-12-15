/**
 * What the /data page reports: recent imports and what DPWH's public data
 * leaves out. Cached with the national totals; the sync refreshes both.
 */
import { unstable_cache } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { EXACT_PIN_IN } from '@/lib/location/sql';
import { STATS_TAG } from '@/lib/stats';

export interface ImportRun {
  startedAt: string;
  finishedAt: string | null;
  status: 'RUNNING' | 'SUCCEEDED' | 'FAILED';
  baseline: boolean;
  sourceTotal: number | null;
  inserted: number;
  changed: number;
  missing: number;
}

export interface DataCoverage {
  projects: number;
  withPayment: number;
  ongoing: number;
  ongoingWithTargetDate: number;
  exactPins: number;
  withBidders: number;
}

export interface DataStatus {
  runs: ImportRun[];
  coverage: DataCoverage;
}

async function recentRuns(): Promise<ImportRun[]> {
  try {
    const runs = await prisma.syncRun.findMany({
      orderBy: { startedAt: 'desc' },
      take: 10,
      select: { startedAt: true, finishedAt: true, status: true, baseline: true, sourceTotal: true, inserted: true, changed: true, missing: true },
    });
    return runs.map((r) => ({ ...r, startedAt: r.startedAt.toISOString(), finishedAt: r.finishedAt?.toISOString() ?? null }));
  } catch {
    // The pipeline tables may not exist yet on this database.
    return [];
  }
}

async function coverage(): Promise<DataCoverage> {
  const [[row], withBidders] = await Promise.all([
    prisma.$queryRaw<Array<Omit<DataCoverage, 'withBidders'>>>`
      SELECT COUNT(*)::int AS "projects",
             COUNT(*) FILTER (WHERE "amountPaid" > 0)::int AS "withPayment",
             COUNT(*) FILTER (WHERE status = 'On-Going')::int AS "ongoing",
             COUNT(*) FILTER (WHERE status = 'On-Going' AND "completionDate" IS NOT NULL)::int AS "ongoingWithTargetDate",
             COUNT(*) FILTER (WHERE "locationQuality" ${EXACT_PIN_IN})::int AS "exactPins"
      FROM "Project"
      WHERE "missingSince" IS NULL`,
    prisma.contractDocument.count({ where: { biddersJson: { not: null } } }),
  ]);
  return { ...row, withBidders };
}

export const getDataStatus = unstable_cache(
  async (): Promise<DataStatus> => {
    const [runs, cov] = await Promise.all([recentRuns(), coverage()]);
    return { runs, coverage: cov };
  },
  ['data-status-v1'],
  { tags: [STATS_TAG], revalidate: 6 * 60 * 60 },
);
