/**
 * Saves a ProjectSnapshot for each project a sync added, changed, lost or got
 * back, and for each whose warning signs changed. The project history and the
 * change feed read these.
 */
import type { PrismaClient, SnapshotKind } from '@prisma/client';
import type { AnomalyFlags } from '@/lib/anomaly-flags';
import { flagsToBits } from './flags-bits';
import type { TrackedChanges } from './upsert';

export interface SnapshotInput {
  syncRunId: string;
  inserted: string[];
  changed: Map<string, TrackedChanges>;
  flagChanges: Map<string, number>;
  missing: string[];
  returned: string[];
}

type Changes = Record<string, [unknown, unknown]>;

const BATCH = 2_000;

export async function writeSnapshots(db: PrismaClient, input: SnapshotInput): Promise<number> {
  const kinds = new Map<string, { kind: SnapshotKind; changes: Changes }>();
  for (const id of input.inserted) kinds.set(id, { kind: 'NEW', changes: {} });
  for (const [id, tracked] of input.changed) {
    if (Object.keys(tracked).length) kinds.set(id, { kind: 'CHANGED', changes: { ...tracked } as Changes });
  }
  for (const id of input.missing) kinds.set(id, { kind: 'MISSING', changes: {} });
  for (const id of input.returned) kinds.set(id, { kind: 'RETURNED', changes: kinds.get(id)?.changes ?? {} });
  // A changed warning sign is a change of its own, even if DPWH's fields didn't move.
  for (const [id, before] of input.flagChanges) {
    const entry = kinds.get(id) ?? { kind: 'CHANGED' as SnapshotKind, changes: {} };
    if (entry.kind === 'CHANGED' || entry.kind === 'RETURNED') entry.changes.flags = [before, null];
    kinds.set(id, entry);
  }

  const ids = [...kinds.keys()];
  let written = 0;
  for (let i = 0; i < ids.length; i += BATCH) {
    const rows = await db.project.findMany({
      where: { id: { in: ids.slice(i, i + BATCH) } },
      select: {
        id: true, status: true, progress: true, amountPaid: true, budgetPHP: true, startDate: true, completionDate: true,
        flagOverpaid: true, flagStalled: true, flagNeverStarted: true, flagOverdue: true, flagPaymentPending: true,
      },
    });
    const data = rows.map((p) => {
      const { kind, changes } = kinds.get(p.id)!;
      const flags = flagsToBits(p as AnomalyFlags);
      if (changes.flags) changes.flags = [changes.flags[0], flags];
      return {
        projectId: p.id,
        syncRunId: input.syncRunId,
        kind,
        status: p.status,
        progress: p.progress,
        amountPaid: p.amountPaid,
        budgetPHP: p.budgetPHP,
        startDate: p.startDate,
        completionDate: p.completionDate,
        flags,
        changes: JSON.parse(JSON.stringify(changes)),
      };
    });
    await db.projectSnapshot.createMany({ data });
    written += data.length;
  }
  return written;
}
