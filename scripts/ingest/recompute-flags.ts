/**
 * Recomputes every project's warning signs with the one rule set in
 * src/lib/anomaly-flags.ts, then the contractor totals with the same name
 * matching the contractor panel uses (parseContractors), so the list and the
 * panel agree.
 *
 * Older imports wrote their own flags: for example "past deadline" was set on
 * exactly the cancelled contracts, which made every contractor's late count
 * equal its cancelled count.
 *
 *   npx tsx --env-file=.env scripts/ingest/recompute-flags.ts           # dry run: reads only, prints what would change
 *   npx tsx --env-file=.env scripts/ingest/recompute-flags.ts --apply   # writes
 *
 * Never touches updatedAt (the site shows it as "last updated"), citizen columns or locations.
 * Contractor rows that no project matches by name (mostly joint-venture strings
 * stored as one company) are left as they are.
 */
import { Prisma, PrismaClient } from '@prisma/client';
import { computeAnomalyFlags, type AnomalyFlags } from '../../src/lib/anomaly-flags';
import { cleanContractorName, parseContractors } from '../../src/lib/format';
import { normalizeStatus } from '../../src/lib/status';

const APPLY = process.argv.includes('--apply');
const READ_BATCH = 10_000;
const WRITE_BATCH = 1_000;
const FLAG_KEYS: Array<keyof AnomalyFlags> = ['flagNeverStarted', 'flagStalled', 'flagOverdue', 'flagOverpaid', 'flagPaymentPending'];

const prisma = new PrismaClient();

interface ContractorTotals {
  count: number;
  value: number;
  progress: number;
  terminated: number;
  overdue: number;
}

async function main() {
  console.log(APPLY ? 'Recomputing flags (WRITING).' : 'Dry run: nothing is written. Pass --apply to write.');

  const reportRows = await prisma.citizenReport.groupBy({
    by: ['projectId'],
    where: { status: 'PUBLISHED', verification: { in: ['VERIFIED', 'LEGACY_VERIFIED'] } },
    _count: { _all: true },
  });
  const reports = new Map(reportRows.map((r) => [r.projectId, r._count._all]));

  const before = Object.fromEntries(FLAG_KEYS.map((k) => [k, 0])) as Record<keyof AnomalyFlags, number>;
  const after = { ...before };
  const changes: Array<{ id: string } & AnomalyFlags> = [];
  const contractors = new Map<string, ContractorTotals>();
  let seen = 0;
  let cursor: string | undefined;

  for (;;) {
    const rows = await prisma.project.findMany({
      take: READ_BATCH,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      orderBy: { id: 'asc' },
      select: {
        id: true, status: true, progress: true, startDate: true, completionDate: true,
        amountPaid: true, budgetPHP: true, lastActivityAt: true, contractorRaw: true,
        flagNeverStarted: true, flagStalled: true, flagOverdue: true, flagOverpaid: true, flagPaymentPending: true,
      },
    });
    if (rows.length === 0) break;
    cursor = rows[rows.length - 1].id;

    for (const p of rows) {
      const next = computeAnomalyFlags(p, null, reports.get(p.id) ?? 0);
      let changed = false;
      for (const k of FLAG_KEYS) {
        if (p[k]) before[k]++;
        if (next[k]) after[k]++;
        if (p[k] !== next[k]) changed = true;
      }
      if (changed) changes.push({ id: p.id, ...next });

      // One count per contractor per project, as in the contractor panel.
      const status = normalizeStatus(p.status);
      for (const name of new Set(parseContractors(p.contractorRaw).map((n) => n.toUpperCase()))) {
        const t = contractors.get(name) ?? { count: 0, value: 0, progress: 0, terminated: 0, overdue: 0 };
        t.count++;
        t.value += p.budgetPHP;
        t.progress += p.progress;
        if (status === 'Terminated') t.terminated++;
        if (next.flagOverdue) t.overdue++;
        contractors.set(name, t);
      }
    }
    seen += rows.length;
    process.stdout.write(`\r  read ${seen.toLocaleString()} projects`);
  }
  console.log('\n\nProjects by warning sign (stored → recomputed):');
  console.table(FLAG_KEYS.map((k) => ({ flag: k, stored: before[k], recomputed: after[k], change: after[k] - before[k] })));
  console.log(`${changes.length.toLocaleString()} projects would change.`);

  // Contractor rows: match on the cleaned name, exactly like the panel's project list.
  const rows = await prisma.contractor.findMany({
    select: { id: true, name: true, totalContracts: true, totalValuePHP: true, avgProgress: true, terminatedCount: true, overdueCount: true },
  });
  const contractorChanges: Array<{ id: string; t: ContractorTotals }> = [];
  let unmatched = 0;
  let countChanged = 0;
  for (const c of rows) {
    const t = contractors.get(cleanContractorName(c.name).toUpperCase());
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
      contractorChanges.push({ id: c.id, t });
    }
  }
  console.log(
    `\nContractors: ${rows.length.toLocaleString()} rows, ${contractorChanges.length.toLocaleString()} would change ` +
      `(${countChanged.toLocaleString()} with a different project count), ${unmatched.toLocaleString()} match no project by name and stay as they are.`,
  );

  if (!APPLY) return;

  for (let i = 0; i < changes.length; i += WRITE_BATCH) {
    const chunk = changes.slice(i, i + WRITE_BATCH);
    const values = Prisma.join(
      chunk.map(
        (c) => Prisma.sql`(${c.id}, ${c.flagNeverStarted}, ${c.flagStalled}, ${c.flagOverdue}, ${c.flagOverpaid}, ${c.flagPaymentPending})`,
      ),
    );
    await prisma.$executeRaw`
      UPDATE "Project" AS p SET
        "flagNeverStarted" = v.ns, "flagStalled" = v.st, "flagOverdue" = v.od,
        "flagOverpaid" = v.op, "flagPaymentPending" = v.pp
      FROM (VALUES ${values}) AS v(id, ns, st, od, op, pp)
      WHERE p.id = v.id`;
    process.stdout.write(`\r  projects written: ${Math.min(i + WRITE_BATCH, changes.length).toLocaleString()}`);
  }
  console.log();

  for (let i = 0; i < contractorChanges.length; i += WRITE_BATCH) {
    const chunk = contractorChanges.slice(i, i + WRITE_BATCH);
    const values = Prisma.join(
      chunk.map(
        ({ id, t }) =>
          Prisma.sql`(${id}, ${t.count}::int, ${t.value}::float8, ${t.count ? t.progress / t.count : 0}::float8, ${t.terminated}::int, ${t.overdue}::int)`,
      ),
    );
    await prisma.$executeRaw`
      UPDATE "Contractor" AS c SET
        "totalContracts" = v.n, "totalValuePHP" = v.val, "avgProgress" = v.avg,
        "terminatedCount" = v.term, "overdueCount" = v.od
      FROM (VALUES ${values}) AS v(id, n, val, avg, term, od)
      WHERE c.id = v.id`;
    process.stdout.write(`\r  contractors written: ${Math.min(i + WRITE_BATCH, contractorChanges.length).toLocaleString()}`);
  }
  console.log('\nDone. Regenerate the map data next: npm run generate:map');
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
