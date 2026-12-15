import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { isValidProjectId, jsonError, readJson } from '@/lib/api';
import { isBotRequest } from '@/lib/bot-check';
import { limit, tooManyRequests } from '@/lib/rate-limit';
import { getReporterSession } from '@/lib/reporter/session';
import { acceptsLocationProposals } from '@/lib/location';
import { CROWD_RADIUS_M, MAX_ACCURACY_M, photoRefusal, visitorRefusal, type ProposalRefusal } from '@/lib/location/crowd';
import { applyCrowdRule, crowdLocationContext, inProjectArea } from '@/lib/location/crowd-apply';
import { loadLocationHistory } from '@/lib/location/crowd-public';
import { parseUploadPathname } from '@/lib/reports/constants';
import { deletePublicCopies, isBlobConfigured, PhotoError, processPhoto } from '@/lib/reports/photos';

const DAY_MS = 86_400_000;

const bodySchema = z.object({
  userLat: z.number().finite().min(-90).max(90),
  userLng: z.number().finite().min(-180).max(180),
  accuracyM: z.number().finite().positive().max(100_000),
  photo: z.string().max(200),
});

const REFUSALS: Record<ProposalRefusal, { status: number; message: string }> = {
  too_new: {
    status: 403,
    message: 'To keep pins honest, phones verified in the last 24 hours cannot place a pin yet. Please try again tomorrow.',
  },
  already_proposed: { status: 409, message: 'You already sent your spot for this project. Thank you!' },
  daily_limit: { status: 429, message: 'You can help place 3 projects a day. Please try again tomorrow.' },
  inaccurate: {
    status: 422,
    message: `Your phone's location is not precise enough (it needs to be within ${MAX_ACCURACY_M} m). Step outside or turn on precise location, then try again.`,
  },
  outside_area: { status: 422, message: 'That spot is outside the area the records give for this project.' },
  photo_reused: { status: 422, message: 'That photo was already used. Please take a new photo of the site.' },
  photo_old: { status: 422, message: 'That photo was taken more than a day ago. Please take a new photo at the site.' },
};
const refuse = (reason: ProposalRefusal) => jsonError(REFUSALS[reason].status, REFUSALS[reason].message, { reason });

async function projectIdFrom(params: Promise<{ id: string }>): Promise<string | null> {
  const id = decodeURIComponent((await params).id).trim();
  return isValidProjectId(id) ? id : null;
}

