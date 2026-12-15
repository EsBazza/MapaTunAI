// Server-only: applies the crowd rule (./crowd.ts) to the database.
import type { Prisma, PrismaClient } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { loadLocationContext, type LocationContext } from './context';
import { decideCrowdFix, type CrowdDecision } from './crowd';

/** A spot this close outside a province still counts (sea walls, river banks, piers). */
const COAST_KM = 1;

let contextPromise: Promise<LocationContext> | null = null;
/** Province and city polygons, loaded once per server instance. */
export function crowdLocationContext(): Promise<LocationContext> {
  contextPromise ??= loadLocationContext(prisma).catch((err) => {
    contextPromise = null;
    throw err;
  });
  return contextPromise;
}

export interface ProjectArea {
  resolvedProvinceId: string | null;
  resolvedRegionId: string | null;
}

/**
 * Inside the area the records give for the project: its province, or its
 * region when only the region is known. A project we know nothing about
 * accepts any point in the country.
 */
export function inProjectArea(ctx: LocationContext, project: ProjectArea, lat: number, lng: number): boolean {
  const hit = ctx.provinceAt(lng, lat) ?? ctx.provinceNear(lng, lat, COAST_KM);
  if (!hit) return false;
  if (project.resolvedProvinceId) return hit.provinceId === project.resolvedProvinceId;
  if (project.resolvedRegionId) return hit.regionId === project.resolvedRegionId;
  return true;
}

type Tx = Prisma.TransactionClient | PrismaClient;

/**
 * Looks at the project's active spots and moves its pin when the rule says so.
 * Run inside the transaction that saved the new spot. Returns the decision and
 * how many different visitors have sent an active spot.
 */
export async function applyCrowdRule(
  tx: Tx,
  ctx: LocationContext,
  projectId: string
): Promise<{ decision: CrowdDecision; visitors: number }> {
  // Serialize concurrent proposals for the same project.
  await tx.$executeRaw`SELECT 1 FROM "Project" WHERE id = ${projectId} FOR UPDATE`;

  const [project, spots, current] = await Promise.all([
    tx.project.findUniqueOrThrow({
      where: { id: projectId },
      select: {
        gpsLat: true,
        gpsLng: true,
        locationQuality: true,
        resolvedProvinceId: true,
        resolvedRegionId: true,
        resolvedCityPsgc: true,
      },
    }),
    tx.locationProposal.findMany({
      where: { projectId, status: 'ACTIVE' },
      orderBy: { createdAt: 'asc' },
      select: { id: true, reporterId: true, lat: true, lng: true },
    }),
    tx.locationFix.findFirst({
      where: { projectId, supersededAt: null },
      orderBy: { createdAt: 'desc' },
      select: { id: true, lat: true, lng: true, people: true, previous: true },
    }),
  ]);

  // The area is always the one the records gave, before any crowd fix.
  const previous = (current?.previous ?? null) as { provinceId?: string | null; regionId?: string | null } | null;
  const recordArea: ProjectArea = previous
    ? { resolvedProvinceId: previous.provinceId ?? null, resolvedRegionId: previous.regionId ?? null }
    : project;

  const decision = decideCrowdFix({
    spots,
    current,
    inArea: (lat, lng) => inProjectArea(ctx, recordArea, lat, lng),
  });
  const visitors = new Set(spots.map((s) => s.reporterId)).size;
  if (decision.action === 'none') return { decision, visitors };

  const { cluster } = decision;
  const now = new Date();
  const hit = ctx.provinceAt(cluster.lng, cluster.lat) ?? ctx.provinceNear(cluster.lng, cluster.lat, COAST_KM);
  const provinceId = hit?.provinceId ?? recordArea.resolvedProvinceId;
  const regionId = hit?.regionId ?? recordArea.resolvedRegionId;
  const cityPsgc = ctx.cityAt(cluster.lng, cluster.lat);

  if (current) {
    await tx.locationFix.update({ where: { id: current.id }, data: { supersededAt: now } });
    if (decision.action === 'replace') {
      // The old group's spots no longer count: they pointed somewhere else.
      await tx.locationProposal.updateMany({
        where: { fixId: current.id, id: { notIn: cluster.members.map((m) => m.id) } },
        data: { status: 'SUPERSEDED' },
      });
    }
  }

  const fix = await tx.locationFix.create({
    data: {
      projectId,
      lat: cluster.lat,
      lng: cluster.lng,
      people: cluster.members.length,
      provinceId,
      regionId,
      cityPsgc,
      // Always the record's location, so a chain of fixes can be traced back.
      previous: current
        ? (current.previous as Prisma.InputJsonValue)
        : {
            quality: project.locationQuality,
            gpsLat: project.gpsLat,
            gpsLng: project.gpsLng,
            provinceId: project.resolvedProvinceId,
            regionId: project.resolvedRegionId,
            cityPsgc: project.resolvedCityPsgc,
          },
    },
    select: { id: true },
  });
  await tx.locationProposal.updateMany({
    where: { id: { in: cluster.members.map((m) => m.id) } },
    data: { fixId: fix.id },
  });
  await tx.project.update({
    where: { id: projectId },
    data: {
      gpsLat: cluster.lat,
      gpsLng: cluster.lng,
      locationQuality: 'CROWD',
      resolvedProvinceId: provinceId,
      resolvedRegionId: regionId,
      resolvedCityPsgc: cityPsgc,
      locationResolvedAt: now,
    },
  });
  return { decision, visitors };
}
