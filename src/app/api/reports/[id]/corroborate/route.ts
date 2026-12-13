import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { jsonError, readJson } from '@/lib/api';
import { calculateHaversineDistance, MAX_REVIEW_RADIUS_KM } from '@/lib/geo';
import { isExactPinQuality } from '@/lib/location';
import { isBotRequest } from '@/lib/bot-check';
import { limit, tooManyRequests } from '@/lib/rate-limit';
import { getReporterSession } from '@/lib/reporter/session';

/**
 * POST /api/reports/[id]/corroborate { userLat, userLng }
 * "I saw this too": one per verified reporter per report, only from near the
 * project, never on your own report.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (await isBotRequest()) return jsonError(403, 'Access denied.');
    const session = await getReporterSession();
    if (!session) return jsonError(401, 'Verify your phone number first.', { reason: 'unverified' });

    const rl = await limit('corroborate', session.reporterId);
    if (!rl.success) return tooManyRequests(rl.retryAfter);

    const { id } = await params;
    const body = await readJson<{ userLat?: unknown; userLng?: unknown }>(request);
    if (!body.ok) return body.response;
    const { userLat, userLng } = body.data;
    if (typeof userLat !== 'number' || typeof userLng !== 'number' || !Number.isFinite(userLat) || !Number.isFinite(userLng)) {
      return jsonError(400, 'We need your location to confirm you are near the project.');
    }

    const report = await prisma.citizenReport.findFirst({
      where: { id, status: 'PUBLISHED' },
      select: { id: true, reporterId: true, project: { select: { gpsLat: true, gpsLng: true, locationQuality: true } } },
    });
    if (!report) return jsonError(404, 'Report not found.');
    if (report.reporterId === session.reporterId) return jsonError(409, "You can't confirm your own report.");
    if (!isExactPinQuality(report.project.locationQuality)) {
      return jsonError(409, "We don't have this project's exact location, so we can't check you are nearby.");
    }

    const km = calculateHaversineDistance(userLat, userLng, report.project.gpsLat, report.project.gpsLng);
    if (!(km <= MAX_REVIEW_RADIUS_KM)) {
      return jsonError(403, `You need to be within ${MAX_REVIEW_RADIUS_KM} km of the project.`, { reason: 'too_far' });
    }

    try {
      const updated = await prisma.$transaction(async (tx) => {
        await tx.corroboration.create({ data: { reportId: report.id, reporterId: session.reporterId } });
        return tx.citizenReport.update({
          where: { id: report.id },
          data: { corroborationCount: { increment: 1 } },
          select: { corroborationCount: true, legacyCorroborations: true },
        });
      });
      return Response.json({ witnesses: updated.corroborationCount + updated.legacyCorroborations });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        return jsonError(409, 'You already confirmed this report.');
      }
      throw err;
    }
  } catch (error) {
    console.error('[reports/corroborate] failed:', error instanceof Error ? error.message : error);
    return jsonError(500, 'Could not save your confirmation.');
  }
}