/** GET /api/projects/[id]/location: the public record of crowd fixes and how many visitors helped. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const id = await projectIdFrom(params);
    if (!id) return jsonError(400, 'That is not a valid project ID.');
    const history = await loadLocationHistory(id);
    return Response.json(history, { headers: { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120' } });
  } catch (error) {
    console.error('[location] history failed:', error instanceof Error ? error.message : error);
    return jsonError(500, 'Could not load the location history.');
  }
}

/**
 * POST /api/projects/[id]/location: a verified visitor standing at the site
 * sends their GPS spot and one photo. When 2 different visitors' spots agree
 * within 150 m, the pin moves there at once (src/lib/location/crowd.ts).
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (await isBotRequest()) return jsonError(403, 'Access denied.');
    if (!isBlobConfigured()) return jsonError(503, 'Photo uploads are not set up yet.');

    const projectId = await projectIdFrom(params);
    if (!projectId) return jsonError(400, 'That is not a valid project ID.');

    const session = await getReporterSession();
    if (!session) return jsonError(401, 'Verify your phone number first.', { reason: 'unverified' });
    const { reporterId } = session;

    const rl = await limit('locate', reporterId);
    if (!rl.success) return tooManyRequests(rl.retryAfter, REFUSALS.daily_limit.message);

    const body = await readJson(request);
    if (!body.ok) return body.response;
    const parsed = bodySchema.safeParse(body.data);
    if (!parsed.success) return jsonError(400, 'Send your location and one photo.');
    const input = parsed.data;

    const upload = parseUploadPathname(input.photo);
    if (!upload || upload.kind !== 'location' || upload.reporterId !== reporterId || upload.projectId !== projectId) {
      return jsonError(400, 'That photo was not uploaded from this device for this project.');
    }

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, locationQuality: true, resolvedProvinceId: true, resolvedRegionId: true },
    });
    if (!project) return jsonError(404, 'Project not found.');
    if (!acceptsLocationProposals(project.locationQuality)) {
      return jsonError(409, 'This project already has an exact location.', { reason: 'already_located' });
    }

    const [reporter, proposalsLast24h, alreadyProposed, ctx, firstFix] = await Promise.all([
      prisma.reporter.findUniqueOrThrow({ where: { id: reporterId }, select: { createdAt: true } }),
      prisma.locationProposal.count({ where: { reporterId, createdAt: { gte: new Date(Date.now() - DAY_MS) } } }),
      prisma.locationProposal.count({ where: { reporterId, projectId } }).then((n) => n > 0),
      crowdLocationContext(),
      // A crowd-fixed project keeps the area its records gave.
      prisma.locationFix.findFirst({ where: { projectId }, orderBy: { createdAt: 'asc' }, select: { previous: true } }),
    ]);
    const recorded = (firstFix?.previous ?? null) as { provinceId?: string | null; regionId?: string | null } | null;
    const area = recorded
      ? { resolvedProvinceId: recorded.provinceId ?? null, resolvedRegionId: recorded.regionId ?? null }
      : project;

    const visitor = visitorRefusal({
      reporterCreatedAt: reporter.createdAt,
      proposalsLast24h,
      alreadyProposed,
      accuracyM: input.accuracyM,
      inArea: inProjectArea(ctx, area, input.userLat, input.userLng),
    });
    if (visitor) return refuse(visitor);

    let photo;
    try {
      photo = await processPhoto(input.photo, 0);
    } catch (err) {
      if (err instanceof PhotoError) return jsonError(err.code === 'storage' ? 502 : 400, err.message);
      throw err;
    }

    const [usedInReports, usedInProposals] = await Promise.all([
      prisma.reportPhoto.count({ where: { sha256: photo.sha256 } }),
      prisma.locationProposal.count({ where: { sha256: photo.sha256 } }),
    ]);
    const photoProblem = photoRefusal({ photoReused: usedInReports + usedInProposals > 0, photoTakenAt: photo.exifTakenAt });
    if (photoProblem) {
      await deletePublicCopies([photo]);
      return refuse(photoProblem);
    }

    let outcome;
    try {
      outcome = await prisma.$transaction(
        async (tx) => {
          await tx.locationProposal.create({
            data: {
              projectId,
              reporterId,
              lat: input.userLat,
              lng: input.userLng,
              accuracyM: input.accuracyM,
              originalPathname: photo.originalPathname,
              publicPathname: photo.publicPathname,
              width: photo.width,
              height: photo.height,
              sha256: photo.sha256,
              exifTakenAt: photo.exifTakenAt,
              exifLat: photo.exifLat,
              exifLng: photo.exifLng,
            },
          });
          return applyCrowdRule(tx, ctx, projectId);
        },
        { timeout: 15_000 }
      );
    } catch (err) {
      await deletePublicCopies([photo]);
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') return refuse('already_proposed');
      throw err;
    }

    const { decision, visitors } = outcome;
    const fixed = decision.action !== 'none';
    return Response.json(
      {
        status: fixed ? 'fixed' : 'saved',
        visitors,
        people: fixed ? decision.cluster.members.length : null,
        radiusM: CROWD_RADIUS_M,
        // When the group's middle is outside the records' area, say so instead of silently waiting.
        reason: decision.action === 'none' ? decision.reason : null,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('[location] proposal failed:', error instanceof Error ? error.message : error);
    return jsonError(500, 'Could not save your spot. Please try again.');
  }
}
