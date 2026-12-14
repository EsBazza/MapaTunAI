/**
 * Shrinks the map's border files by rounding coordinates to 5 decimals (about
 * 1 metre) and dropping points that become repeats. The downloaded files carry
 * 15 decimals, far beyond what a border drawn on a screen can show.
 *
 * Run after any of the scripts/download-faeldon-*.mjs scripts rewrite them:
 *   npx tsx scripts/round-boundaries.ts
 *
 * Reads and writes only files under public/geo. No database access.
 */
import fs from 'node:fs';
import path from 'node:path';

const FILES = ['regions.json', 'provinces.json', 'municities.json'];
const DECIMALS = 5;
const f = 10 ** DECIMALS;

type Pos = number[];
const round = (p: Pos): Pos => [Math.round(p[0] * f) / f, Math.round(p[1] * f) / f];

function ring(r: Pos[]): Pos[] {
  const out: Pos[] = [];
  for (const p of r.map(round)) {
    const last = out[out.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) out.push(p);
  }
  // A closed ring needs 4 positions; keep the rounded original if dedup went too far.
  return out.length >= 4 ? out : r.map(round);
}

function geometry(g: { type: string; coordinates: unknown } | null) {
  if (!g) return g;
  if (g.type === 'Polygon') return { ...g, coordinates: (g.coordinates as Pos[][]).map(ring) };
  if (g.type === 'MultiPolygon') return { ...g, coordinates: (g.coordinates as Pos[][][]).map((poly) => poly.map(ring)) };
  return g;
}

const dir = path.join(process.cwd(), 'public', 'geo');
for (const name of FILES) {
  const file = path.join(dir, name);
  const before = fs.statSync(file).size;
  const fc = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const feat of fc.features) feat.geometry = geometry(feat.geometry);
  fs.writeFileSync(file, JSON.stringify(fc));
  const after = fs.statSync(file).size;
  console.log(`${name}: ${(before / 1e6).toFixed(1)} MB -> ${(after / 1e6).toFixed(1)} MB`);
}
