import Supercluster from 'supercluster';
import type { ClusterFeature, ClusterOrPoint, ClusterProps, PinFeature, PointProps, PointsFile } from './map-types';

/**
 * One definition of how pins cluster, shared by the map's worker and by
 * scripts/generate-map-data.ts. The overview file is built with it at publish
 * time, so its cluster ids match the ones the worker computes later.
 */

// f bitmask from the data generator
export const FLAG_OVERPAID = 1;
export const FLAG_STALLED = 2;
export const FLAG_NEVER_STARTED = 4;
export const FLAG_OVERDUE = 8;
// 16 = payment pending: informational only, never colours a pin

export function riskFromFlags(f: number): 0 | 1 | 2 {
  if (f & FLAG_OVERPAID) return 2;
  if (f & (FLAG_STALLED | FLAG_NEVER_STARTED | FLAG_OVERDUE)) return 1;
  return 0;
}

/**
 * Projects without a real location were geocoded to this point in Manila.
 * points.bin holds exact pins only; this guard stays for older files.
 */
const PLACEHOLDER_LNG = 120.9842;
const PLACEHOLDER_LAT = 14.5995;

/** points.bin columns to pin features, in file order (k). */
export function decodePoints(file: PointsFile): { features: PinFeature[]; placeholders: number } {
  const features: PinFeature[] = [];
  const unit = file.budgetUnit || 1000;
  let placeholders = 0;
  for (let k = 0; k < file.count; k++) {
    if (file.x[k] === PLACEHOLDER_LNG && file.y[k] === PLACEHOLDER_LAT) {
      placeholders++;
      continue;
    }
    const f = file.f[k] || 0;
    const s = file.s[k];
    features.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [file.x[k], file.y[k]] },
      properties: {
        i: file.i[k],
        k,
        b: (file.b[k] || 0) * unit,
        g: file.g[k] || 0,
        s,
        r: file.r[k],
        v: file.v[k],
        c: file.cats[file.c[k]] ?? 'Other',
        f,
        risk: riskFromFlags(f),
        done: s === 0 ? 1 : 0,
      },
    });
  }
  return { features, placeholders };
}

export function createClusterIndex(): Supercluster<PointProps, ClusterProps> {
  return new Supercluster<PointProps, ClusterProps>({
    radius: 48,
    maxZoom: 15,
    minZoom: 0,
    minPoints: 2,
    map: (p) => ({
      totalBudget: p.b,
      totalProjects: 1,
      flaggedCount: p.risk > 0 ? 1 : 0,
      redCount: p.risk === 2 ? 1 : 0,
      amberCount: p.risk === 1 ? 1 : 0,
      greenCount: p.risk === 0 && p.done === 0 ? 1 : 0,
      doneCount: p.risk === 0 && p.done === 1 ? 1 : 0,
    }),
    reduce: (acc, p) => {
      acc.totalBudget += p.totalBudget;
      acc.totalProjects += p.totalProjects;
      acc.flaggedCount += p.flaggedCount;
      acc.redCount += p.redCount;
      acc.amberCount += p.amberCount;
      acc.greenCount += p.greenCount;
      acc.doneCount += p.doneCount;
    },
  });
}

// ── Overview: the clusters for the zoomed-out views, drawn before the worker is ready ──

/** Zoom levels 0 to this one are in overview.json (the map opens at 5.8). */
export const OVERVIEW_MAX_ZOOM = 8;
const WHOLE_WORLD: [number, number, number, number] = [-180, -85, 180, 85];

/** [lng, lat, clusterId, projects, budget, flagged, red, amber, green, done] */
type ClusterRow = [number, number, number, number, number, number, number, number, number, number];
/** [lng, lat, -1, k, id, budget, progress, status, region, province, category index, flags] */
type PointRow = [number, number, -1, number, string, number, number, number, number, number, number, number];

export interface OverviewFile {
  version: 1;
  generatedAt: string;
  /** Pins on the map, as in points.bin */
  count: number;
  maxZoom: number;
  cats: string[];
  /** zooms[z] holds every cluster and lone pin at zoom z */
  zooms: (ClusterRow | PointRow)[][];
}

const round5 = (n: number) => Math.round(n * 1e5) / 1e5;

/** Builds overview.json from a loaded index. */
export function buildOverview(
  index: Supercluster<PointProps, ClusterProps>,
  count: number,
  cats: string[],
  generatedAt: string,
): OverviewFile {
  const catIndex = new Map(cats.map((c, i) => [c, i]));
  const zooms: OverviewFile['zooms'] = [];
  for (let z = 0; z <= OVERVIEW_MAX_ZOOM; z++) {
    zooms.push(
      (index.getClusters(WHOLE_WORLD, z) as ClusterOrPoint[]).map((f) => {
        const [lng, lat] = f.geometry.coordinates;
        const p = f.properties;
        if ('cluster' in p && p.cluster) {
          return [round5(lng), round5(lat), p.cluster_id, p.totalProjects, p.totalBudget, p.flaggedCount, p.redCount, p.amberCount, p.greenCount, p.doneCount];
        }
        const q = p as PointProps;
        return [round5(lng), round5(lat), -1, q.k, q.i, q.b, q.g, q.s, q.r, q.v, catIndex.get(q.c) ?? -1, q.f];
      }),
    );
  }
  return { version: 1, generatedAt, count, maxZoom: OVERVIEW_MAX_ZOOM, cats, zooms };
}

function abbreviate(n: number): string | number {
  return n >= 10000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${Math.round(n / 100) / 10}k` : n;
}

/** Turns overview.json back into the features the worker would return, per zoom. */
export function decodeOverview(file: OverviewFile): ClusterOrPoint[][] {
  return file.zooms.map((rows) =>
    rows.map((row): ClusterOrPoint => {
      const coordinates: [number, number] = [row[0], row[1]];
      if (row[2] !== -1) {
        const [, , id, projects, budget, flagged, red, amber, green, done] = row as ClusterRow;
        const feature: ClusterFeature = {
          type: 'Feature',
          id,
          geometry: { type: 'Point', coordinates },
          properties: {
            cluster: true,
            cluster_id: id,
            point_count: projects,
            point_count_abbreviated: abbreviate(projects),
            totalProjects: projects,
            totalBudget: budget,
            flaggedCount: flagged,
            redCount: red,
            amberCount: amber,
            greenCount: green,
            doneCount: done,
          },
        };
        return feature;
      }
      const [, , , k, i, b, g, s, r, v, c, f] = row as PointRow;
      const risk = riskFromFlags(f);
      const pin: PinFeature = {
        type: 'Feature',
        geometry: { type: 'Point', coordinates },
        properties: { i, k, b, g, s, r, v, c: file.cats[c] ?? 'Other', f, risk, done: s === 0 ? 1 : 0 },
      };
      return pin;
    }),
  );
}

/** Overview features for a view: the nearest stored zoom, inside the box (with a margin). */
export function overviewClusters(
  zooms: ClusterOrPoint[][],
  bbox: [number, number, number, number],
  zoom: number,
): ClusterOrPoint[] {
  const z = Math.max(0, Math.min(Math.floor(zoom), zooms.length - 1));
  const [w, s, e, n] = bbox;
  const padX = (e - w) * 0.1;
  const padY = (n - s) * 0.1;
  return zooms[z].filter((f) => {
    const [x, y] = f.geometry.coordinates;
    return x >= w - padX && x <= e + padX && y >= s - padY && y <= n + padY;
  });
}
