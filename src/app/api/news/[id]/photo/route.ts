import fs from 'fs';
import path from 'path';
import { prisma } from '@/lib/prisma';
import { getClientIp, jsonError } from '@/lib/api';
import { limit, tooManyRequests } from '@/lib/rate-limit';
import { isExactPinQuality } from '@/lib/location';
import { getAreaCardImage, getSiteCardImage, SatelliteUnavailableError } from '@/lib/satellite';
import { LATEST_RELEASE } from '@/lib/satellite-releases';
import { getBBox, type AreaGeometry } from '@/lib/geo-bounds';
import { NEWS } from '@/data/news';

/**
 * GET /api/news/[id]/photo → image/jpeg, 640×360: the satellite picture for one
 * article of the reviewed list (src/lib/news-photo.ts says which place).
 * 404 when the article names no place we can show.
 */

type Centroids = { provinces: Record<string, { center: [number, number] }> };
type Provinces = { features: { properties: { name?: string }; geometry: AreaGeometry }[] };

let centroids: Centroids | null = null;
let provinces: Provinces | null = null;

// Literal paths, so the build packs just these two files with the function (see next.config.ts).
const CENTROIDS_FILE = path.join(process.cwd(), 'public/geo/region_centroids.json');
const PROVINCES_FILE = path.join(process.cwd(), 'public/geo/provinces.json');
const readJson = <T,>(file: string): T => JSON.parse(fs.readFileSync(file, 'utf8')) as T;

/** Province centre: the camera centre the map uses, else the middle of its outline. */
function provinceCentre(name: string): { lat: number; lng: number } | null {
  centroids ??= readJson<Centroids>(CENTROIDS_FILE);
  const hit = centroids.provinces[name.toLowerCase().trim()];
  if (hit) return { lng: hit.center[0], lat: hit.center[1] };
  provinces ??= readJson<Provinces>(PROVINCES_FILE);
  const feature = provinces.features.find((f) => f.properties.name?.toLowerCase() === name.toLowerCase());
  const box = feature && getBBox(feature.geometry);
  return box ? { lng: (box[0][0] + box[1][0]) / 2, lat: (box[0][1] + box[1][1]) / 2 } : null;
}

// Finished pictures, per server instance. The list is fixed (a few dozen articles, ~40 KB each),
// so a page of cards costs at most one build per article, and only builds count against the limit.
const built = new Map<string, Promise<Buffer | null>>();

async function buildPicture(id: string): Promise<Buffer | null> {
  const item = NEWS.find((n) => n.id === id);
  if (!item) return null;

  // Imagery that failed to load: thrown at the end, so the answer isn't kept and the next request retries.
  let unavailable: SatelliteUnavailableError | null = null;
  const ids = item.about.projects ?? [];
  if (ids.length) {
    const rows = await prisma.project.findMany({
      where: { id: { in: ids } },
      select: { id: true, gpsLat: true, gpsLng: true, locationQuality: true },
    });
    // The article's own order: its first project with a real pin.
    const site = ids.map((pid) => rows.find((r) => r.id === pid)).find((r) => r && isExactPinQuality(r.locationQuality));
    if (site) {
      try {
        return await getSiteCardImage(site.gpsLat, site.gpsLng, LATEST_RELEASE);
      } catch (err) {
        if (!(err instanceof SatelliteUnavailableError)) throw err;
        unavailable = err;
      }
    }
  }

  for (const name of item.about.provinces ?? []) {
    const centre = provinceCentre(name);
    if (!centre) continue;
    try {
      return await getAreaCardImage(centre.lat, centre.lng, LATEST_RELEASE);
    } catch (err) {
      if (!(err instanceof SatelliteUnavailableError)) throw err;
      unavailable = err;
    }
  }
  if (unavailable) throw unavailable;
  return null;
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!NEWS.some((n) => n.id === id)) return jsonError(404, 'No picture for this article.');

  let pending = built.get(id);
  if (!pending) {
    const rl = await limit('satellite', getClientIp(request));
    if (!rl.success) return tooManyRequests(rl.retryAfter);
    pending = buildPicture(id);
    built.set(id, pending);
    // Keep "no place to show" answers, but retry after a failure (Esri down, timeout).
    pending.catch(() => built.delete(id));
  }

  try {
    const jpeg = await pending;
    if (!jpeg) return jsonError(404, 'No picture for this article.');
    return new Response(new Uint8Array(jpeg), {
      headers: {
        'Content-Type': 'image/jpeg',
        // The list changes only by deploy, and a satellite release lasts months.
        'Cache-Control': 'public, max-age=86400, s-maxage=2592000, stale-while-revalidate=604800',
        'X-Imagery-Release': LATEST_RELEASE.name,
      },
    });
  } catch (err) {
    console.warn(`[news photo ${id}] failed:`, err instanceof Error ? err.message : err);
    return jsonError(404, 'No picture for this article.');
  }
}
