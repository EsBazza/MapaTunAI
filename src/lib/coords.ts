/**
 * Browser-safe coordinate helpers (no Node imports — usable from client components).
 *
 * ~33k imported projects share one placeholder point in Manila. Their GPS says
 * nothing about where the project really is.
 */
export const PLACEHOLDER_COORDS = { lat: 14.5995, lng: 120.9842 } as const;
/** Degrees: anything this close to the placeholder point counts as the placeholder. */
export const PLACEHOLDER_TOLERANCE = 0.001;

export function isPlaceholderCoords(lat: number | null | undefined, lng: number | null | undefined): boolean {
  if (lat == null || lng == null || !lat || !lng) return true;
  return (
    Math.abs(lat - PLACEHOLDER_COORDS.lat) < PLACEHOLDER_TOLERANCE &&
    Math.abs(lng - PLACEHOLDER_COORDS.lng) < PLACEHOLDER_TOLERANCE
  );
}
