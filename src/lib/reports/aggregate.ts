import type { Prisma } from '@prisma/client';

export interface ProjectAggregates {
  reportCount: number;
}

/** Recompute (from PUBLISHED reports only) inside the caller's transaction so the numbers never drift from the reports. */
export async function recomputeProjectAggregates(tx: Prisma.TransactionClient, projectId: string): Promise<ProjectAggregates> {
  const reportCount = await tx.citizenReport.count({ where: { projectId, status: 'PUBLISHED' } });
  const agg: ProjectAggregates = { reportCount };
  await tx.project.update({
    where: { id: projectId },
    data: { ...agg, lastActivityAt: new Date() },
  });
  return agg;
}
