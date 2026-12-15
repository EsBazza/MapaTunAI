// Shared by the browser and the server: no server-only imports here.

export const PROBLEM_ISSUES = ['NO_WORK', 'ABANDONED', 'POOR_QUALITY', 'UNSAFE', 'INCOMPLETE', 'OTHER'] as const;
export const CHECK_ISSUES = ['FINISHED_OK', 'WORK_ONGOING', 'INCOMPLETE', 'POOR_QUALITY', 'OTHER'] as const;
export const ISSUE_TYPES = [...new Set([...PROBLEM_ISSUES, ...CHECK_ISSUES])] as readonly IssueType[];
export type IssueType = (typeof PROBLEM_ISSUES)[number] | (typeof CHECK_ISSUES)[number];

export const ISSUE_LABELS: Record<IssueType, { en: string; fil: string }> = {
  NO_WORK: { en: 'No work happening', fil: 'Walang trabaho' },
  ABANDONED: { en: 'Looks abandoned', fil: 'Mukhang iniwan' },
  POOR_QUALITY: { en: 'Poor quality', fil: 'Mababang kalidad' },
  UNSAFE: { en: 'Unsafe', fil: 'Delikado' },
  INCOMPLETE: { en: 'Not finished', fil: 'Hindi tapos' },
  FINISHED_OK: { en: 'Finished and OK', fil: 'Tapos at maayos' },
  WORK_ONGOING: { en: 'Work is ongoing', fil: 'May ginagawa' },
  OTHER: { en: 'Something else', fil: 'Iba pa' },
};

export const MIN_PHOTOS = 1;
export const MAX_PHOTOS = 4;
export const MAX_PHOTO_BYTES = 15 * 1024 * 1024;
export const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const COMMENT_MIN = 10;
export const COMMENT_MAX = 2000;
/** A reporter can file a follow-up on the same project after this many days. */
export const FOLLOW_UP_COOLDOWN_DAYS = 14;

/** Public distance bands: the exact distance would help locate the reporter. */
export type DistanceBand = 'under_1km' | '1_to_5km' | '5_to_15km';
export function distanceBand(km: number | null | undefined): DistanceBand | null {
  if (km == null || !Number.isFinite(km)) return null;
  if (km < 1) return 'under_1km';
  if (km < 5) return '1_to_5km';
  return '5_to_15km';
}

/** Where a browser upload must go: originals/{projectId}/{reporterId}/{uuid}.{ext} */
export function originalPhotoPathname(projectId: string, reporterId: string, uuid: string, ext: string): string {
  return `originals/${projectId}/${reporterId}/${uuid}.${ext}`;
}

const ORIGINAL_RE =
  /^originals\/([A-Za-z0-9-]{3,32})\/([A-Za-z0-9_-]{8,40})\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/;

/** Parses a report photo's upload pathname; null unless it has exactly our shape. */
export function parseOriginalPathname(pathname: string): { projectId: string; reporterId: string; ext: string } | null {
  const m = ORIGINAL_RE.exec(pathname);
  return m ? { projectId: m[1], reporterId: m[2], ext: m[3] } : null;
}

/** Where a "help find this project" photo goes: proposals/{projectId}/{reporterId}/{uuid}.{ext} */
export function locationPhotoPathname(projectId: string, reporterId: string, uuid: string, ext: string): string {
  return `proposals/${projectId}/${reporterId}/${uuid}.${ext}`;
}

export type UploadKind = 'report' | 'location';

/** Either kind of upload pathname; null unless it has exactly one of our shapes. */
export function parseUploadPathname(
  pathname: string
): { kind: UploadKind; projectId: string; reporterId: string; ext: string } | null {
  const report = parseOriginalPathname(pathname);
  if (report) return { kind: 'report', ...report };
  const location = pathname.startsWith('proposals/') ? parseOriginalPathname(`originals/${pathname.slice('proposals/'.length)}`) : null;
  return location ? { kind: 'location', ...location } : null;
}
