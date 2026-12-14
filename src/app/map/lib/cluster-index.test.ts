import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  OVERVIEW_MAX_ZOOM,
  buildOverview,
  createClusterIndex,
  decodeOverview,
  decodePoints,
  overviewClusters,
  type OverviewFile,
} from './cluster-index';
import { decodePointsBin } from './points-bin';
import type { ClusterOrPoint, PointProps, PointsFile } from './map-types';

const GEO = path.join(process.cwd(), 'public', 'geo');
const WORLD: [number, number, number, number] = [-180, -85, 180, 85];

/** What the map needs from a feature: its id and counts (positions are checked separately). */
function shape(f: ClusterOrPoint) {
  const p = f.properties;
  return 'cluster' in p && p.cluster
    ? ['c', p.cluster_id, p.totalProjects, p.totalBudget, p.redCount, p.amberCount, p.greenCount, p.doneCount]
    : ['p', (p as PointProps).i, (p as PointProps).k];
}

describe('overview.json', () => {
  it('matches what the worker builds from the committed points.bin.gz, cluster ids included', () => {
    const points = decodePointsBin(zlib.gunzipSync(fs.readFileSync(path.join(GEO, 'points.bin.gz'))));
    const overview = JSON.parse(fs.readFileSync(path.join(GEO, 'overview.json'), 'utf8')) as OverviewFile;
    expect(overview.count).toBe(points.count);

    const index = createClusterIndex();
    index.load(decodePoints(points).features);
    const zooms = decodeOverview(overview);
    expect(zooms).toHaveLength(OVERVIEW_MAX_ZOOM + 1);
    for (let z = 0; z <= OVERVIEW_MAX_ZOOM; z++) {
      const fromWorker = index.getClusters(WORLD, z) as ClusterOrPoint[];
      expect(zooms[z].map(shape), `zoom ${z}`).toEqual(fromWorker.map(shape));
      // Positions are stored to 5 decimals (about a metre).
      const drift = Math.max(
        ...fromWorker.flatMap((f, j) => f.geometry.coordinates.map((c, a) => Math.abs(c - zooms[z][j].geometry.coordinates[a]))),
      );
      expect(drift, `zoom ${z}`).toBeLessThan(1e-5);
    }
  }, 60_000);
});

describe('overview encoding', () => {
  const file: PointsFile = {
    count: 4,
    budgetUnit: 1000,
    cats: ['Roads', 'Bridges'],
    i: ['A1', 'A2', 'A3', 'B1'],
    x: [121.0, 121.0001, 121.0002, 125.5],
    y: [14.5, 14.5001, 14.5002, 7.1],
    b: [100, 200, 300, 400],
    g: [10, 100, 0, 50],
    s: [1, 0, 1, 1],
    r: [0, 0, 0, 1],
    v: [0, 0, 0, 1],
    c: [0, 0, 1, 1],
    f: [0, 0, 4, 1],
  } as unknown as PointsFile;

  it('round-trips clusters and lone pins with their counts', () => {
    const index = createClusterIndex();
    index.load(decodePoints(file).features);
    const zooms = decodeOverview(buildOverview(index, file.count, file.cats, '2026-12-14T00:00:00Z'));
    const z5 = zooms[5];
    expect(z5).toHaveLength(2);
    const cluster = z5.find((f) => 'cluster' in f.properties)!;
    expect(cluster.properties).toMatchObject({ totalProjects: 3, totalBudget: 600_000, amberCount: 1, greenCount: 1, doneCount: 1 });
    const pin = z5.find((f) => !('cluster' in f.properties))!;
    expect(pin.properties).toMatchObject({ i: 'B1', b: 400_000, c: 'Bridges', risk: 2, done: 0 });
  });

  it('picks the nearest stored zoom and keeps only features near the view', () => {
    const index = createClusterIndex();
    index.load(decodePoints(file).features);
    const zooms = decodeOverview(buildOverview(index, file.count, file.cats, '2026-12-14T00:00:00Z'));
    // Zoom 12 is past the overview: it falls back to the last stored zoom.
    expect(overviewClusters(zooms, [120, 14, 122, 15], 12)).toHaveLength(1);
    expect(overviewClusters(zooms, [125, 7, 126, 8], 5.8)).toHaveLength(1);
  });
});
