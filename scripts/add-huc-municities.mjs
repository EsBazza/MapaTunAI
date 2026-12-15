/**
 * Adds the highly urbanized cities missing from public/geo/municities.json.
 *
 * The 2023 files download-faeldon-municities.mjs reads list a highly urbanized
 * city (Angeles, Cebu, Baguio…) as its own province-level unit, which
 * provinces.json doesn't have, so those cities got no border. faeldon's newer
 * `latest` files put each one inside its geographic province. This takes only
 * those cities from them, matches each to our province by where it lies, and
 * appends them. Existing borders and codes are left exactly as they are (the
 * newer files also renumber Negros, Siquijor and Sulu, which we don't follow).
 *
 *   node scripts/add-huc-municities.mjs           # list what would be added
 *   node scripts/add-huc-municities.mjs --write   # append them
 *
 * Reads and writes only public/geo/municities.json. No database access.
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const SOURCE = 'https://raw.githubusercontent.com/faeldon/philippines-json-maps/master/latest/geojson/provdists/medres';
const LIST = 'https://api.github.com/repos/faeldon/philippines-json-maps/contents/latest/geojson/provdists/medres';
/** A highly urbanized city's PSGC: region, then 3, then its number, then 00000 (Angeles = 0330100000). */
const HUC_CODE = /^\d{1,2}3\d{2}00000$/;
const DECIMALS = 5;

const geoDir = path.resolve('public', 'geo');
const munisPath = path.join(geoDir, 'municities.json');
const munis = JSON.parse(await fs.readFile(munisPath, 'utf8'));
const provinces = JSON.parse(await fs.readFile(path.join(geoDir, 'provinces.json'), 'utf8'));

const norm = (s) =>
  (s ?? '').toLowerCase().replace(/^city of\s+/, '').replace(/\s+city$/, '').replace(/\([^)]*\)/g, '').replace(/[^a-z0-9]/g, '');

const f = 10 ** DECIMALS;
const roundRing = (ring) => {
  const out = [];
  for (const [x, y] of ring) {
    const p = [Math.round(x * f) / f, Math.round(y * f) / f];
    const last = out[out.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) out.push(p);
  }
  return out.length >= 4 ? out : ring.map(([x, y]) => [Math.round(x * f) / f, Math.round(y * f) / f]);
};
const roundGeometry = (g) =>
  g.type === 'Polygon'
    ? { ...g, coordinates: g.coordinates.map(roundRing) }
    : { ...g, coordinates: g.coordinates.map((poly) => poly.map(roundRing)) };

const polygons = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []);
function inRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
const contains = (geometry, pt) => polygons(geometry).some((poly) => inRing(pt, poly[0]) && !poly.slice(1).some((h) => inRing(pt, h)));

/** A point inside the city: the centre of its largest ring's bounding box, else that ring's first vertex. */
function pointOf(g) {
  const rings = polygons(g).map((p) => p[0]).sort((a, b) => b.length - a.length);
  const ring = rings[0];
  const xs = ring.map((p) => p[0]);
  const ys = ring.map((p) => p[1]);
  const centre = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  return contains(g, centre) ? centre : ring[0];
}

const ourProvince = (g) => {
  const pt = pointOf(g);
  return provinces.features.find((p) => p.properties.geo_level === 'Prov' && contains(p.geometry, pt));
};

const have = new Set(munis.features.map((m) => m.properties.psgcCode));
const haveByProvince = new Set(munis.features.map((m) => `${m.properties.provincePsgc}|${norm(m.properties.name)}`));

const files = (await (await fetch(LIST)).json()).map((x) => x.name);
const added = [];
for (const file of files) {
  const res = await fetch(`${SOURCE}/${file}`);
  if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
  for (const feat of (await res.json()).features) {
    const p = feat.properties;
    if (p.geo_level !== 'City' || !HUC_CODE.test(String(p.adm3_psgc)) || have.has(p.adm3_psgc)) continue;
    const prov = ourProvince(feat.geometry);
    if (!prov) {
      console.warn(`skipped ${p.adm3_en}: not inside any province in provinces.json`);
      continue;
    }
    // Our files keep the older region numbering (Negros under Western Visayas, not the
    // Negros Island Region), so the code takes the region of the province it lies in.
    const region = Math.floor(prov.properties.adm1_psgc / 1e8);
    const code = (p.adm3_psgc % 1e8) + region * 1e8;
    if (have.has(code)) continue;
    const key = `${prov.properties.psgcCode}|${norm(p.adm3_en)}`;
    if (haveByProvince.has(key)) continue; // already there under another code (e.g. City of Davao)
    added.push({
      ...feat,
      geometry: roundGeometry(feat.geometry),
      properties: {
        ...p,
        adm1_psgc: prov.properties.adm1_psgc,
        adm2_psgc: prov.properties.psgcCode,
        name: p.adm3_en,
        municipality_name: p.adm3_en,
        city_name: p.adm3_en,
        adm3_psgc: code,
        psgcCode: code,
        provincePsgc: prov.properties.psgcCode,
      },
    });
    haveByProvince.add(key);
  }
}

for (const a of added) console.log(`${a.properties.psgcCode}  ${a.properties.name}  in ${provinces.features.find((p) => p.properties.psgcCode === a.properties.provincePsgc)?.properties.name}`);
console.log(`${added.length} cities to add`);
if (process.argv.includes('--write') && added.length) {
  munis.features.push(...added);
  await fs.writeFile(munisPath, JSON.stringify(munis));
  console.log(`wrote ${munisPath}: ${munis.features.length} borders`);
}
