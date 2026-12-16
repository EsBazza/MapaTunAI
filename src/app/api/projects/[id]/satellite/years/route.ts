import { prisma } from '@/lib/prisma';
import { getClientIp, isValidProjectId, jsonError } from '@/lib/api';
import { limit, tooManyRequests } from '@/lib/rate-limit';
import { isExactPinQuality } from '@/lib/location';
import { photoIdAt } from '@/lib/satellite';
import { ALL_RELEASES, pickReleases, type YearPhoto } from '@/lib/satellite-releases';

/**
 * GET /api/projects/[id]/satellite/years
 * → { years: YearPhoto[] }: one entry per DIFFERENT satellite photo of the site,
 *   from the last one before work started to the newest. Esri's yearly releases
 *   often repeat an older photo; those years are left out, so every step in the
 *   year-by-year view shows something new.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isValidProjectId(id)) return jsonError(404, 'Project not found.');
  // A cold call asks Esri once per yearly release; the CDN keeps the answer for a week.
  const rl = await limit('satellite', getClientIp(request));
  if (!rl.success) return tooManyRequests(rl.retryAfter);

  const project = await prisma.project.findUnique({
    where: { id },
    select: { gpsLat: true, gpsLng: true, startDate: true, locationQuality: true },
  });
  if (!project) return jsonError(404, 'Project not found.');
  if (!isExactPinQuality(project.locationQuality)) return Response.json({ years: [] });

  const { before } = pickReleases(project.startDate);
  const releases = ALL_RELEASES.filter((r) => r.releaseDate >= before.releaseDate);
  const ids = await Promise.all(releases.map((r) => photoIdAt(project.gpsLat, project.gpsLng, r)));

  const years: YearPhoto[] = [];
  let last: string | null = null;
  releases.forEach((r, i) => {
    const photo = ids[i];
    if (!photo || photo === last) return; // not loadable, or the same photo as the year before
    last = photo;
    years.push({
      year: r.year,
      releaseDate: r.releaseDate,
      url: `/api/projects/${encodeURIComponent(id)}/satellite?year=${r.year}`,
    });
  });

  return Response.json(
    { years },
    { headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=604800, stale-while-revalidate=86400' } },
  );
}
