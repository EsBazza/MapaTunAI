/**
 * The home page hero's backdrop: the Philippines drawn as dots, one per hexagon
 * of the map's own pins, so the picture is the data.
 *
 *   public/hero/dots.svg                       the dots, white at low opacity (an <img>,
 *                                              so its thousands of circles add no DOM)
 *   src/components/landing/hero-hotspots.json  the hexagons with the highest share of
 *                                              flagged projects, as % positions, for the
 *                                              few glowing dots drawn over the image
 *
 * Reads public/geo/points.bin.gz, so run it after npm run generate:map (from
 * production data). Usage: npx tsx scripts/generate-hero-dots.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { decodePointsBin } from '../src/app/[lang]/map/lib/points-bin';

const ROOT = process.cwd();
const POINTS = path.join(ROOT, 'public', 'geo', 'points.bin.gz');
const SVG_OUT = path.join(ROOT, 'public', 'hero', 'dots.svg');
const HOT_OUT = path.join(ROOT, 'src', 'components', 'landing', 'hero-hotspots.json');

/** Flag bits in points.bin (scripts/generate-map-data.ts): overpaid, slow progress, hasn't started, overdue. */
const FLAGGED_BITS = 1 | 2 | 4 | 8;
const BOUNDS = { west: 116.8, east: 126.8, south: 4.5, north: 21.2 };
/** Hexagon spacing in degrees of longitude; about 3,000 occupied cells. */
const SPACING = 0.1;
const WIDTH = 600;
const HOTSPOTS = 28;
/** A hotspot needs this many projects, so one flagged project in an empty hex doesn't glow. */
const HOT_MIN_PROJECTS = 40;
/** Hotspots stay at least this many cells apart. */
const HOT_MIN_GAP = 6;

// Equirectangular, with longitude shrunk by cos(mid latitude) so the shape isn't stretched.
const k = Math.cos(((BOUNDS.south + BOUNDS.north) / 2) * (Math.PI / 180));
const spanX = (BOUNDS.east - BOUNDS.west) * k;
const spanY = BOUNDS.north - BOUNDS.south;
const HEIGHT = Math.round((WIDTH * spanY) / spanX);
const scale = WIDTH / spanX;
const project = (lng: number, lat: number) => ({ x: (lng - BOUNDS.west) * k * scale, y: (BOUNDS.north - lat) * scale });

// Pointy-top hex grid in projected pixels.
const step = SPACING * k * scale;
const rowH = step * (Math.sqrt(3) / 2);

function cellOf(x: number, y: number): { col: number; row: number } {
  // Nearest of the candidate centres in this and the neighbouring rows.
  const r0 = Math.round(y / rowH);
  let best = { col: 0, row: 0, d: Infinity };
  for (let row = r0 - 1; row <= r0 + 1; row++) {
    const offset = row & 1 ? step / 2 : 0;
    const col = Math.round((x - offset) / step);
    const cx = col * step + offset;
    const cy = row * rowH;
    const d = (cx - x) ** 2 + (cy - y) ** 2;
    if (d < best.d) best = { col, row, d };
  }
  return best;
}
const centre = (col: number, row: number) => ({ x: col * step + (row & 1 ? step / 2 : 0), y: row * rowH });

function main() {
  const file = decodePointsBin(zlib.gunzipSync(fs.readFileSync(POINTS)));
  const cells = new Map<string, { col: number; row: number; n: number; flagged: number }>();
  for (let i = 0; i < file.x.length; i++) {
    const { x, y } = project(file.x[i], file.y[i]);
    if (x < 0 || y < 0 || x > WIDTH || y > HEIGHT) continue;
    const { col, row } = cellOf(x, y);
    const key = `${col},${row}`;
    const c = cells.get(key) ?? { col, row, n: 0, flagged: 0 };
    c.n++;
    if (file.f[i] & FLAGGED_BITS) c.flagged++;
    cells.set(key, c);
  }

  // Three dot sizes by how many projects a hex holds: texture without a legend.
  const all = [...cells.values()];
  const counts = all.map((c) => c.n).sort((a, b) => a - b);
  const q = (p: number) => counts[Math.floor(p * (counts.length - 1))];
  const [q50, q85] = [q(0.5), q(0.85)];
  const r = step * 0.28;
  const circles = all
    .map((c) => {
      const { x, y } = centre(c.col, c.row);
      const [rad, op] = c.n >= q85 ? [r * 1.35, 0.42] : c.n >= q50 ? [r * 1.1, 0.28] : [r * 0.85, 0.17];
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rad.toFixed(2)}" fill-opacity="${op}"/>`;
    })
    .join('');
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}">` +
    `<g fill="#ffffff">${circles}</g></svg>\n`;
  fs.mkdirSync(path.dirname(SVG_OUT), { recursive: true });
  fs.writeFileSync(SVG_OUT, svg);

  // Highest flagged share first, skipping any within a few cells of one already
  // chosen, so the glow spreads over the country instead of pooling in one province.
  const chosen: Array<{ x: number; y: number }> = [];
  for (const c of all
    .filter((c) => c.n >= HOT_MIN_PROJECTS && c.flagged > 0)
    .sort((a, b) => b.flagged / b.n - a.flagged / a.n || b.n - a.n)) {
    const p = centre(c.col, c.row);
    if (chosen.every((o) => (o.x - p.x) ** 2 + (o.y - p.y) ** 2 > (HOT_MIN_GAP * step) ** 2)) chosen.push(p);
    if (chosen.length === HOTSPOTS) break;
  }
  const hot = chosen
    .map(({ x, y }) => {
      // Positions as % of the image, so they stay on their dot at any size.
      return { x: +((x / WIDTH) * 100).toFixed(2), y: +((y / HEIGHT) * 100).toFixed(2) };
    });
  fs.writeFileSync(HOT_OUT, JSON.stringify({ width: WIDTH, height: HEIGHT, hotspots: hot }) + '\n');

  const gz = zlib.gzipSync(svg).length;
  console.log(`dots.svg: ${all.length.toLocaleString()} dots, ${(svg.length / 1024).toFixed(0)} KB (${(gz / 1024).toFixed(0)} KB gzipped), ${WIDTH}×${HEIGHT}`);
  console.log(`hotspots: ${hot.length} (hexes with ${HOT_MIN_PROJECTS}+ projects and the highest flagged share)`);
}

main();
