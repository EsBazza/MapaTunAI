import type { Prisma, PrismaClient, ReportStatus } from '@prisma/client';

export interface ProjectAggregates {
  reportCount: number;
  reviewCount: number;
  avgRating: number;
}

/** Project numbers come from PUBLISHED reports only. */
export function computeAggregates(published: Array<{ rating: number | null }>): ProjectAggregates {
  const rated = published.filter((r) => typeof r.rating === 'number');
  const avg = rated.length ? rated.reduce((s, r) => s + (r.rating as number), 0) / rated.length : 0;
  return {
    reportCount: published.length,
    reviewCount: rated.length,
    avgRating: Math.round(avg * 10) / 10,
  };
}

/** Recompute inside the caller's transaction so the numbers never drift from the reports. */
export async function recomputeProjectAggregates(tx: Prisma.TransactionClient, projectId: string): Promise<ProjectAggregates> {
  const published = await tx.citizenReport.findMany({
    where: { projectId, status: 'PUBLISHED' },
    select: { rating: true },
  });
  const agg = computeAggregates(published);
  await tx.project.update({
    where: { id: projectId },
    data: { ...agg, lastActivityAt: new Date() },
  });
  return agg;
}

export type ModerationAction = 'publish' | 'hide' | 'reject' | 'restore';

/** Which statuses each action may start from. */
const TRANSITIONS: Record<ModerationAction, { from: ReportStatus[]; to: ReportStatus }> = {
  publish: { from: ['PENDING'], to: 'PUBLISHED' },
  hide: { from: ['PENDING', 'PUBLISHED'], to: 'HIDDEN' },
  reject: { from: ['PENDING'], to: 'REJECTED' },
  restore: { from: ['HIDDEN', 'REJECTED'], to: 'PUBLISHED' },
};

export function transitionFor(action: ModerationAction) {
  return TRANSITIONS[action];
}

/**
 * Change a report's status atomically (only from an allowed status), log who
 * did it, and recompute the project's numbers, all in one transaction.
 * Returns false if the report was not in a state this action applies to.
 */
export async function moderateReport(
  db: Pick<PrismaClient, '$transaction'>,
  args: { reportId: string; action: ModerationAction; moderatorId: string; note?: string | null }
): Promise<boolean> {
  const { from, to } = TRANSITIONS[args.action];
  return db.$transaction(async (tx) => {
    const now = new Date();
    const { count } = await tx.citizenReport.updateMany({
      where: { id: args.reportId, status: { in: from } },
      data: {
        status: to,
        moderatedById: args.moderatorId,
        moderationNote: args.note ?? undefined,
        ...(to === 'PUBLISHED' ? { publishedAt: now } : {}),
      },
    });
    if (count !== 1) return false;
    const report = await tx.citizenReport.findUniqueOrThrow({
      where: { id: args.reportId },
      select: { projectId: true },
    });
    await tx.moderationLog.create({
      data: { reportId: args.reportId, moderatorId: args.moderatorId, action: args.action, note: args.note ?? null },
    });
    await recomputeProjectAggregates(tx, report.projectId);
    return true;
  });
}
