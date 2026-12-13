/**
 * How a project's saved location is shown. Browser-safe (no Prisma or fs).
 * The saved columns come from src/lib/location/resolve.ts.
 */

export type LocationQualityName = 'GPS' | 'GPS_NEAR' | 'RECORD' | 'OFFICE' | 'NAME' | 'REGION_ONLY' | 'UNKNOWN' | 'MANUAL';

export const UNCONFIRMED_LOCATION = 'Location not confirmed';

export interface ProjectLocation {
  province: string | null;
  region: string | null;
  quality: LocationQualityName;
  /** The coordinates are a real pin: map, satellite, near-me and the report geofence may use them. */
  exactPin: boolean;
  /** The province is known but not from a pin (shown as "approximate"). */
  approximate: boolean;
  /** One line for people, e.g. "Batangas", "Batangas · approximate", "Location not confirmed". */
  label: string;
}

/** Prisma select for the fields projectLocation() needs. */
export const LOCATION_SELECT = {
  locationQuality: true,
  resolvedProvince: { select: { id: true, name: true } },
  resolvedRegion: { select: { id: true, name: true } },
} as const;

export interface LocatedProject {
  locationQuality?: LocationQualityName | null;
  resolvedProvince?: { name: string } | null;
  resolvedRegion?: { name: string } | null;
}

export const isExactPinQuality = (q: LocationQualityName | null | undefined) => q === 'GPS' || q === 'GPS_NEAR' || q === 'MANUAL';

/** "Region IV-A (CALABARZON)" → "CALABARZON"; "MIMAROPA Region" stays. */
export function shortRegion(region: string | null | undefined): string {
  if (!region) return '';
  const inner = /\(([^)]+)\)\s*$/.exec(region)?.[1];
  return inner ?? region;
}

export function projectLocation(p: LocatedProject): ProjectLocation {
  const quality = p.locationQuality ?? 'UNKNOWN';
  const province = p.resolvedProvince?.name ?? null;
  const region = p.resolvedRegion?.name ?? null;
  const exactPin = isExactPinQuality(quality);
  const approximate = !exactPin && province != null;

  let label: string;
  if (province) label = approximate ? `${province} · approximate` : province;
  else if (region) label = `${shortRegion(region)} · province not confirmed`;
  else label = UNCONFIRMED_LOCATION;

  return { province, region, quality, exactPin, approximate, label };
}

/** One sentence on where a non-exact location comes from; null for exact pins. */
export function locationNote(quality: LocationQualityName | null | undefined): string | null {
  switch (quality ?? 'UNKNOWN') {
    case 'RECORD':
      return 'No exact pin yet. The province comes from the DPWH record.';
    case 'OFFICE':
      return 'No exact pin yet. The province comes from the DPWH office that runs this project.';
    case 'NAME':
      return 'No exact pin yet. The province is named in the project title.';
    case 'REGION_ONLY':
      return 'No exact pin yet. Only the region is known, from the DPWH office that runs this project.';
    case 'UNKNOWN':
      return "We don't know where this project is yet.";
    default:
      return null;
  }
}

/**
 * The legacy `province` object the pages read, filled from the saved location
 * (never from the unreliable record province).
 */
export function legacyProvince(p: LocatedProject & { resolvedProvince?: { id?: string; name: string } | null; resolvedRegion?: { id?: string; name: string } | null }) {
  return {
    id: p.resolvedProvince?.id ?? '',
    name: p.resolvedProvince?.name ?? (p.resolvedRegion ? '' : UNCONFIRMED_LOCATION),
    region: { id: p.resolvedRegion?.id ?? '', name: p.resolvedRegion?.name ?? '' },
  };
}
