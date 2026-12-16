import type mapboxgl from 'mapbox-gl';
import { PIN_COLORS } from './map-types';
import { PIN_ICON_PREFIX, CATEGORY_KEY_EXPR, STATUS_KEY_EXPR } from './pin-icons';

/** Source ids */
export const SRC = {
  regions: 'regions-src',
  provinces: 'provinces-src',
  munis: 'munis-src',
  barangays: 'barangays-src',
  selection: 'selection-src',
  mask: 'selection-mask-src',
  nearMe: 'near-me-src',
  projects: 'projects-src',
} as const;

const EMPTY_FC = { type: 'FeatureCollection' as const, features: [] };

/** Bottom → top. Layers are always inserted in this order. */
// Clusters are HTML donut markers (see cluster-markers.ts), not map layers.
const LAYER_ORDER = [
  'province-fill',
  'selection-mask',
  'muni-lines',
  'barangay-lines',
  'province-lines',
  'region-lines',
  'selection-glow',
  'selection-line',
  'near-me-fill',
  'near-me-line',
  'pin-halo',
  'pins',
  'pin-icons',
] as const;

/** From this zoom, pins become category badges (see pin-icons.ts). */
export const ICON_MIN_ZOOM = 13;

export type LayerId = (typeof LAYER_ORDER)[number];

const PIN_COLOR: mapboxgl.ExpressionSpecification = [
  'case',
  ['==', ['get', 'risk'], 2], PIN_COLORS.red,
  ['==', ['get', 'risk'], 1], PIN_COLORS.amber,
  ['==', ['get', 'done'], 1], PIN_COLORS.done,
  PIN_COLORS.green,
];

const SELECTED: mapboxgl.ExpressionSpecification = ['boolean', ['feature-state', 'selected'], false];

const IS_ACTIVE: mapboxgl.ExpressionSpecification = [
  'any',
  ['boolean', ['feature-state', 'hover'], false],
  ['boolean', ['feature-state', 'selected'], false],
];

/** Pin size grows with budget (pesos), plus a bump when hovered/selected. */
function pinRadius(small: number[], bump: number): mapboxgl.ExpressionSpecification {
  return [
    '+',
    ['interpolate', ['linear'], ['get', 'b'], 0, small[0], 1e7, small[1], 1e8, small[2], 1e9, small[3]],
    ['case', IS_ACTIVE, bump, 0],
  ];
}

