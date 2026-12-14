/**
 * Turns one row of DPWH's project list (api.transparency.dpwh.gov.ph/projects)
 * into the fields MapaTunAI stores. Pure: no database, no network.
 *
 * Only DPWH-owned fields are produced. Citizen data (reports, ratings), AI output,
 * the resolved location and flags are worked out elsewhere and never come from here.
 */
import { normalizeStatus } from '@/lib/status';
import { PLACEHOLDER_COORDS } from '@/lib/coords';

/** One row as DPWH sends it (checked 2026-12-14). */
export interface DpwhListItem {
  contractId?: string | null;
  description?: string | null;
  category?: string | null;
  componentCategories?: string | null;
  status?: string | null;
  budget?: number | string | null;
  amountPaid?: number | string | null;
  progress?: number | string | null;
  location?: { province?: string | null; region?: string | null } | null;
  contractor?: string | null;
  startDate?: string | null;
  completionDate?: string | null;
  infraYear?: string | number | null;
  programName?: string | null;
  sourceOfFunds?: string | null;
  isLive?: boolean | null;
  livestreamUrl?: string | null;
  latitude?: number | string | null;
  longitude?: number | string | null;
  hasSatelliteImage?: boolean | null;
}

export interface NormalizedProject {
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
  /** DPWH's implementing office, e.g. "Pangasinan 3rd DEO". */
  implementingOffice: string | null;
  /** The region text DPWH gives with the office, e.g. "Region I". */
  regionText: string | null;
  infraYear: string | null;
  programName: string | null;
  sourceOfFunds: string | null;
  isLive: boolean;
  livestreamUrl: string | null;
  /** Real coordinates, or the shared placeholder point when DPWH gives none (see src/lib/coords.ts). */
  gpsLat: number;
  gpsLng: number;
  hasSatelliteImage: boolean;
}

export type NormalizeResult = { ok: true; project: NormalizedProject } | { ok: false; reason: string };

/** DPWH contract ids look like 24CD0103, 18Z00004 or P00123456. */
const CONTRACT_ID_RE = /^[A-Z0-9][A-Z0-9-]{3,24}$/;

function num(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
}

function text(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const t = v.replace(/\s+/g, ' ').trim();
  return t ? t : null;
}

/** "2024-03-18" (or a full ISO time) → a UTC date. Anything else → null. */
export function parseDpwhDate(v: unknown): Date | null {
  const t = text(v);
  if (!t) return null;
  const d = /^\d{4}-\d{2}-\d{2}$/.test(t) ? new Date(`${t}T00:00:00Z`) : new Date(t);
  if (Number.isNaN(d.getTime())) return null;
  const year = d.getUTCFullYear();
  // DPWH's records start in the 1990s; anything outside this range is a typo.
  if (year < 1990 || year > 2100) return null;
  return d;
}

function coordinate(v: unknown, min: number, max: number): number | null {
  const n = num(v);
  return n !== null && n !== 0 && n >= min && n <= max ? n : null;
}

export function normalizeDpwhItem(item: DpwhListItem): NormalizeResult {
  const id = text(item.contractId)?.toUpperCase();
  if (!id || !CONTRACT_ID_RE.test(id)) return { ok: false, reason: 'bad contract id' };

  const budget = num(item.budget);
  if (budget === null || budget < 0) return { ok: false, reason: 'bad budget' };

  // The Philippines sits inside about 4–22°N, 116–127°E.
  const lat = coordinate(item.latitude, 4, 22);
  const lng = coordinate(item.longitude, 116, 127.5);
  const pinned = lat !== null && lng !== null;

  const progress = num(item.progress) ?? 0;
  const paid = num(item.amountPaid) ?? 0;
  const year = item.infraYear === null || item.infraYear === undefined ? null : text(String(item.infraYear));

  return {
    ok: true,
    project: {
      id,
      name: text(item.description) ?? 'DPWH project',
      category: text(item.category) ?? text(item.componentCategories) ?? 'Other',
      status: normalizeStatus(text(item.status)),
      budgetPHP: budget,
      amountPaid: Math.max(0, paid),
      progress: Math.min(100, Math.max(0, progress)),
      startDate: parseDpwhDate(item.startDate),
      completionDate: parseDpwhDate(item.completionDate),
      contractorRaw: text(item.contractor) ?? 'Unassigned Contractor',
      implementingOffice: text(item.location?.province),
      regionText: text(item.location?.region),
      infraYear: year,
      programName: text(item.programName),
      sourceOfFunds: text(item.sourceOfFunds),
      isLive: item.isLive === true,
      livestreamUrl: text(item.livestreamUrl),
      gpsLat: pinned ? lat : PLACEHOLDER_COORDS.lat,
      gpsLng: pinned ? lng : PLACEHOLDER_COORDS.lng,
      hasSatelliteImage: item.hasSatelliteImage === true,
    },
  };
}

/** Fields whose change is worth a history snapshot. */
export const TRACKED_FIELDS = ['status', 'progress', 'amountPaid', 'budgetPHP', 'startDate', 'completionDate'] as const;
export type TrackedField = (typeof TRACKED_FIELDS)[number];

/** Every stored field that comes from DPWH, in a fixed order. */
export const COMPARED_FIELDS = [
  'name', 'category', ...TRACKED_FIELDS, 'contractorRaw', 'implementingOffice', 'gpsLat', 'gpsLng',
  'infraYear', 'programName', 'sourceOfFunds', 'isLive', 'livestreamUrl', 'hasSatelliteImage',
] as const satisfies ReadonlyArray<keyof NormalizedProject>;
type ComparedField = (typeof COMPARED_FIELDS)[number];
type Comparable = Pick<NormalizedProject, ComparedField>;

function same(a: unknown, b: unknown): boolean {
  if (a instanceof Date || b instanceof Date) {
    const ta = a ? new Date(a as Date).getTime() : null;
    const tb = b ? new Date(b as Date).getTime() : null;
    return ta === tb;
  }
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) < 1e-6;
  return (a ?? null) === (b ?? null);
}

/** Which stored fields differ from the incoming record, and whether any tracked one did. */
export function diffProject(stored: Comparable, incoming: Comparable): { changed: ComparedField[]; tracked: TrackedField[] } {
  const changed: ComparedField[] = COMPARED_FIELDS.filter((k) => !same(stored[k], incoming[k]));
  const tracked = TRACKED_FIELDS.filter((k) => changed.includes(k));
  return { changed, tracked };
}
