/**
 * Keeps the old Contractor table (read by /contractors until it moves to
 * ContractorEntity) in step with the projects, using the same name matching as
 * the contractor panel (parseContractors), so the list and the panel agree.
 *
 * Rows that match no project by name (mostly joint-venture strings stored as one
 * company) are left as they are. Remove this file when /contractors reads ContractorEntity.
 */
import { Prisma, type PrismaClient } from '@prisma/client';
import { cleanContractorName, parseContractors } from '@/lib/format';
import { normalizeStatus } from '@/lib/status';

const READ_BATCH = 10_000;
const WRITE_BATCH = 1_000;

interface Totals {
  count: number;
  value: number;
  progress: number;
  terminated: number;
  overdue: number;
}

export interface LegacyContractorRefresh {
  rows: number;
  changed: number;
  countChanged: number;
  unmatched: number;
}

export async function refreshLegacyContractors(db: PrismaClient, { apply }: { apply: boolean }): Promise<LegacyContractorRefresh> {
  const totals = new Map<string, Totals>();
  let cursor: string | undefined;
  for (;;) {
    const projects = await db.project.findMany({
      take: READ_BATCH,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      orderBy: { id: 'asc' },
      select: { id: true, status: true, progress: true, budgetPHP: true, contractorRaw: true, flagOverdue: true },
    });
    if (projects.length === 0) break;
    cursor = projects[projects.length - 1].id;
    for (const p of projects) {
      const terminated = normalizeStatus(p.status) === 'Terminated';
      // One count per contractor per project, as in the contractor panel.
      for (const name of new Set(parseContractors(p.contractorRaw).map((n) => n.toUpperCase()))) {
        const t = totals.get(name) ?? { count: 0, value: 0, progress: 0, terminated: 0, overdue: 0 };
        t.count++;
        t.value += p.budgetPHP;
        t.progress += p.progress;
        if (terminated) t.terminated++;
        if (p.flagOverdue) t.overdue++;
        totals.set(name, t);
      }
    }
  }

  const rows = await db.contractor.findMany({
    select: { id: true, name: true, totalContracts: true, totalValuePHP: true, avgProgress: true, terminatedCount: true, overdueCount: true },
  });
  const changes: Array<{ id: string; t: Totals }> = [];
  let unmatched = 0;
  let countChanged = 0;
  for (const c of rows) {
    const t = totals.get(cleanContractorName(c.name).toUpperCase());
    if (!t) {
      unmatched++;
      continue;
    }
    const avg = t.count ? t.progress / t.count : 0;
    if (c.totalContracts !== t.count) countChanged++;
    if (
      c.totalContracts !== t.count ||
      Math.abs(c.totalValuePHP - t.value) > 0.5 ||
      Math.abs(c.avgProgress - avg) > 0.01 ||
      c.terminatedCount !== t.terminated ||
      c.overdueCount !== t.overdue
    ) {
      changes.push({ id: c.id, t });
    }
  }

  if (apply) {
    for (let i = 0; i < changes.length; i += WRITE_BATCH) {
      const values = Prisma.join(
        changes
          .slice(i, i + WRITE_BATCH)
          .map(
            ({ id, t }) =>
              Prisma.sql`(${id}, ${t.count}::int, ${t.value}::float8, ${t.count ? t.progress / t.count : 0}::float8, ${t.terminated}::int, ${t.overdue}::int)`,
          ),
      );
      await db.$executeRaw`
        UPDATE "Contractor" AS c SET
          "totalContracts" = v.n, "totalValuePHP" = v.val, "avgProgress" = v.avg,
          "terminatedCount" = v.term, "overdueCount" = v.od
        FROM (VALUES ${values}) AS v(id, n, val, avg, term, od)
        WHERE c.id = v.id`;
    }
  }
  return { rows: rows.length, changed: changes.length, countChanged, unmatched };
}
