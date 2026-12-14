import { after } from 'next/server';
import { prisma } from '@/lib/prisma';
import { jsonError, readJson } from '@/lib/api';
import { isExactPinQuality } from '@/lib/location';
import { calculateHaversineDistance, MAX_REVIEW_RADIUS_KM } from '@/lib/geo';
import { getAllActiveFlags, supportedFlags } from '@/lib/anomaly-flags';
import { isBotRequest } from '@/lib/bot-check';
import { limit, tooManyRequests } from '@/lib/rate-limit';
import { getReporterSession } from '@/lib/reporter/session';
import { FOLLOW_UP_COOLDOWN_DAYS, parseOriginalPathname } from '@/lib/reports/constants';
import { firstIssue, submitReportSchema, type SubmitReportInput } from '@/lib/reports/validate';
import { deletePublicCopies, isBlobConfigured, PhotoError, processPhoto, type ProcessedPhoto } from '@/lib/reports/photos';
import { photoFlags } from '@/lib/reports/checks';
import { runTriage, type ReportFlag } from '@/lib/reports/triage';
import { recomputeProjectAggregates } from '@/lib/reports/aggregate';

const DAY_MS = 86_400_000;

/**
 * POST /api/reports: file a citizen report (problem or project check).
 * The reporter has verified their phone by SMS, so the report is published at
 * once. AI triage runs afterwards and only adds a severity label and flags.
 */
