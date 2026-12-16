/**
 * Recomputes every project's warning signs with the one rule set in
 * src/lib/anomaly-flags.ts. Runs after each sync (some signs depend only on time
 * passing, e.g. "hasn't started" after 90 days) and from scripts/ingest/recompute-flags.ts.
 *
 * Never touches updatedAt (the site shows it as "last updated"), citizen columns or locations.
 */
import { Prisma, type PrismaClient } from '@prisma/client';
import { computeAnomalyFlags, type AnomalyFlags } from '@/lib/anomaly-flags';
import { WORK_SEEN_WHERE } from '@/lib/reports/public';
import { flagsToBits } from './flags-bits';

export const FLAG_KEYS: Array<keyof AnomalyFlags> = ['flagNeverStarted', 'flagStalled', 'flagOverdue', 'flagOverpaid', 'flagPaymentPending'];

const READ_BATCH = 10_000;

/** The last finished import: the date the record describes (FlagOptions.asOf). Null when none is recorded. */
export async function lastImportDate(db: PrismaClient): Promise<Date | null> {
  try {
    const run = await db.syncRun.findFirst({ where: { status: 'SUCCEEDED' }, orderBy: { finishedAt: 'desc' }, select: { finishedAt: true } });
    return run?.finishedAt ?? null;
  } catch {
    // The pipeline tables may not exist yet on this database.
    return null;
  }
}
const WRITE_BATCH = 1_000;

export interface FlagChange {
  id: string;
  before: number;
  after: AnomalyFlags;
}

export interface FlagRecompute {
  changes: FlagChange[];
  /** Projects per warning sign, before and after. */
  totals: Array<{ flag: keyof AnomalyFlags; stored: number; recomputed: number }>;
}

/** Published, SMS-verified reports that say work has begun (reportShowsWork), per project. */
export async function verifiedReportCounts(db: PrismaClient): Promise<Map<string, number>> {
  const rows = await db.citizenReport.groupBy({
    by: ['projectId'],
    where: { status: 'PUBLISHED', verification: { in: ['VERIFIED', 'LEGACY_VERIFIED'] }, ...WORK_SEEN_WHERE },
    _count: { _all: true },
  });
  return new Map(rows.map((r) => [r.projectId, r._count._all]));
}

export async function recomputeFlags(
  db: PrismaClient,
  {
    apply,
    onProgress,
    asOf,
  }: {
    apply: boolean;
    onProgress?: (read: number) => void;
    /** The date the record describes (FlagOptions.asOf). Defaults to now, right for a fresh import. */
    asOf?: Date | null;
  },
): Promise<FlagRecompute> {
  const reports = await verifiedReportCounts(db);
  const stored = Object.fromEntries(FLAG_KEYS.map((k) => [k, 0])) as Record<keyof AnomalyFlags, number>;
  const recomputed = { ...stored };
  const changes: FlagChange[] = [];
  let cursor: string | undefined;
  let read = 0;

  for (;;) {
    const rows = await db.project.findMany({
      take: READ_BATCH,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      orderBy: { id: 'asc' },
      select: {
        id: true, status: true, progress: true, startDate: true, completionDate: true,
        amountPaid: true, budgetPHP: true, lastActivityAt: true,
        flagNeverStarted: true, flagStalled: true, flagOverdue: true, flagOverpaid: true, flagPaymentPending: true,
      },
    });
    if (rows.length === 0) break;
    cursor = rows[rows.length - 1].id;
    for (const p of rows) {
      const next = computeAnomalyFlags(p, reports.get(p.id) ?? 0, { asOf });
      for (const k of FLAG_KEYS) {
        if (p[k]) stored[k]++;
        if (next[k]) recomputed[k]++;
      }
      const before = flagsToBits(p);
      if (before !== flagsToBits(next)) changes.push({ id: p.id, before, after: next });
    }
    read += rows.length;
    onProgress?.(read);
  }

  if (apply) {
    for (let i = 0; i < changes.length; i += WRITE_BATCH) {
      const values = Prisma.join(
        changes
          .slice(i, i + WRITE_BATCH)
          .map(({ id, after: f }) => Prisma.sql`(${id}, ${f.flagNeverStarted}, ${f.flagStalled}, ${f.flagOverdue}, ${f.flagOverpaid}, ${f.flagPaymentPending})`),
      );
      await db.$executeRaw`
        UPDATE "Project" AS p SET
          "flagNeverStarted" = v.ns, "flagStalled" = v.st, "flagOverdue" = v.od,
          "flagOverpaid" = v.op, "flagPaymentPending" = v.pp
        FROM (VALUES ${values}) AS v(id, ns, st, od, op, pp)
        WHERE p.id = v.id`;
    }
  }

  return { changes, totals: FLAG_KEYS.map((flag) => ({ flag, stored: stored[flag], recomputed: recomputed[flag] })) };
}
