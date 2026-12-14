/**
 * One-off: converts an existing points.json + names.json to the spatial order and
 * name slices that generate-map-data.ts now writes, without reading the database.
 * Usage: npx tsx scripts/reshard-map-data.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import { NAME_SHARD, orderSpatially, writeNameShards, type PointColumns } from './lib/map-shards';

const GEO_DIR = path.join(process.cwd(), 'public', 'geo');
const points = JSON.parse(fs.readFileSync(path.join(GEO_DIR, 'points.json'), 'utf8'));
const names: string[] = JSON.parse(fs.readFileSync(path.join(GEO_DIR, 'names.json'), 'utf8'));
if (names.length !== points.count) throw new Error(`names (${names.length}) and points (${points.count}) differ`);

const keys = ['i', 'x', 'y', 'b', 'g', 's', 'r', 'v', 'f', 'c'] as const;
const cols = Object.fromEntries(keys.map((k) => [k, points[k]])) as unknown as PointColumns;
const ordered = orderSpatially(cols, names);
Object.assign(points, ordered.cols, { nameShard: NAME_SHARD });
fs.writeFileSync(path.join(GEO_DIR, 'points.json'), JSON.stringify(points));
const shards = writeNameShards(GEO_DIR, ordered.names);
console.log(`Reordered ${points.count.toLocaleString()} pins; wrote ${shards} name slices of ${NAME_SHARD}.`);
