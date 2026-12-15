/**
 * Writes one batch of normalized DPWH projects: inserts new ones, updates the
 * ones whose DPWH fields changed, and leaves the rest alone.
 *
 * Only DPWH's fields are written. Citizen data (reportCount, ratings), AI
 * summaries, warning signs (src/lib/ingest/flags.ts) and locations a person
 * set (MANUAL, or CROWD from verified visitors) are never overwritten; the check is
 * repeated in SQL so a location saved mid-run still wins.
 */
import { Prisma, type LocationQuality, type PrismaClient } from '@prisma/client';
import { diffProject, type NormalizedProject, type TrackedField } from './normalize';
import { isPlaceholderCoords } from '@/lib/coords';
import { shouldResolve, type ResolvedLocation, type ResolveInput } from '@/lib/location/resolve';
import { KEPT_IN } from '@/lib/location/sql';

export const SYNC_SOURCE = 'dpwh_transparency_api';

/** What the batch needs from the stored project. */
export interface StoredProject {
  id: string;
  name: string;
  category: string;
  status: string;
  budgetPHP: number;
  amountPaid: number;
  progress: number;
  startDate: Date | null;
  completionDate: Date | null;
  contractorRaw: string;
  implementingOffice: string | null;
  gpsLat: number;
  gpsLng: number;
  infraYear: string | null;
  programName: string | null;
  sourceOfFunds: string | null;
  isLive: boolean;
  livestreamUrl: string | null;
  hasSatelliteImage: boolean;
  provinceId: string | null;
  locationQuality: LocationQuality;
  resolvedProvinceId: string | null;
  resolvedRegionId: string | null;
  resolvedCityPsgc: string | null;
}

export interface UpsertContext {
  /** DPWH office name → the province in our data, if it is one. */
  provinceOf: (office: string) => string | null;
  resolve: (input: ResolveInput) => ResolvedLocation;
}

export type TrackedChanges = Partial<Record<TrackedField, [unknown, unknown]>>;

export interface BatchResult {
  inserted: string[];
  /** Projects with any DPWH field changed, with the tracked fields' before/after values. */
  changed: Map<string, TrackedChanges>;
  unchanged: number;
  /** How many existing projects changed in each field (provinceId included). */
  fieldCounts: Map<string, number>;
  /** Rows to write (empty after a dry run's planning step). */
  rows: ProjectRow[];
}

interface ProjectRow extends NormalizedProject {
  provinceId: string | null;
  location: ResolvedLocation;
  /** True when the location was worked out again for this run. */
  relocated: boolean;
  isNew: boolean;
}

export async function readStored(db: PrismaClient, ids: string[]): Promise<Map<string, StoredProject>> {
  if (ids.length === 0) return new Map();
  const rows = await db.project.findMany({
    where: { id: { in: ids } },
    select: {
      id: true, name: true, category: true, status: true, budgetPHP: true, amountPaid: true, progress: true,
      startDate: true, completionDate: true, contractorRaw: true, implementingOffice: true, gpsLat: true, gpsLng: true,
      infraYear: true, programName: true, sourceOfFunds: true, isLive: true, livestreamUrl: true, hasSatelliteImage: true,
      provinceId: true, locationQuality: true, resolvedProvinceId: true, resolvedRegionId: true, resolvedCityPsgc: true,
    },
  });
  return new Map(rows.map((r) => [r.id, r]));
}

const LOCATION_INPUTS = new Set(['gpsLat', 'gpsLng', 'implementingOffice']);

/** Decides, without writing, what each incoming project needs. */
export function planBatch(incoming: NormalizedProject[], stored: Map<string, StoredProject>, ctx: UpsertContext): BatchResult {
  const result: BatchResult = { inserted: [], changed: new Map(), unchanged: 0, fieldCounts: new Map(), rows: [] };
  const count = (field: string) => result.fieldCounts.set(field, (result.fieldCounts.get(field) ?? 0) + 1);
  for (const incomingProject of incoming) {
    const before = stored.get(incomingProject.id);
    // DPWH sometimes drops coordinates it used to send: keep the pin we have.
    // A location people set keeps its pin too, so it never shows up as a change.
    const p =
      before &&
      (!shouldResolve(before.locationQuality) ||
        (isPlaceholderCoords(incomingProject.gpsLat, incomingProject.gpsLng) && !isPlaceholderCoords(before.gpsLat, before.gpsLng)))
        ? { ...incomingProject, gpsLat: before.gpsLat, gpsLng: before.gpsLng }
        : incomingProject;
    const provinceId = p.implementingOffice ? ctx.provinceOf(p.implementingOffice) : null;
    const resolve = () =>
      ctx.resolve({ contractId: p.id, gpsLat: p.gpsLat, gpsLng: p.gpsLng, recordProvinceId: provinceId, title: p.name });

    if (!before) {
      result.inserted.push(p.id);
      result.rows.push({ ...p, provinceId, location: resolve(), relocated: true, isNew: true });
      continue;
    }

    const { changed, tracked } = diffProject(before, p);
    if (changed.length === 0 && before.provinceId === provinceId) {
      result.unchanged++;
      continue;
    }
    for (const k of changed) count(k);
    if (before.provinceId !== provinceId) count('provinceId');
    const changes: TrackedChanges = {};
    for (const k of tracked) changes[k] = [before[k], p[k]];
    result.changed.set(p.id, changes);

    const relocate = shouldResolve(before.locationQuality) && changed.some((k) => LOCATION_INPUTS.has(k));
    const location: ResolvedLocation = relocate
      ? resolve()
      : {
          provinceId: before.resolvedProvinceId,
          regionId: before.resolvedRegionId,
          cityPsgc: before.resolvedCityPsgc,
          quality: before.locationQuality,
        };
    result.rows.push({ ...p, provinceId, location, relocated: relocate, isNew: false });
  }
  return result;
}

