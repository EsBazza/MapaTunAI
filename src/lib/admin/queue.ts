import { Prisma, type PrismaClient, type ReportStatus } from '@prisma/client';
import { calculateHaversineDistance } from '@/lib/geo';
import { isPlaceholderCoords } from '@/lib/coords';

export const QUEUE_STATUSES = ['PENDING', 'PUBLISHED', 'HIDDEN', 'REJECTED'] as const satisfies readonly ReportStatus[];

export function isQueueStatus(v: unknown): v is ReportStatus {
  return typeof v === 'string' && (QUEUE_STATUSES as readonly string[]).includes(v);
}

/** Pending: most severe first, then oldest (it has waited longest). Others: newest first. */
export function queueOrderSql(status: ReportStatus): Prisma.Sql {
  return status === 'PENDING'
    ? Prisma.sql`ORDER BY CASE "aiSeverity" WHEN 'critical' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 WHEN 'low' THEN 3 ELSE 4 END, "createdAt" ASC, id ASC`
    : Prisma.sql`ORDER BY COALESCE("publishedAt", "createdAt") DESC, id DESC`;
}

export interface QueuePhoto {
  id: string;
  position: number;
  width: number;
  height: number;
  exifTakenAt: string | null;
  /** Km from the project to where the camera says the photo was taken; null when unknown. */
  exifDistanceKm: number | null;
  hasExifGps: boolean;
  /** Other reports that used the exact same file. */
  reusedIn: number;
}

