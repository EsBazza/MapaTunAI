/**
 * Helpers for the routes and scripts that write projects (cron sync, seed):
 * they resolve the location with the same rules as scripts/location/backfill.ts
 * and never overwrite a location people set (MANUAL, CROWD).
 */
import type { PrismaClient } from '@prisma/client';
import type { ResolvedLocation } from './resolve';

export function locationFields(loc: ResolvedLocation) {
  return {
    resolvedProvinceId: loc.provinceId,
    resolvedRegionId: loc.regionId,
    resolvedCityPsgc: loc.cityPsgc,
    locationQuality: loc.quality,
    locationResolvedAt: new Date(),
  };
}

/** Ids among `ids` whose location was set by people and must be kept. */
export async function manualLocationIds(db: Pick<PrismaClient, 'project'>, ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const rows = await db.project.findMany({ where: { id: { in: ids }, locationQuality: { in: ['MANUAL', 'CROWD'] } }, select: { id: true } });
  return new Set(rows.map((r) => r.id));
}