const LAYERS: Record<LayerId, mapboxgl.LayerSpecification> = {
  'province-fill': {
    id: 'province-fill',
    type: 'fill',
    source: SRC.provinces,
    maxzoom: 8,
    paint: {
      'fill-color': [
        'interpolate', ['linear'], ['coalesce', ['feature-state', 'count'], 0],
        // navy-50 → navy-200 → navy-400 → navy (design tokens)
        0, '#eef4fc',
        200, '#b3cdf0',
        1500, '#3f7be0',
        6000, '#01367d',
      ],
      'fill-opacity': ['interpolate', ['linear'], ['zoom'], 5, 0.32, 7, 0.12, 8, 0],
    },
  },
  'selection-mask': {
    id: 'selection-mask',
    type: 'fill',
    source: SRC.mask,
    // Fades everything outside the chosen area (reads on light and satellite maps)
    paint: { 'fill-color': '#0b1b33', 'fill-opacity': 0.32 },
  },
  'muni-lines': {
    id: 'muni-lines',
    type: 'line',
    source: SRC.munis,
    minzoom: 7,
    paint: {
      'line-color': '#9aa6b8',
      'line-width': ['interpolate', ['linear'], ['zoom'], 7, 0.4, 12, 1],
      'line-opacity': ['interpolate', ['linear'], ['zoom'], 7, 0, 8.5, 0.4, 11, 0.7],
    },
  },
  'barangay-lines': {
    id: 'barangay-lines',
    type: 'line',
    source: SRC.barangays,
    paint: {
      'line-color': '#b3cdf0',
      'line-width': 0.8,
      'line-opacity': 0.6,
      'line-dasharray': [2, 1.5],
    },
  },
  'province-lines': {
    id: 'province-lines',
    type: 'line',
    source: SRC.provinces,
    paint: {
      'line-color': '#7f8ea6',
      'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.5, 10, 1.2],
      'line-opacity': 0.45,
    },
  },
  'region-lines': {
    id: 'region-lines',
    type: 'line',
    source: SRC.regions,
    paint: {
      'line-color': '#5d6b82',
      'line-width': ['interpolate', ['linear'], ['zoom'], 5, 1, 10, 2],
      'line-opacity': 0.7,
    },
  },
  'selection-glow': {
    id: 'selection-glow',
    type: 'line',
    source: SRC.selection,
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    // A white casing so the blue outline reads on satellite and light maps alike
    paint: { 'line-color': '#ffffff', 'line-width': 6, 'line-opacity': 0.9 },
  },
  'selection-line': {
    id: 'selection-line',
    type: 'line',
    source: SRC.selection,
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: { 'line-color': '#1556b5', 'line-width': 2.5 },
  },
  'near-me-fill': {
    id: 'near-me-fill',
    type: 'fill',
    source: SRC.nearMe,
    paint: { 'fill-color': '#1556b5', 'fill-opacity': 0.1 },
  },
  'near-me-line': {
    id: 'near-me-line',
    type: 'line',
    source: SRC.nearMe,
    paint: { 'line-color': '#1556b5', 'line-width': 2, 'line-dasharray': [2, 2] },
  },
  'pin-halo': {
    id: 'pin-halo',
    type: 'circle',
    source: SRC.projects,
    filter: ['!', ['has', 'point_count']],
    paint: {
      'circle-color': PIN_COLOR,
      'circle-radius': [
        'interpolate', ['linear'], ['zoom'],
        8, pinRadius([7, 8, 10, 13], 3),
        12.9, pinRadius([10, 12, 14, 18], 4),
        13, ['case', IS_ACTIVE, 24, 20],
        17, ['case', IS_ACTIVE, 28, 23],
      ],
      // Only hovered/selected pins get a halo: it marks the one you're looking at
      'circle-opacity': ['case', IS_ACTIVE, 0.35, 0],
    },
  },
  pins: {
    id: 'pins',
    type: 'circle',
    source: SRC.projects,
    maxzoom: ICON_MIN_ZOOM,
    filter: ['!', ['has', 'point_count']],
    paint: {
      'circle-color': PIN_COLOR,
      'circle-radius': [
        'interpolate', ['linear'], ['zoom'],
        8, pinRadius([3.5, 4.5, 6, 8.5], 2),
        16, pinRadius([6, 7.5, 10, 14], 3),
      ],
      'circle-stroke-color': ['case', SELECTED, '#1556b5', '#ffffff'],
      'circle-stroke-width': [
        'case',
        ['boolean', ['feature-state', 'selected'], false], 3,
        ['boolean', ['feature-state', 'hover'], false], 2.5,
        1.25,
      ],
      'circle-opacity': ['case', ['==', ['get', 'done'], 1], 0.85, 1],
    },
  },
  'pin-icons': {
    id: 'pin-icons',
    type: 'symbol',
    source: SRC.projects,
    minzoom: ICON_MIN_ZOOM,
    filter: ['!', ['has', 'point_count']],
    layout: {
      'icon-image': ['concat', PIN_ICON_PREFIX, CATEGORY_KEY_EXPR, '-', STATUS_KEY_EXPR],
      // icon-size is a layout property, so it can't react to hover (feature-state);
      // the halo layer underneath carries the hover/selected emphasis instead.
      'icon-size': ['interpolate', ['linear'], ['zoom'], 13, 0.85, 17, 1.1],
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
      'symbol-sort-key': ['get', 'risk'],
    },
    paint: {
      'icon-opacity': ['case', ['==', ['get', 'done'], 1], 0.9, 1],
    },
  },
};

/**
 * Dark street map (dark mode): the paint values that change. Light lines on a
 * near-black map, the light accent for selection, and an area shading that
 * brightens with more projects instead of darkening. Satellite keeps LAYERS'
 * values: they were chosen to read on photos.
 */
