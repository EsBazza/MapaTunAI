import type { Prisma } from '@prisma/client';
import { distanceBand, type DistanceBand } from './constants';

/**
 * Fields that may leave the server. Deliberately excludes reporterId, userLat,
 * userLng, AI flags, moderation fields and photo pathnames/EXIF.
 */
export const PUBLIC_REPORT_SELECT = {
  id: true,
  kind: true,
  issueTypes: true,
  rating: true,
  progressEstimate: true,
  workersSeen: true,
  comment: true,
  distanceKm: true, // converted to a band below, never sent as-is
  verification: true,
  aiSeverity: true,
  previousReportId: true,
  corroborationCount: true,
  legacyCorroborations: true,
  publishedAt: true,
  createdAt: true,
  photos: { select: { position: true, width: true, height: true }, orderBy: { position: 'asc' } },
} satisfies Prisma.CitizenReportSelect;

type Row = Prisma.CitizenReportGetPayload<{ select: typeof PUBLIC_REPORT_SELECT }>;

export interface PublicReport {
  id: string;
  kind: Row['kind'];
  issueTypes: string[];
  rating: number | null;
  progressEstimate: number | null;
  workersSeen: boolean | null;
  comment: string;
  distance: DistanceBand | null;
  verified: boolean;
  severity: string | null;
  previousReportId: string | null;
  witnesses: number;
  createdAt: string;
  photos: Array<{ url: string; width: number; height: number }>;
}

export function toPublicReport(r: Row): PublicReport {
  return {
    id: r.id,
    kind: r.kind,
    issueTypes: r.issueTypes,
    rating: r.rating,
    progressEstimate: r.progressEstimate,
    workersSeen: r.workersSeen,
    comment: r.comment,
    distance: distanceBand(r.distanceKm),
    verified: r.verification !== 'LEGACY_UNVERIFIED',
    severity: r.kind === 'PROBLEM' ? r.aiSeverity : null,
    previousReportId: r.previousReportId,
    witnesses: r.corroborationCount + r.legacyCorroborations,
    createdAt: (r.publishedAt ?? r.createdAt).toISOString(),
    photos: r.photos.map((p) => ({
      url: `/api/photos/${encodeURIComponent(r.id)}/${p.position}`,
      width: p.width,
      height: p.height,
    })),
  };
}

/** Published, verified reports that feed the risk score. */
export const RISK_REPORT_QUERY = {
  where: { status: 'PUBLISHED', verification: { in: ['VERIFIED', 'LEGACY_VERIFIED'] } },
  select: { kind: true, rating: true, aiSeverity: true },
  take: 200,
} satisfies Prisma.Project$citizenReportsArgs;
