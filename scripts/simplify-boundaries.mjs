/**
 * Writes the lighter border files the map draws: public/geo/display/*.json.
 *
 *   node scripts/simplify-boundaries.mjs
 *
 * Run it after any change to public/geo/{regions,provinces,municities}.json
 * (see scripts/README.md). The exact files stay where they are: the server
 * reads them to place crowd pins, count area totals and find barangays.
 *
 * - Regions and provinces are only drawn (outline, dark mask, camera fit): the
 *   map filters pins by the region and province stored with each pin, not by
 *   these shapes. They are simplified to about 200 m, which keeps shared
 *   borders shared (no gaps between neighbours) and keeps small islands.
 *   That is about 1 px at province zoom, and a third of the download.
 * - City and town borders are NOT simplified: picking a city filters pins by
 *   its outline, so it must match the exact file. They only lose the fields
 *   the map never reads.
 *
 * Every file keeps only the fields the map reads (src/app/[lang]/map/lib/boundaries.ts).
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import mapshaper from 'mapshaper';

const GEO = path.join(process.cwd(), 'public', 'geo');
const OUT = path.join(GEO, 'display');
const KEEP = new Set(['name', 'psgcCode', 'adm1_psgc', 'geo_level', 'provincePsgc']);
const FILES = [
  { name: 'regions', simplifyMeters: 200 },
  { name: 'provinces', simplifyMeters: 200 },
  { name: 'municities', simplifyMeters: 0 },
];

async function simplify(json, meters) {
  if (!meters) return JSON.parse(json);
  const out = await mapshaper.applyCommands(
    `-i in.json -simplify interval=${meters} keep-shapes -o out.json format=geojson precision=0.00001 id-field=FID`,
    { 'in.json': json },
  );
  return JSON.parse(out['out.json']);
}

await fs.mkdir(OUT, { recursive: true });
for (const { name, simplifyMeters } of FILES) {
  const source = await fs.readFile(path.join(GEO, `${name}.json`), 'utf8');
  const fc = await simplify(source, simplifyMeters);
  for (const f of fc.features) {
    for (const key of Object.keys(f.properties)) if (!KEEP.has(key)) delete f.properties[key];
  }
  const text = JSON.stringify({ type: 'FeatureCollection', features: fc.features });
  await fs.writeFile(path.join(OUT, `${name}.json`), text);
  console.log(`${name}: ${fc.features.length} areas, ${(source.length / 1e6).toFixed(2)} MB → ${(text.length / 1e6).toFixed(2)} MB`);
}