const DARK_PAINT: Partial<Record<LayerId, Record<string, unknown>>> = {
  'province-fill': {
    'fill-color': [
      'interpolate', ['linear'], ['coalesce', ['feature-state', 'count'], 0],
      0, '#13284a',
      200, '#1f4a8a',
      1500, '#3f7be0',
      6000, '#8db8f5',
    ],
  },
  'selection-mask': { 'fill-color': '#000000', 'fill-opacity': 0.45 },
  'muni-lines': { 'line-color': '#6b7a93' },
  'barangay-lines': { 'line-color': '#5d86c4' },
  'province-lines': { 'line-color': '#8593ab' },
  'region-lines': { 'line-color': '#a9b6cc' },
  'selection-glow': { 'line-color': '#0b1220' },
  'selection-line': { 'line-color': '#7cb0ff' },
  'near-me-fill': { 'fill-color': '#7cb0ff', 'fill-opacity': 0.12 },
  'near-me-line': { 'line-color': '#7cb0ff' },
  pins: { 'circle-stroke-color': ['case', SELECTED, '#7cb0ff', '#0b1220'] },
};

function paintFor(id: LayerId, dark: boolean): Record<string, unknown> {
  const base = (LAYERS[id] as { paint?: Record<string, unknown> }).paint ?? {};
  return dark ? { ...base, ...DARK_PAINT[id] } : base;
}

/** Which tone each map's layers were last painted in. */
const paintedDark = new WeakMap<mapboxgl.Map, boolean>();

/** Which source each layer needs before it can be added. */
const LAYER_SOURCE: Record<LayerId, string> = Object.fromEntries(
  LAYER_ORDER.map((id) => [id, (LAYERS[id] as { source: string }).source]),
) as Record<LayerId, string>;

/** Add or update a GeoJSON source. */
export function upsertSource(
  map: mapboxgl.Map,
  id: string,
  data: GeoJSON.FeatureCollection | GeoJSON.Feature | null,
  promoteId?: string,
) {
  const existing = map.getSource(id) as mapboxgl.GeoJSONSource | undefined;
  const value = (data ?? EMPTY_FC) as GeoJSON.FeatureCollection;
  if (existing) {
    existing.setData(value);
    return;
  }
  map.addSource(id, { type: 'geojson', data: value, ...(promoteId ? { promoteId } : {}) });
}

/**
 * Adds every layer whose source exists, each in its fixed slot, painted for a
 * dark street map or not. Safe to call repeatedly; repaints layers already on
 * the map when the tone changed.
 */
export function ensureLayers(map: mapboxgl.Map, darkMap = false) {
  const repaint = paintedDark.has(map) && paintedDark.get(map) !== darkMap;
  paintedDark.set(map, darkMap);
  for (let i = 0; i < LAYER_ORDER.length; i++) {
    const id = LAYER_ORDER[i];
    if (map.getLayer(id)) {
      if (repaint) {
        const paint = paintFor(id, darkMap);
        for (const key of Object.keys(DARK_PAINT[id] ?? {})) {
          map.setPaintProperty(id, key as never, paint[key] as never);
        }
      }
      continue;
    }
    if (!map.getSource(LAYER_SOURCE[id])) continue;
    const beforeId = LAYER_ORDER.slice(i + 1).find((next) => map.getLayer(next));
    map.addLayer({ ...LAYERS[id], paint: paintFor(id, darkMap) } as mapboxgl.LayerSpecification, beforeId);
  }
}

export function emptyCollection(): GeoJSON.FeatureCollection {
  return { type: 'FeatureCollection', features: [] };
}

/** A circle polygon around a point (for the "near me" radius). */
export function circlePolygon(center: [number, number], radiusKm = 5, points = 64): GeoJSON.FeatureCollection {
  const [lng, lat] = center;
  const dx = radiusKm / (111.32 * Math.cos((lat * Math.PI) / 180));
  const dy = radiusKm / 110.574;
  const ring: [number, number][] = [];
  for (let i = 0; i < points; i++) {
    const t = (i / points) * 2 * Math.PI;
    ring.push([lng + dx * Math.cos(t), lat + dy * Math.sin(t)]);
  }
  ring.push(ring[0]);
  return {
    type: 'FeatureCollection',
    features: [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } }],
  };
}