export async function POST(request: Request) {
  try {
    if (await isBotRequest()) return jsonError(403, 'Access denied.');
    if (!isBlobConfigured()) return jsonError(503, 'Reports are not set up yet.');

    const session = await getReporterSession();
    if (!session) return jsonError(401, 'Verify your phone number first.', { reason: 'unverified' });
    const { reporterId } = session;

    const rl = await limit('report', reporterId);
    if (!rl.success) return tooManyRequests(rl.retryAfter, 'You have sent many reports today. Please try again tomorrow.');

    const body = await readJson(request);
    if (!body.ok) return body.response;
    const parsed = submitReportSchema.safeParse(body.data);
    if (!parsed.success) return jsonError(400, firstIssue(parsed.error));
    const input = parsed.data;

    if (input.photos.some((p) => parseOriginalPathname(p)?.reporterId !== reporterId)) {
      return jsonError(400, 'Those photos were not uploaded from this device.');
    }

    const project = await prisma.project.findUnique({
      where: { id: input.projectId },
      select: {
        id: true,
        name: true,
        status: true,
        progress: true,
        startDate: true,
        completionDate: true,
        lastActivityAt: true,
        amountPaid: true,
        budgetPHP: true,
        gpsLat: true,
        gpsLng: true,
        locationQuality: true,
        flagStalled: true,
        flagNeverStarted: true,
        flagOverdue: true,
        flagOverpaid: true,
        flagPaymentPending: true,
      },
    });
    if (!project) return jsonError(404, 'Project not found.');
    if (!isExactPinQuality(project.locationQuality)) {
      return jsonError(409, "We don't have this project's exact location yet, so reports are turned off for it.");
    }

    const distanceKm = calculateHaversineDistance(input.userLat, input.userLng, project.gpsLat, project.gpsLng);
    if (!(distanceKm <= MAX_REVIEW_RADIUS_KM)) {
      return jsonError(403, `You need to be within ${MAX_REVIEW_RADIUS_KM} km of the project to report on it.`, {
        reason: 'too_far',
      });
    }

    // One report per reporter per project, then follow-ups after a cooldown.
    const previous = await prisma.citizenReport.findFirst({
      where: { reporterId, projectId: project.id },
      orderBy: { createdAt: 'desc' },
      select: { id: true, createdAt: true },
    });
    if (previous) {
      const nextAllowed = new Date(previous.createdAt.getTime() + FOLLOW_UP_COOLDOWN_DAYS * DAY_MS);
      if (nextAllowed.getTime() > Date.now()) {
        return jsonError(409, `You already reported on this project. You can add a follow-up after ${nextAllowed.toDateString()}.`, {
          reason: 'cooldown',
          nextAllowedAt: nextAllowed.toISOString(),
        });
      }
    }

    // Photos: strip EXIF into public copies. On any failure, clean up what was written.
    const settled = await Promise.allSettled(input.photos.map((p, i) => processPhoto(p, i)));
    const photos = settled.flatMap((s) => (s.status === 'fulfilled' ? [s.value] : []));
    const failure = settled.find((s): s is PromiseRejectedResult => s.status === 'rejected');
    if (failure) {
      await deletePublicCopies(photos);
      const err = failure.reason;
      if (err instanceof PhotoError) return jsonError(err.code === 'storage' ? 502 : 400, err.message);
      throw err;
    }

    const reused = await prisma.reportPhoto.count({
      where: {
        sha256: { in: photos.map((p) => p.sha256) },
        report: { OR: [{ projectId: { not: project.id } }, { reporterId: { not: reporterId } }] },
      },
    });
    const localFlags = photoFlags({
      photos,
      projectLat: project.gpsLat,
      projectLng: project.gpsLng,
      reusedElsewhere: reused > 0,
    });

    let report: { id: string };
    try {
      const now = new Date();
      report = await prisma.$transaction(async (tx) => {
        const created = await tx.citizenReport.create({
          data: {
            projectId: project.id,
            reporterId,
            kind: input.kind,
            issueTypes: input.issueTypes,
            rating: input.kind === 'CHECK' ? (input.rating ?? null) : null,
            progressEstimate: input.progressEstimate ?? null,
            workersSeen: input.workersSeen ?? null,
            comment: input.comment,
            userLat: input.userLat,
            userLng: input.userLng,
            distanceKm: Math.round(distanceKm * 100) / 100,
            verification: 'VERIFIED',
            status: 'PUBLISHED',
            publishedAt: now,
            aiFlags: localFlags,
            previousReportId: previous?.id ?? null,
            photos: {
              create: photos.map(({ triageJpeg: _omit, ...p }) => p), // eslint-disable-line @typescript-eslint/no-unused-vars
            },
          },
          select: { id: true },
        });
        await recomputeProjectAggregates(tx, project.id);
        return created;
      });
    } catch (err) {
      await deletePublicCopies(photos);
      throw err;
    }

    const activeFlags = getAllActiveFlags(supportedFlags(project));
    after(() => triageReport(report.id, input, project, activeFlags, photos, localFlags));

    return Response.json({ id: report.id, status: 'PUBLISHED' }, { status: 201 });
  } catch (error) {
    console.error('[reports] submit failed:', error instanceof Error ? error.message : error);
    return jsonError(500, 'Could not save your report. Please try again.');
  }
}

/** Adds the AI severity label and flags. It never hides or holds back a report. */
async function triageReport(
  reportId: string,
  input: SubmitReportInput,
  project: { name: string; status: string; progress: number },
  activeFlags: string[],
  photos: ProcessedPhoto[],
  localFlags: ReportFlag[]
): Promise<void> {
  try {
    const triage = await runTriage(
      {
        kind: input.kind,
        issueTypes: input.issueTypes,
        rating: input.rating ?? null,
        comment: input.comment,
        projectName: project.name,
        projectStatus: project.status,
        projectProgress: project.progress,
        activeFlags,
      },
      photos[0]?.triageJpeg ?? null
    );
    const flags: ReportFlag[] = [...new Set([...localFlags, ...(triage?.flags ?? []), ...(triage ? [] : ['triage_failed' as const])])];

    await prisma.citizenReport.update({
      where: { id: reportId },
      data: {
        aiSeverity: triage?.severity ?? null,
        aiRationale: triage?.rationale ?? null,
        aiFlags: flags,
        aiTriagedAt: new Date(),
      },
    });
  } catch (err) {
    // The report is already public; it just has no severity label.
    console.error(`[reports] triage for ${reportId} failed:`, err instanceof Error ? err.message : err);
  }
}
