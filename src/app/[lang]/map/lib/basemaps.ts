import { version as MAPBOX_VERSION } from 'mapbox-gl/package.json';

export const BASEMAP_STYLES: Record<string, string> = {
  streets: 'mapbox://styles/mapbox/streets-v12',
  satellite: 'mapbox://styles/mapbox/satellite-streets-v12',
  terrain: 'mapbox://styles/mapbox/outdoors-v12',
};

/**
 * The URL mapbox-gl fetches for the default style, so the page can preload it
 * while the map's script is still downloading. It must match mapbox-gl's own
 * request exactly (including the sdk version) or the preload is wasted.
 */
export function defaultStylePreloadUrl(token: string): string {
  const path = BASEMAP_STYLES.streets.replace('mapbox://styles/', '');
  return `https://api.mapbox.com/styles/v1/${path}?sdk=js-${MAPBOX_VERSION}&access_token=${encodeURIComponent(token)}`;
}
