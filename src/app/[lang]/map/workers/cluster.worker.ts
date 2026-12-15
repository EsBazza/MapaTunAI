/// <reference lib="webworker" />
import type Supercluster from 'supercluster';
import { pointInPolygons, isInBounds, type Position, type LngLatBounds } from '@/lib/geo-bounds';
import { regionKey, normName, provinceKeys } from '../lib/boundaries';
import { createClusterIndex, decodePoints } from '../lib/cluster-index';
import { decodePointsBin, gunzipPoints } from '../lib/points-bin';
import type {
  PinFeature,
  PointProps,
  ClusterProps,
  PointsFile,
  PointsMetadata,
  WorkerFilters,
  WorkerRequest,
  WorkerResponse,
  SidebarPoint,
} from '../lib/map-types';

declare const self: DedicatedWorkerGlobalScope;

type PointFeature = PinFeature;

let unlocatedCount = 0;

let master: PointFeature[] = [];
/** Pins by their position in points.bin (k), for attaching names. */
let byK: (PointFeature | undefined)[] = [];
let nameShard = 0;
let namesBase = '';
const shardLoads = new Map<number, Promise<boolean>>();
let current: PointFeature[] = [];
let metadata: PointsMetadata | null = null;
let index: Supercluster<PointProps, ClusterProps> | null = null;

function buildIndex(features: PointFeature[]) {
  index = createClusterIndex();
  index.load(features);
}

function decode(file: PointsFile): PointFeature[] {
  const { features, placeholders } = decodePoints(file);
  unlocatedCount = placeholders;
  return features;
}

function provinceCounts(features: PointFeature[]): number[] {
  const counts = new Array(metadata?.provinces.length ?? 0).fill(0);
  for (const feat of features) {
    const v = feat.properties.v;
    if (v >= 0 && v < counts.length) counts[v]++;
  }
  return counts;
}

/** Exact name first, then the same normalizer the map borders use. */
function nameIndex(list: string[] | undefined, name: string | undefined, normalize: (s: string) => string): number {
  if (!list || !name) return -1;
  const target = name.toLowerCase().trim();
  const exact = list.findIndex((item) => item.toLowerCase().trim() === target);
  if (exact !== -1) return exact;
  const key = normalize(name);
  return key ? list.findIndex((item) => normalize(item) === key) : -1;
}

/**
 * Province indexes for a picked name. The area list still uses some older names
 * (Compostela Valley, Maguindanao), so those expand to the current provinces.
 */
function provinceIndexes(name: string | undefined): Set<number> | null {
  const list = metadata?.provinces;
  if (!list || !name) return null;
  const exact = nameIndex(list, name, normName);
  if (exact !== -1) return new Set([exact]);
  const keys = new Set(provinceKeys(name));
  const hits = list.flatMap((item, i) => (keys.has(normName(item)) ? [i] : []));
  return hits.length ? new Set(hits) : null;
}

function applyFilters(filters: WorkerFilters): number {
  const polygons: Position[][][] | undefined = filters.polygons?.length ? filters.polygons : undefined;
  const bounds: LngLatBounds | undefined = filters.bounds;
  const regionIdx = nameIndex(metadata?.regions, filters.region, regionKey);
  const provinceIdx = provinceIndexes(filters.province);

  current = master.filter((feat) => {
    const p = feat.properties;
    const [lng, lat] = feat.geometry.coordinates;

    if (filters.warningsOnly && p.risk === 0) return false;

    // A drawn area (city / barangay) wins: pins match the outline exactly.
    if (polygons) {
      if (bounds && !isInBounds(lng, lat, bounds)) return false;
      return pointInPolygons(lng, lat, polygons);
    }

    if (regionIdx !== -1 && p.r !== regionIdx) return false;
    if (provinceIdx && !provinceIdx.has(p.v)) return false;
    if (filters.category && p.c !== filters.category) return false;
    return true;
  });

  buildIndex(current);
  return current.length;
}

function toSidebarPoint(feat: PointFeature, distanceKm?: number): SidebarPoint {
  return {
    id: feat.properties.i,
    name: feat.properties.n,
    budget: feat.properties.b,
    progress: feat.properties.g,
    category: feat.properties.c,
    risk: feat.properties.risk,
    done: feat.properties.done === 1,
    coordinates: feat.geometry.coordinates as [number, number],
    distanceKm,
  };
}

async function listPoints(limit: number): Promise<{ total: number; items: SidebarPoint[] }> {
  const sorted = [...current].sort((a, b) => {
    // Problems first, then biggest budget
    if (b.properties.risk !== a.properties.risk) return b.properties.risk - a.properties.risk;
    return b.properties.b - a.properties.b;
  });
  const top = sorted.slice(0, limit);
  await ensureNames(top);
  return { total: current.length, items: top.map((f) => toSidebarPoint(f)) };
}

function haversineKm(lng1: number, lat1: number, lng2: number, lat2: number): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLng = (lng2 - lng1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(a)));
}

