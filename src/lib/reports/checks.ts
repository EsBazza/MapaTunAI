import { calculateHaversineDistance, MAX_REVIEW_RADIUS_KM } from '@/lib/geo';
import type { ReportFlag } from './triage';

/** Photos taken longer ago than this are flagged: they may not show the site today. */
export const PHOTO_MAX_AGE_DAYS = 180;

export interface PhotoFacts {
  exifLat: number | null;
  exifLng: number | null;
  exifTakenAt: Date | null;
}

/**
 * Our own checks on the photos (no AI): the same image on another report,
 * camera GPS far from the project, or a photo taken long ago. Missing EXIF is
 * normal (many apps strip it) and is not flagged.
 */
export function photoFlags(args: {
  photos: PhotoFacts[];
  projectLat: number;
  projectLng: number;
  reusedElsewhere: boolean;
  now?: Date;
}): ReportFlag[] {
  const flags = new Set<ReportFlag>();
  const now = args.now ?? new Date();
  if (args.reusedElsewhere) flags.add('photo_reused');
  for (const p of args.photos) {
    if (p.exifLat != null && p.exifLng != null) {
      const km = calculateHaversineDistance(p.exifLat, p.exifLng, args.projectLat, args.projectLng);
      if (km > MAX_REVIEW_RADIUS_KM) flags.add('photo_location_mismatch');
    }
    if (p.exifTakenAt && now.getTime() - p.exifTakenAt.getTime() > PHOTO_MAX_AGE_DAYS * 86_400_000) {
      flags.add('photo_old');
    }
  }
  return [...flags];
}
