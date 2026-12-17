// Server-only: imports sharp (native). Never import this from a client component.
import sharp from 'sharp';
import type { WaybackRelease } from '@/lib/satellite-releases';

/**
 * Builds one square satellite photo of a project site from Esri World Imagery
 * Wayback tiles, centred on the project's GPS point, with a small marker.
 *
 * Every photo covers the same ground, so a before/after pair lines up:
 * z18 ≈ 0.58 m per pixel in the Philippines, so the 768 px image covers ~450 m.
 * Where a release has nothing that close (Esri answers 404: rural areas, older
 * photos), the same ~450 m is cut from z17 and enlarged 2×: softer, same frame.
 */

const DETAIL_ZOOM = 18;
const FALLBACK_ZOOM = 17;
const TILE = 256;
export const SATELLITE_IMAGE_SIZE = 768;
const TILE_TIMEOUT_MS = 8000;
const TILE_BASE = 'https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile';

export interface SiteImage {
  jpeg: Buffer;
  /**
   * The release Esri actually served for the centre tile. Wayback redirects a
   * tile to the release where it last changed, so two releases that resolve to
   * the same id are the SAME photo.
   */
  photoId: string;
  release: WaybackRelease;
}

export class SatelliteUnavailableError extends Error {}

function globalPixel(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const n = 2 ** zoom * TILE;
  const rad = (lat * Math.PI) / 180;
  return {
    x: ((lng + 180) / 360) * n,
    y: ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n,
  };
}

async function fetchTile(m: string, zoom: number, x: number, y: number): Promise<{ buf: Buffer; servedId: string } | null> {
  try {
    const res = await fetch(`${TILE_BASE}/${m}/${zoom}/${y}/${x}`, {
      signal: AbortSignal.timeout(TILE_TIMEOUT_MS),
      headers: { 'User-Agent': 'MapaTunAI/1.0 (public infrastructure transparency)' },
    });
    if (!res.ok || !(res.headers.get('content-type') || '').startsWith('image/')) return null;
    const servedId = /\/tile\/(\d+)\//i.exec(res.url)?.[1] ?? m;
    return { buf: Buffer.from(await res.arrayBuffer()), servedId };
  } catch {
    return null;
  }
}