export interface QueueItem {
  id: string;
  status: ReportStatus;
  kind: 'PROBLEM' | 'CHECK';
  verification: string;
  issueTypes: string[];
  rating: number | null;
  progressEstimate: number | null;
  workersSeen: boolean | null;
  comment: string;
  distanceKm: number | null;
  aiSeverity: string | null;
  aiRationale: string | null;
  aiFlags: string[];
  aiTriagedAt: string | null;
  previousReportId: string | null;
  witnesses: number;
  moderationNote: string | null;
  createdAt: string;
  publishedAt: string | null;
  project: { id: string; name: string; locationConfirmed: boolean };
  reporter: {
    id: string;
    since: string;
    blocked: boolean;
    blockedReason: string | null;
    counts: Partial<Record<ReportStatus, number>>;
  } | null;
  photos: QueuePhoto[];
  log: Array<{ action: string; note: string | null; moderator: string; createdAt: string }>;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export async function loadQueue(
  db: PrismaClient,
  { status, skip, take }: { status: ReportStatus; skip: number; take: number }
): Promise<{ items: QueueItem[]; total: number; counts: Record<ReportStatus, number> }> {
  const [idRows, grouped] = await Promise.all([
    db.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT id FROM "CitizenReport"
      WHERE status = ${status}::"ReportStatus"
      ${queueOrderSql(status)}
      LIMIT ${take} OFFSET ${skip}`),
    db.citizenReport.groupBy({ by: ['status'], _count: { _all: true } }),
  ]);

  const counts = Object.fromEntries(QUEUE_STATUSES.map((s) => [s, 0])) as Record<ReportStatus, number>;
  for (const g of grouped) counts[g.status] = g._count._all;

  const ids = idRows.map((r) => r.id);
  if (ids.length === 0) return { items: [], total: counts[status], counts };

  const rows = await db.citizenReport.findMany({
    where: { id: { in: ids } },
    include: {
      project: { select: { id: true, name: true, gpsLat: true, gpsLng: true } },
      reporter: { select: { id: true, createdAt: true, blockedAt: true, blockedReason: true } },
      photos: { orderBy: { position: 'asc' } },
      moderationLogs: { orderBy: { createdAt: 'desc' }, take: 10 },
    },
  });

  const hashes = [...new Set(rows.flatMap((r) => r.photos.map((p) => p.sha256)))];
  const reporterIds = [...new Set(rows.map((r) => r.reporterId).filter((v): v is string => Boolean(v)))];
  const moderatorIds = [...new Set(rows.flatMap((r) => r.moderationLogs.map((l) => l.moderatorId)))].filter((m) => m !== 'system');

  const [hashUse, reporterStats, moderators] = await Promise.all([
    hashes.length
      ? db.reportPhoto.findMany({ where: { sha256: { in: hashes } }, select: { sha256: true, reportId: true } })
      : Promise.resolve([]),
    reporterIds.length
      ? db.citizenReport.groupBy({ by: ['reporterId', 'status'], where: { reporterId: { in: reporterIds } }, _count: { _all: true } })
      : Promise.resolve([]),
    moderatorIds.length
      ? db.agencyAccount.findMany({ where: { id: { in: moderatorIds } }, select: { id: true, email: true } })
      : Promise.resolve([]),
  ]);

  const reportsByHash = new Map<string, Set<string>>();
  for (const h of hashUse) {
    const set = reportsByHash.get(h.sha256) ?? new Set<string>();
    set.add(h.reportId);
    reportsByHash.set(h.sha256, set);
  }
  const moderatorEmail = new Map(moderators.map((m) => [m.id, m.email]));

  const byId = new Map(rows.map((r) => [r.id, r]));
  const items = ids
    .map((id) => byId.get(id))
    .filter((r): r is NonNullable<typeof r> => Boolean(r))
    .map((r): QueueItem => {
      const locationConfirmed = !isPlaceholderCoords(r.project.gpsLat, r.project.gpsLng);
      const statsFor: Partial<Record<ReportStatus, number>> = {};
      for (const s of reporterStats) if (s.reporterId === r.reporterId) statsFor[s.status] = s._count._all;
      return {
        id: r.id,
        status: r.status,
        kind: r.kind,
        verification: r.verification,
        issueTypes: r.issueTypes,
        rating: r.rating,
        progressEstimate: r.progressEstimate,
        workersSeen: r.workersSeen,
        comment: r.comment,
        distanceKm: r.distanceKm != null ? round1(r.distanceKm) : null,
        aiSeverity: r.aiSeverity,
        aiRationale: r.aiRationale,
        aiFlags: r.aiFlags,
        aiTriagedAt: r.aiTriagedAt?.toISOString() ?? null,
        previousReportId: r.previousReportId,
        witnesses: r.corroborationCount + r.legacyCorroborations,
        moderationNote: r.moderationNote,
        createdAt: r.createdAt.toISOString(),
        publishedAt: r.publishedAt?.toISOString() ?? null,
        project: { id: r.project.id, name: r.project.name, locationConfirmed },
        reporter: r.reporter
          ? {
              id: r.reporter.id,
              since: r.reporter.createdAt.toISOString(),
              blocked: r.reporter.blockedAt !== null,
              blockedReason: r.reporter.blockedReason,
              counts: statsFor,
            }
          : null,
        // Moderators see distances, never the reporter's or camera's raw coordinates.
        photos: r.photos.map((p) => ({
          id: p.id,
          position: p.position,
          width: p.width,
          height: p.height,
          exifTakenAt: p.exifTakenAt?.toISOString() ?? null,
          hasExifGps: p.exifLat != null && p.exifLng != null,
          exifDistanceKm:
            p.exifLat != null && p.exifLng != null && locationConfirmed
              ? round1(calculateHaversineDistance(p.exifLat, p.exifLng, r.project.gpsLat, r.project.gpsLng))
              : null,
          reusedIn: Math.max(0, (reportsByHash.get(p.sha256)?.size ?? 1) - 1),
        })),
        log: r.moderationLogs.map((l) => ({
          action: l.action,
          note: l.note,
          moderator: l.moderatorId === 'system' ? 'Automatic (AI check passed)' : moderatorEmail.get(l.moderatorId) ?? 'Removed account',
          createdAt: l.createdAt.toISOString(),
        })),
      };
    });

  return { items, total: counts[status], counts };
}
