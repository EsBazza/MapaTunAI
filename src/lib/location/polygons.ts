/**
 * Point-in-area lookup over GeoJSON polygons (provinces, cities), with a grid
 * index so 250k lookups stay fast. Holes are respected, and a point outside
 * every polygon returns null: there is no "closest bounding box" guess.
 *
 * Pure: callers pass the parsed features (see ./context.ts for the loader).
 */
import { pointInPolygons, toPolygons, type AreaGeometry, type Position } from '@/lib/geo-bounds';

export interface AreaInput<T> {
  geometry: AreaGeometry;
  value: T;
}

interface IndexedArea<T> {
  value: T;
  polygons: Position[][][];
  bbox: [number, number, number, number]; // minLng, minLat, maxLng, maxLat
}

const CELL_DEG = 0.25;
const KM_PER_DEG_LAT = 110.574;
const KM_PER_DEG_LNG_EQUATOR = 111.32;

const cellKey = (cx: number, cy: number) => `${cx}:${cy}`;

export class AreaIndex<T> {
  private readonly areas: IndexedArea<T>[] = [];
  private readonly grid = new Map<string, number[]>();

  constructor(inputs: Iterable<AreaInput<T>>) {
    for (const input of inputs) {
      const polygons = toPolygons(input.geometry);
      if (polygons.length === 0) continue;
      const bbox: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
      for (const polygon of polygons) {
        for (const [lng, lat] of polygon[0] ?? []) {
          if (lng < bbox[0]) bbox[0] = lng;
          if (lat < bbox[1]) bbox[1] = lat;
          if (lng > bbox[2]) bbox[2] = lng;
          if (lat > bbox[3]) bbox[3] = lat;
        }
      }
      const idx = this.areas.push({ value: input.value, polygons, bbox }) - 1;
      for (let cx = Math.floor(bbox[0] / CELL_DEG); cx <= Math.floor(bbox[2] / CELL_DEG); cx++) {
        for (let cy = Math.floor(bbox[1] / CELL_DEG); cy <= Math.floor(bbox[3] / CELL_DEG); cy++) {
          const key = cellKey(cx, cy);
          const list = this.grid.get(key);
          if (list) list.push(idx);
          else this.grid.set(key, [idx]);
        }
      }
    }
  }

  get size(): number {
    return this.areas.length;
  }

  /** The area containing the point, or null. */
  at(lng: number, lat: number): T | null {
    const candidates = this.grid.get(cellKey(Math.floor(lng / CELL_DEG), Math.floor(lat / CELL_DEG)));
    if (!candidates) return null;
    for (const idx of candidates) {
      const area = this.areas[idx];
      const [minLng, minLat, maxLng, maxLat] = area.bbox;
      if (lng < minLng || lng > maxLng || lat < minLat || lat > maxLat) continue;
      if (pointInPolygons(lng, lat, area.polygons)) return area.value;
    }
    return null;
  }

  /** The area whose boundary is closest to the point, if within maxKm. */
  nearest(lng: number, lat: number, maxKm: number): { value: T; km: number } | null {
    const kmPerDegLng = KM_PER_DEG_LNG_EQUATOR * Math.cos((lat * Math.PI) / 180);
    const padLat = maxKm / KM_PER_DEG_LAT;
    const padLng = maxKm / kmPerDegLng;
    let best: { value: T; km: number } | null = null;

    for (const area of this.areas) {
      const [minLng, minLat, maxLng, maxLat] = area.bbox;
      if (lng < minLng - padLng || lng > maxLng + padLng || lat < minLat - padLat || lat > maxLat + padLat) continue;
      // Planar distance in km around the point (fine at this scale).
      const toXY = ([x, y]: Position): [number, number] => [(x - lng) * kmPerDegLng, (y - lat) * KM_PER_DEG_LAT];
      for (const polygon of area.polygons) {
        for (const ring of polygon) {
          for (let i = 1; i < ring.length; i++) {
            const km = distanceToSegment(toXY(ring[i - 1]), toXY(ring[i]));
            if (km <= maxKm && (!best || km < best.km)) best = { value: area.value, km };
          }
        }
      }
    }
    return best;
  }
}

/** Distance from the origin to segment a-b (planar). */
function distanceToSegment(a: [number, number], b: [number, number]): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, -(a[0] * dx + a[1] * dy) / len2));
  return Math.hypot(a[0] + t * dx, a[1] + t * dy);
}