async function nearPoints(center: [number, number], radiusKm: number, limit: number, warningsOnly = false) {
  const [lng, lat] = center;
  const dLat = radiusKm / 110.574;
  const dLng = radiusKm / (111.32 * Math.cos((lat * Math.PI) / 180));
  const hits: { feat: PointFeature; d: number }[] = [];
  for (const feat of master) {
    if (warningsOnly && feat.properties.risk === 0) continue;
    const [x, y] = feat.geometry.coordinates;
    if (Math.abs(y - lat) > dLat || Math.abs(x - lng) > dLng) continue;
    const d = haversineKm(lng, lat, x, y);
    if (d <= radiusKm) hits.push({ feat, d });
  }
  hits.sort((a, b) => a.d - b.d);
  const top = hits.slice(0, limit);
  await ensureNames(top.map((h) => h.feat));
  return { total: hits.length, items: top.map((h) => toSidebarPoint(h.feat, h.d)) };
}

/** Older data files: every name in one names.json, loaded after the pins. */
async function loadAllNames(url: string) {
  try {
    const res = await fetch(url);
    if (!res.ok) return;
    const names = (await res.json()) as string[];
    for (const feat of master) {
      const name = names[feat.properties.k];
      if (name) feat.properties.n = name;
    }
    post({ type: 'namesReady' });
  } catch (err) {
    console.warn('Project names could not be loaded:', err);
  }
}

/** Fetches one slice of names (once) and attaches them. Resolves true when names were added. */
function loadShard(shard: number): Promise<boolean> {
  let load = shardLoads.get(shard);
  if (!load) {
    load = fetch(`${namesBase}/${shard}.json`)
      .then((res) => (res.ok ? (res.json() as Promise<string[]>) : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((names) => {
        const start = shard * nameShard;
        names.forEach((name, j) => {
          const feat = byK[start + j];
          if (feat && name) feat.properties.n = name;
        });
        return true;
      })
      .catch((err) => {
        console.warn(`Project names (slice ${shard}) could not be loaded:`, err);
        shardLoads.delete(shard); // let a later view try again
        return false;
      });
    shardLoads.set(shard, load);
  }
  return load;
}

/** Makes sure these pins have their names. With one names.json this is a no-op. */
async function ensureNames(feats: PointFeature[]): Promise<boolean> {
  if (!nameShard) return false;
  const shards = new Set<number>();
  for (const feat of feats) {
    if (!feat.properties.n) shards.add(Math.floor(feat.properties.k / nameShard));
  }
  if (!shards.size) return false;
  const results = await Promise.all([...shards].map(loadShard));
  return results.some(Boolean);
}

function post(message: WorkerResponse) {
  self.postMessage(message);
}

self.onmessage = async (e: MessageEvent<WorkerRequest>) => {
  const msg = e.data;

  switch (msg.type) {
    case 'load': {
      try {
        const t0 = performance.now();
        const res = await fetch(msg.pointsUrl);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.arrayBuffer();
        const t1 = performance.now();
        const file: PointsFile = decodePointsBin(await gunzipPoints(data));
        const t2 = performance.now();
        metadata = file.metadata;
        master = decode(file);
        byK = [];
        for (const feat of master) byK[feat.properties.k] = feat;
        nameShard = file.nameShard ?? 0;
        namesBase = msg.namesBase;
        current = master;
        const t3 = performance.now();
        buildIndex(current);
        const t4 = performance.now();
        post({
          type: 'ready',
          totalPoints: master.length,
          unlocated: (file.unpinned ?? 0) + unlocatedCount,
          metadata,
          provinceCounts: provinceCounts(master),
          timings: { fetch: t1 - t0, parse: t2 - t1, decode: t3 - t2, index: t4 - t3 },
        });
        if (!nameShard) void loadAllNames(msg.namesUrl);
      } catch (err) {
        post({ type: 'error', message: `Could not load project pins (${(err as Error).message})` });
      }
      return;
    }

    case 'getClusters': {
      const data = index ? index.getClusters(msg.bbox, Math.floor(msg.zoom)) : [];
      post({ type: 'result', id: msg.id, data });
      // Single pins on screen need their names for popups: fetch those slices, then ask for a redraw.
      const pins = data.filter((d) => !('cluster' in d.properties && d.properties.cluster)) as PointFeature[];
      if (pins.length && pins.length <= 4000) {
        const pinFeats = pins.map((p) => byK[p.properties.k]).filter((f): f is PointFeature => !!f);
        void ensureNames(pinFeats).then((added) => added && post({ type: 'namesReady' }));
      }
      return;
    }

    case 'filter': {
      const total = master.length ? applyFilters(msg.filters) : 0;
      post({ type: 'result', id: msg.id, data: total });
      return;
    }

    case 'list': {
      post({ type: 'result', id: msg.id, data: await listPoints(msg.limit) });
      return;
    }

    case 'expansionZoom': {
      // 0 = unknown: the map then zooms in two levels. Overview clusters can be tapped
      // before the index exists, and ids from an older index can be stale.
      let zoom = 0;
      try {
        if (index) zoom = index.getClusterExpansionZoom(msg.clusterId);
      } catch {
        // cluster id from a previous index
      }
      post({ type: 'result', id: msg.id, data: zoom });
      return;
    }

    case 'near': {
      post({ type: 'result', id: msg.id, data: await nearPoints(msg.center, msg.radiusKm, msg.limit, msg.warningsOnly) });
      return;
    }

    case 'findById': {
      const feat = master.find((f) => f.properties.i === msg.projectId);
      post({
        type: 'result',
        id: msg.id,
        data: feat ? (feat.geometry.coordinates as [number, number]) : null,
      });
      return;
    }
  }
};
