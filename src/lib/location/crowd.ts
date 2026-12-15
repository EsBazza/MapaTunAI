/**
 * Crowd-fixed locations: verified visitors stand at a project that has no
 * exact pin and send their GPS spot. When enough different visitors agree,
 * the pin moves there automatically (no moderator; see the no-admin decision).
 *
 * The rule:
 *  - 2 different verified visitors whose spots are all within 150 m of each
 *    other fix the pin at the middle of their spots;
 *  - the point must lie inside the area the records give for the project
 *    (its province, or its region when only the region is known);
 *  - once fixed, a group of 3 or more elsewhere that is larger than the group
 *    behind the fix replaces it; a larger group at the same place refines it.
 *
 * Pure: the area test comes in as a function. The checks on each visitor and
 * photo (verified for 24 h, 3 a day, GPS accuracy, fresh unique photo) are
 * here too, so the route and the tests share them.
 */

/** Visitors' spots must all be this close to each other to count as one place. */
export const CROWD_RADIUS_M = 150;
/** How many different visitors fix a pin. */
export const MIN_PEOPLE = 2;
/** A group this size or larger can replace an existing fix elsewhere. */
export const REPLACE_MIN_PEOPLE = 3;
/** The phone's own estimate of its GPS error must be at most this. */
export const MAX_ACCURACY_M = 50;
/** A reporter's first SMS verification must be at least this old. */
export const MIN_REPORTER_AGE_HOURS = 24;
/** Proposals one reporter can send in 24 hours (and only one per project, ever). */
export const DAILY_PROPOSALS = 3;
/** A photo whose camera time is older than this was not taken on this visit. */
export const PHOTO_MAX_AGE_HOURS = 24;

const HOUR_MS = 3_600_000;

export interface Spot {
  id: string;
  reporterId: string;
  lat: number;
  lng: number;
}

export interface Cluster {
  members: Spot[];
  lat: number;
  lng: number;
}

export interface CurrentFix {
  lat: number;
  lng: number;
  people: number;
}

/** Great-circle distance in metres. */
export function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function centre(members: Spot[]): { lat: number; lng: number } {
  const lat = members.reduce((s, m) => s + m.lat, 0) / members.length;
  const lng = members.reduce((s, m) => s + m.lng, 0) / members.length;
  return { lat, lng };
}

function spread(members: Spot[]): number {
  const c = centre(members);
  return members.reduce((s, m) => s + distanceM(m, c), 0) / members.length;
}

/**
 * The largest group of different reporters whose spots are all within
 * CROWD_RADIUS_M of each other. Ties go to the tighter group, then to the
 * group with the earlier spots (input order). Null when no group reaches
 * MIN_PEOPLE.
 */
export function findBestCluster(spots: Spot[]): Cluster | null {
  // One spot per reporter: the first one given.
  const seen = new Set<string>();
  const unique = spots.filter((s) => (seen.has(s.reporterId) ? false : (seen.add(s.reporterId), true)));

  let best: Spot[] | null = null;
  for (const seed of unique) {
    const near = unique
      .filter((s) => s !== seed && distanceM(seed, s) <= CROWD_RADIUS_M)
      .sort((a, b) => distanceM(seed, a) - distanceM(seed, b));
    const group = [seed];
    for (const s of near) {
      if (group.every((g) => distanceM(g, s) <= CROWD_RADIUS_M)) group.push(s);
    }
    if (
      !best ||
      group.length > best.length ||
      (group.length === best.length && spread(group) < spread(best) - 1e-9)
    ) {
      best = group;
    }
  }
  if (!best || best.length < MIN_PEOPLE) return null;
  return { members: best, ...centre(best) };
}

export type CrowdDecision =
  | { action: 'none'; reason: 'not_enough_people' | 'outside_area' | 'fix_stands' }
  /** No fix yet: set the pin. */
  | { action: 'fix'; cluster: Cluster }
  /** A larger group at the same place as the current fix. */
  | { action: 'refine'; cluster: Cluster }
  /** A larger group (≥ REPLACE_MIN_PEOPLE) elsewhere replaces the current fix. */
  | { action: 'replace'; cluster: Cluster };

/**
 * What the active spots mean for the project's pin.
 * `inArea` says whether a point lies inside the project's recorded area.
 */
export function decideCrowdFix(args: {
  spots: Spot[];
  current: CurrentFix | null;
  inArea: (lat: number, lng: number) => boolean;
}): CrowdDecision {
  const cluster = findBestCluster(args.spots);
  if (!cluster) return { action: 'none', reason: 'not_enough_people' };
  if (!args.inArea(cluster.lat, cluster.lng)) return { action: 'none', reason: 'outside_area' };

  const { current } = args;
  if (!current) return { action: 'fix', cluster };
  const people = cluster.members.length;
  if (people <= current.people) return { action: 'none', reason: 'fix_stands' };
  if (distanceM(cluster, current) <= CROWD_RADIUS_M) return { action: 'refine', cluster };
  if (people >= REPLACE_MIN_PEOPLE) return { action: 'replace', cluster };
  return { action: 'none', reason: 'fix_stands' };
}

export type ProposalRefusal =
  | 'too_new' // first verified less than MIN_REPORTER_AGE_HOURS ago
  | 'daily_limit'
  | 'already_proposed'
  | 'inaccurate'
  | 'photo_reused'
  | 'photo_old'
  | 'outside_area';

/** The checks on the visitor and their spot, before the photo is processed. Null means go on. */
export function visitorRefusal(args: {
  reporterCreatedAt: Date;
  proposalsLast24h: number;
  alreadyProposed: boolean;
  accuracyM: number;
  inArea: boolean;
  now?: Date;
}): ProposalRefusal | null {
  const now = (args.now ?? new Date()).getTime();
  if (now - args.reporterCreatedAt.getTime() < MIN_REPORTER_AGE_HOURS * HOUR_MS) return 'too_new';
  if (args.alreadyProposed) return 'already_proposed';
  if (args.proposalsLast24h >= DAILY_PROPOSALS) return 'daily_limit';
  if (!(args.accuracyM > 0 && args.accuracyM <= MAX_ACCURACY_M)) return 'inaccurate';
  if (!args.inArea) return 'outside_area';
  return null;
}

/** The checks on the processed photo. Null means it may be saved. */
export function photoRefusal(args: { photoReused: boolean; photoTakenAt: Date | null; now?: Date }): ProposalRefusal | null {
  const now = (args.now ?? new Date()).getTime();
  if (args.photoReused) return 'photo_reused';
  // Many apps strip the camera time; a missing time is allowed.
  if (args.photoTakenAt && now - args.photoTakenAt.getTime() > PHOTO_MAX_AGE_HOURS * HOUR_MS) return 'photo_old';
  return null;
}
