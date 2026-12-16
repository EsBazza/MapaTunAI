import { version as MAPBOX_VERSION } from 'mapbox-gl/package.json';

export const BASEMAP_STYLES: Record<string, string> = {
  streets: 'mapbox://styles/mapbox/streets-v12',
  satellite: 'mapbox://styles/mapbox/satellite-streets-v12',
  terrain: 'mapbox://styles/mapbox/outdoors-v12',
};

/** Dark mode: the street map becomes Mapbox's dark map. Satellite is dark already; terrain has no dark version. */
const DARK_STYLES: Record<string, string> = {
  streets: 'mapbox://styles/mapbox/dark-v11',
};

/** The style for a basemap in the current theme. */
export function basemapStyle(basemap: string, dark: boolean): string {
  return (dark && DARK_STYLES[basemap]) || BASEMAP_STYLES[basemap] || BASEMAP_STYLES.streets;
}

/** True when that style is a dark vector map, so overlays switch to their dark colours. */
export function isDarkMap(basemap: string, dark: boolean): boolean {
  return dark && basemap in DARK_STYLES;
}

/**
 * The URL mapbox-gl fetches for the default style, so the page can preload it
 * while the map's script is still downloading. It must match mapbox-gl's own
 * request exactly (including the sdk version) or the preload is wasted.
 */
export function defaultStylePreloadUrl(token: string, dark = false): string {
  const path = basemapStyle('streets', dark).replace('mapbox://styles/', '');
  return `https://api.mapbox.com/styles/v1/${path}?sdk=js-${MAPBOX_VERSION}&access_token=${encodeURIComponent(token)}`;
}