/** Inserts or updates the planned rows in one statement. */
/** Values each row sends; Postgres allows at most 32,767 in one statement. */
export const VALUES_PER_ROW = 28;
export const WRITE_CHUNK = 1_000;

export async function writeRows(db: PrismaClient, rows: ProjectRow[], now: Date): Promise<void> {
  for (let i = 0; i < rows.length; i += WRITE_CHUNK) {
    await writeChunk(db, rows.slice(i, i + WRITE_CHUNK), now);
  }
}

async function writeChunk(db: PrismaClient, rows: ProjectRow[], now: Date): Promise<void> {
  if (rows.length === 0) return;
  const values = Prisma.join(
    rows.map(
      (r) => Prisma.sql`(
        ${r.id}, ${r.name}, ${r.provinceId}, ${r.gpsLat}, ${r.gpsLng},
        ${r.location.provinceId}, ${r.location.regionId}, ${r.location.cityPsgc},
        ${r.location.quality}::"LocationQuality", ${r.relocated ? now : null}::timestamp(3),
        ${r.implementingOffice}, ${r.budgetPHP}, ${r.amountPaid}, ${r.progress},
        ${r.startDate}::timestamp(3), ${r.completionDate}::timestamp(3),
        ${r.status}, ${r.category}, ${r.contractorRaw}, ${r.sourceOfFunds}, ${r.programName}, ${r.infraYear},
        ${r.hasSatelliteImage}, ${r.isLive}, ${r.livestreamUrl}, ${SYNC_SOURCE},
        ${r.isNew ? now : null}::timestamp(3), ${now}::timestamp(3)
      )`,
    ),
  );
  const manual = Prisma.sql`"Project"."locationQuality" ${KEPT_IN}`;
  await db.$executeRaw`
    INSERT INTO "Project" (
      "id", "name", "provinceId", "gpsLat", "gpsLng",
      "resolvedProvinceId", "resolvedRegionId", "resolvedCityPsgc",
      "locationQuality", "locationResolvedAt",
      "implementingOffice", "budgetPHP", "amountPaid", "progress",
      "startDate", "completionDate",
      "status", "category", "contractorRaw", "sourceOfFunds", "programName", "infraYear",
      "hasSatelliteImage", "isLive", "livestreamUrl", "syncSource",
      "firstSeenAt", "updatedAt"
    )
    VALUES ${values}
    ON CONFLICT ("id") DO UPDATE SET
      "name" = EXCLUDED."name",
      "provinceId" = EXCLUDED."provinceId",
      "gpsLat" = CASE WHEN ${manual} THEN "Project"."gpsLat" ELSE EXCLUDED."gpsLat" END,
      "gpsLng" = CASE WHEN ${manual} THEN "Project"."gpsLng" ELSE EXCLUDED."gpsLng" END,
      "resolvedProvinceId" = CASE WHEN ${manual} THEN "Project"."resolvedProvinceId" ELSE EXCLUDED."resolvedProvinceId" END,
      "resolvedRegionId" = CASE WHEN ${manual} THEN "Project"."resolvedRegionId" ELSE EXCLUDED."resolvedRegionId" END,
      "resolvedCityPsgc" = CASE WHEN ${manual} THEN "Project"."resolvedCityPsgc" ELSE EXCLUDED."resolvedCityPsgc" END,
      "locationQuality" = CASE WHEN ${manual} THEN "Project"."locationQuality" ELSE EXCLUDED."locationQuality" END,
      "locationResolvedAt" = CASE WHEN ${manual} OR EXCLUDED."locationResolvedAt" IS NULL
        THEN "Project"."locationResolvedAt" ELSE EXCLUDED."locationResolvedAt" END,
      "implementingOffice" = EXCLUDED."implementingOffice",
      "budgetPHP" = EXCLUDED."budgetPHP",
      "amountPaid" = EXCLUDED."amountPaid",
      "progress" = EXCLUDED."progress",
      "startDate" = EXCLUDED."startDate",
      "completionDate" = EXCLUDED."completionDate",
      "status" = EXCLUDED."status",
      "category" = EXCLUDED."category",
      "contractorRaw" = EXCLUDED."contractorRaw",
      "sourceOfFunds" = EXCLUDED."sourceOfFunds",
      "programName" = EXCLUDED."programName",
      "infraYear" = EXCLUDED."infraYear",
      "hasSatelliteImage" = EXCLUDED."hasSatelliteImage",
      "isLive" = EXCLUDED."isLive",
      "livestreamUrl" = EXCLUDED."livestreamUrl",
      "syncSource" = EXCLUDED."syncSource",
      "updatedAt" = EXCLUDED."updatedAt"`;
}
