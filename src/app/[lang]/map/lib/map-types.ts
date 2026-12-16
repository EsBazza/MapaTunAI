import type { Position, LngLatBounds } from '@/lib/geo-bounds';

/** Properties of one project pin inside the cluster worker. */
export interface PointProps {
  /** Contract ID */
  i: string;
  /** Index into points.bin and the name slices */
  k: number;
  /** Budget in pesos */
  b: number;
  /** Work done (0-100) */
  g: number;
  /** Status index into metadata.statusLabels (0 = Completed) */
  s: number;
  /** Region index */
  r: number;
  /** Province index */
  v: number;
  /** Category label */
  c: string;
  /** Raw flag bitmask */
  f: number;
  /** 2 = paid but little work done, 1 = delayed, 0 = no warning */
  risk: 0 | 1 | 2;
  /** 1 when completed */
  done: 0 | 1;
  /** Project name (filled in once names.json arrives) */
  n?: string;
}

export interface ClusterProps {
  totalBudget: number;
  totalProjects: number;
  flaggedCount: number;
  /** Paid but little work done */
  redCount: number;
  /** Delayed */
  amberCount: number;
  /** No warning signs in the record, still ongoing */
  greenCount: number;
  /** Completed, no warning */
  doneCount: number;
}

export type PinFeature = GeoJSON.Feature<GeoJSON.Point, PointProps>;
export type ClusterFeature = GeoJSON.Feature<
  GeoJSON.Point,
  ClusterProps & { cluster: true; cluster_id: number; point_count: number; point_count_abbreviated: string | number }
>;
export type ClusterOrPoint = ClusterFeature | PinFeature;

/** Every project saved in a province, pinned or not (from the saved location). */
export interface ProvinceTotal {
  count: number;
  /** Projects with a warning (paid but little work, delayed, never started) */
  flagged: number;
  /** Total budget in thousands of pesos */
  budgetK: number;
}

export interface PointsMetadata {
  /** Region and province names as saved in the database */
  regions: string[];
  provinces: string[];
  provinceToRegion: number[];
  statusLabels: string[];
  /** Same order as `provinces`; includes approximate projects with no exact pin */
  provinceTotals?: ProvinceTotal[];
}

/** Columnar layout written by scripts/generate-map-data.ts (exact pins only) */
export interface PointsFile {
  version: number;
  count: number;
  budgetUnit: number;
  /** Projects left out because they have no exact pin */
  unpinned?: number;
  /** Names come in slices of this many (names/<n>.json); absent in older files (one names.json). */
  nameShard?: number;
  metadata: PointsMetadata;
  cats: string[];
  i: string[];
  x: number[];
  y: number[];
  b: number[];
  g: number[];
  s: number[];
  r: number[];
  v: number[];
  f: number[];
  c: number[];
}

export interface WorkerFilters {
  region?: string;
  province?: string;
  category?: string;
  /** Only projects whose record shows a warning sign (risk above 0). */
  warningsOnly?: boolean;
  /** Polygons of the selected city/barangay; pins must fall inside */
  polygons?: Position[][][];
  bounds?: LngLatBounds;
}

/** One row in the side list (from the worker or from /api/nearby). */
export interface SidebarPoint {
  id: string;
  name?: string;
  budget: number;
  progress: number;
  category: string;
  risk: 0 | 1 | 2;
  done: boolean;
  coordinates?: [number, number];
  distanceKm?: number;
}

export type WorkerRequest =
  | { type: 'load'; pointsUrl: string; namesUrl: string; namesBase: string }
  | { type: 'getClusters'; id: number; bbox: [number, number, number, number]; zoom: number }
  | { type: 'filter'; id: number; filters: WorkerFilters }
  | { type: 'list'; id: number; limit: number }
  | { type: 'expansionZoom'; id: number; clusterId: number }
  | { type: 'findById'; id: number; projectId: string }
  | { type: 'near'; id: number; center: [number, number]; radiusKm: number; limit: number; warningsOnly?: boolean };

export interface LoadTimings {
  fetch: number;
  parse: number;
  decode: number;
  index: number;
}

export type WorkerResponse =
  | {
      type: 'ready';
      totalPoints: number;
      /** Projects left off the map because they have no real location */
      unlocated: number;
      metadata: PointsMetadata;
      provinceCounts: number[];
      /** Milliseconds spent on each loading step inside the worker. */
      timings: LoadTimings;
    }
  | { type: 'namesReady' }
  | { type: 'error'; message: string }
  | { type: 'result'; id: number; data: unknown };

/** Plain-language labels shared by the popup, sidebar and legend. */
export const RISK_LABELS = {
  red: 'Paid but little work done',
  // Amber = slow progress, past deadline, or not started 90+ days after its start date.
  amber: 'Slow or not started',
  green: 'No warning signs in the record',
  done: 'Completed',
} as const;

/**
 * Mirrors the risk tokens in globals.css (Mapbox paint can't read CSS variables):
 * red = --color-risk-critical, amber = --color-risk-elevated, green = --color-risk-low,
 * done = --color-ink-subtle. Always shown with a text label, never colour alone.
 */
export const PIN_COLORS = {
  red: '#dc2626',
  amber: '#d97706',
  green: '#0f9d6b',
  done: '#627089',
} as const;

export type RiskLabels = Record<keyof typeof RISK_LABELS, string>;

/** labels: the page language's wording (dictionary map.risk); English by default. */
export function riskLabel(risk: 0 | 1 | 2, done: boolean, labels: RiskLabels = RISK_LABELS): { text: string; color: string } {
  if (risk === 2) return { text: labels.red, color: PIN_COLORS.red };
  if (risk === 1) return { text: labels.amber, color: PIN_COLORS.amber };
  if (done) return { text: labels.done, color: PIN_COLORS.done };
  return { text: labels.green, color: PIN_COLORS.green };
}