const MARKER_SVG = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${SATELLITE_IMAGE_SIZE}" height="${SATELLITE_IMAGE_SIZE}">
    <circle cx="${SATELLITE_IMAGE_SIZE / 2}" cy="${SATELLITE_IMAGE_SIZE / 2}" r="22" fill="none" stroke="#011438" stroke-opacity="0.55" stroke-width="5"/>
    <circle cx="${SATELLITE_IMAGE_SIZE / 2}" cy="${SATELLITE_IMAGE_SIZE / 2}" r="22" fill="none" stroke="#ffb241" stroke-width="2.5"/>
    <circle cx="${SATELLITE_IMAGE_SIZE / 2}" cy="${SATELLITE_IMAGE_SIZE / 2}" r="3.5" fill="#ffb241"/>
  </svg>`
);

/**
 * A `size` px square of one zoom level's tiles centred on the point, as PNG.
 * `minShare`: the share of tiles that must load (a missing edge tile can be tolerated).
 */
async function mosaic(lat: number, lng: number, m: string, zoom: number, size: number, minShare: number) {
  const { x: px, y: py } = globalPixel(lat, lng, zoom);
  const left = Math.round(px - size / 2);
  const top = Math.round(py - size / 2);
  const tx0 = Math.floor(left / TILE);
  const ty0 = Math.floor(top / TILE);
  const tx1 = Math.floor((left + size - 1) / TILE);
  const ty1 = Math.floor((top + size - 1) / TILE);

  const jobs: Array<Promise<{ tx: number; ty: number; tile: Awaited<ReturnType<typeof fetchTile>> }>> = [];
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      jobs.push(fetchTile(m, zoom, tx, ty).then((tile) => ({ tx, ty, tile })));
    }
  }
  const tiles = await Promise.all(jobs);
  const ok = tiles.filter((t) => t.tile);
  if (ok.length < Math.ceil(tiles.length * minShare)) {
    throw new SatelliteUnavailableError(`Only ${ok.length}/${tiles.length} imagery tiles loaded at z${zoom}`);
  }

  const centre = tiles.find((t) => t.tx === Math.floor(px / TILE) && t.ty === Math.floor(py / TILE));
  if (!centre?.tile) throw new SatelliteUnavailableError(`The tile at the project point did not load at z${zoom}`);

  const canvas = await sharp({
    create: { width: (tx1 - tx0 + 1) * TILE, height: (ty1 - ty0 + 1) * TILE, channels: 3, background: '#1e293b' },
  })
    .composite(ok.map((t) => ({ input: t.tile!.buf, left: (t.tx - tx0) * TILE, top: (t.ty - ty0) * TILE })))
    .png()
    .toBuffer();
  const png = await sharp(canvas)
    .extract({ left: left - tx0 * TILE, top: top - ty0 * TILE, width: size, height: size })
    .png()
    .toBuffer();
  return { png, photoId: `${zoom}/${centre.tile.servedId}` };
}

async function buildSiteImage(lat: number, lng: number, release: WaybackRelease): Promise<SiteImage> {
  let shot: { png: Buffer; photoId: string };
  let enlarge = false;
  try {
    // Close up only when every tile is there: half-missing detail looks worse than a softer photo.
    shot = await mosaic(lat, lng, release.m, DETAIL_ZOOM, SATELLITE_IMAGE_SIZE, 1);
  } catch (err) {
    if (!(err instanceof SatelliteUnavailableError)) throw err;
    shot = await mosaic(lat, lng, release.m, FALLBACK_ZOOM, SATELLITE_IMAGE_SIZE / 2, 0.75);
    enlarge = true;
  }

  let image = sharp(shot.png);
  if (enlarge) image = image.resize(SATELLITE_IMAGE_SIZE, SATELLITE_IMAGE_SIZE, { kernel: 'lanczos3' });
  const jpeg = await image
    .composite([{ input: MARKER_SVG }])
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();

  return { jpeg, photoId: shot.photoId, release };
}

// ─── Small in-memory cache (per server instance) ────────────────────────────

const MAX_CACHED = 80;
const cache = new Map<string, Promise<SiteImage>>();

export function getSiteImage(lat: number, lng: number, release: WaybackRelease): Promise<SiteImage> {
  const key = `${release.m}:${DETAIL_ZOOM}:${lat.toFixed(5)}:${lng.toFixed(5)}`;
  const hit = cache.get(key);
  if (hit) {
    cache.delete(key); // refresh LRU position
    cache.set(key, hit);
    return hit;
  }
  const pending = buildSiteImage(lat, lng, release);
  cache.set(key, pending);
  pending.catch(() => cache.delete(key)); // never cache failures
  while (cache.size > MAX_CACHED) cache.delete(cache.keys().next().value as string);
  return pending;
}

/**
 * Which photo Esri serves at the project point for a release (one tile). Two
 * releases with the same id show the same photo, so the year-by-year view can
 * skip years with nothing new. Null when the tile can't be fetched.
 */
export async function photoIdAt(lat: number, lng: number, release: WaybackRelease): Promise<string | null> {
  // Same zoom choice as the photo itself, so the ids match the photos' X-Imagery-Photo-Id.
  for (const zoom of [DETAIL_ZOOM, FALLBACK_ZOOM]) {
    const { x, y } = globalPixel(lat, lng, zoom);
    const tile = await fetchTile(release.m, zoom, Math.floor(x / TILE), Math.floor(y / TILE));
    if (tile) return `${zoom}/${tile.servedId}`;
  }
  return null;
}

// ─── Card pictures (news) ───────────────────────────────────────────────────

/** Card shape for news pictures: 16:9, enough for a card about 400 px wide on a 1.5× screen. */
export const CARD_IMAGE = { width: 640, height: 360 } as const;

/** Crops a square photo to the card shape around its centre (the project marker stays in view). */
async function toCard(jpegOrPng: Buffer): Promise<Buffer> {
  return sharp(jpegOrPng)
    .resize(CARD_IMAGE.width, CARD_IMAGE.height, { fit: 'cover', position: 'centre' })
    .jpeg({ quality: 78, mozjpeg: true })
    .toBuffer();
}

/** The project's satellite photo (with its marker), cropped to the card shape. */
export async function getSiteCardImage(lat: number, lng: number, release: WaybackRelease): Promise<Buffer> {
  return toCard((await getSiteImage(lat, lng, release)).jpeg);
}

/**
 * A wide aerial view of an area (no marker), for news about a whole province.
 * Zoom 11 ≈ 76 m per pixel: the card shows about 50 km across.
 */
export async function getAreaCardImage(lat: number, lng: number, release: WaybackRelease, zoom = 11): Promise<Buffer> {
  const shot = await mosaic(lat, lng, release.m, zoom, CARD_IMAGE.width, 0.75);
  return toCard(shot.png);
}
