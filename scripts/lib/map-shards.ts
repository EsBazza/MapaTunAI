/**
 * Lays out the map files so a phone only downloads the project names it shows.
 *
 * Pins are sorted by province, then by a ~1 km grid cell, so the projects on one
 * screen sit next to each other in the file. Names are then written in slices of
 * NAME_SHARD (public/geo/names/0.json, 1.json, …) in that same order; the cluster
 * worker fetches a slice only when one of its pins is listed or shown up close.
 */
import fs from 'node:fs';
import path from 'node:path';

export const NAME_SHARD = 2000;

export interface PointColumns {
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

/** Interleaves the bits of two 16-bit grid coordinates (Z-order), so nearby cells get nearby keys. */
function mortonKey(x: number, y: number): number {
  let key = 0;
  for (let bit = 0; bit < 16; bit++) {
    key += ((x >> bit) & 1) * 2 ** (2 * bit) + ((y >> bit) & 1) * 2 ** (2 * bit + 1);
  }
  return key;
}

/** Reorders every column and the names together, in place of the input arrays' order. */
export function orderSpatially(cols: PointColumns, names: string[]): { cols: PointColumns; names: string[] } {
  const n = cols.i.length;
  const cell = (lng: number, lat: number) => mortonKey(Math.floor((lng - 114) * 100), Math.floor((lat - 4) * 100));
  const keys = Array.from({ length: n }, (_, k) => ({ k, v: cols.v[k], m: cell(cols.x[k], cols.y[k]) }));
  keys.sort((a, b) => a.v - b.v || a.m - b.m || a.k - b.k);
  const pick = <T,>(arr: T[]) => keys.map(({ k }) => arr[k]);
  return {
    cols: {
      i: pick(cols.i), x: pick(cols.x), y: pick(cols.y), b: pick(cols.b), g: pick(cols.g),
      s: pick(cols.s), r: pick(cols.r), v: pick(cols.v), f: pick(cols.f), c: pick(cols.c),
    },
    names: pick(names),
  };
}

/** Writes names/<n>.json slices and removes the old single names.json. Returns the slice count. */
export function writeNameShards(geoDir: string, names: string[]): number {
  const dir = path.join(geoDir, 'names');
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  let count = 0;
  for (let start = 0; start < names.length; start += NAME_SHARD) {
    fs.writeFileSync(path.join(dir, `${count}.json`), JSON.stringify(names.slice(start, start + NAME_SHARD)));
    count++;
  }
  fs.rmSync(path.join(geoDir, 'names.json'), { force: true });
  return count;
}
