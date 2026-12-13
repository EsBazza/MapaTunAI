import { issueSignedToken } from '@vercel/blob';
import {
  handleUpload,
  handleUploadPresigned,
  type HandleUploadBody,
  type HandleUploadPresignedBody,
} from '@vercel/blob/client';
import { prisma } from '@/lib/prisma';
import { jsonError } from '@/lib/api';
import { isPlaceholderCoords } from '@/lib/coords';
import { limit, tooManyRequests } from '@/lib/rate-limit';
import { getReporterSession } from '@/lib/reporter/session';
import { ALLOWED_PHOTO_TYPES, MAX_PHOTO_BYTES, parseOriginalPathname } from '@/lib/reports/constants';
import { isBlobConfigured } from '@/lib/reports/photos';

const TOKEN_TTL_MS = 10 * 60 * 1000;

class UploadRefused extends Error {}

/**
 * Which browser upload protocol the store supports:
 * - "client-token": a read-write token is set → browser uses upload()
 * - "presigned": OIDC-connected store (needs BLOB_WEBHOOK_PUBLIC_KEY) → uploadPresigned()
 */
type UploadMode = 'client-token' | 'presigned';
function uploadMode(): UploadMode | null {
  if (process.env.BLOB_READ_WRITE_TOKEN) return 'client-token';
  if (isBlobConfigured() && process.env.BLOB_WEBHOOK_PUBLIC_KEY) return 'presigned';
  return null;
}

/** Only this reporter's folder, only real projects with a confirmed location, never multipart. */
async function authorizePath(pathname: string, reporterId: string, multipart: boolean): Promise<void> {
  const parsed = parseOriginalPathname(pathname);
  if (!parsed || parsed.reporterId !== reporterId || multipart) {
    throw new UploadRefused('That upload path is not allowed.');
  }
  const project = await prisma.project.findUnique({
    where: { id: parsed.projectId },
    select: { gpsLat: true, gpsLng: true },
  });
  if (!project) throw new UploadRefused('Project not found.');
  if (isPlaceholderCoords(project.gpsLat, project.gpsLng)) {
    throw new UploadRefused("This project's location is not confirmed, so reports are turned off for it.");
  }
}

const CONSTRAINTS = {
  allowedContentTypes: [...ALLOWED_PHOTO_TYPES],
  maximumSizeInBytes: MAX_PHOTO_BYTES,
  addRandomSuffix: false,
  allowOverwrite: false,
};

/** GET /api/reports/upload → { mode } so the browser picks upload() or uploadPresigned(). */
export async function GET() {
  return Response.json({ mode: uploadMode() }, { headers: { 'Cache-Control': 'no-store' } });
}

/**
 * POST /api/reports/upload
 * Lets the browser upload a photo straight to private Vercel Blob storage, so
 * photos never pass through this function (no 4.5 MB request limit). Only
 * verified reporters, only into originals/{projectId}/{theirReporterId}/{uuid}.{ext},
 * only JPEG/PNG/WebP up to 15 MB, token valid for 10 minutes.
 */
export async function POST(request: Request) {
  try {
    const mode = uploadMode();
    if (!mode) return jsonError(503, 'Photo uploads are not set up yet.');

    const session = await getReporterSession();
    if (!session) return jsonError(401, 'Verify your phone number first.', { reason: 'unverified' });

    const rl = await limit('upload', session.reporterId);
    if (!rl.success) return tooManyRequests(rl.retryAfter, 'Too many photo uploads. Please try again later.');

    const body = (await request.json().catch(() => null)) as { type?: unknown } | null;
    const validUntil = Date.now() + TOKEN_TTL_MS;

    // No upload-completed callbacks are configured: photos are processed when the report is submitted.
    if (mode === 'client-token' && body?.type === 'blob.generate-client-token') {
      const result = await handleUpload({
        body: body as HandleUploadBody,
        request,
        onBeforeGenerateToken: async (pathname, _clientPayload, multipart) => {
          await authorizePath(pathname, session.reporterId, multipart);
          return { ...CONSTRAINTS, validUntil };
        },
      });
      return Response.json(result);
    }

    if (mode === 'presigned' && body?.type === 'blob.generate-presigned-url') {
      const result = await handleUploadPresigned({
        body: body as HandleUploadPresignedBody,
        request,
        getSignedToken: async (pathname, _clientPayload, multipart) => {
          await authorizePath(pathname, session.reporterId, multipart);
          const token = await issueSignedToken({
            pathname,
            operations: ['put'],
            validUntil,
            allowedContentTypes: CONSTRAINTS.allowedContentTypes,
            maximumSizeInBytes: CONSTRAINTS.maximumSizeInBytes,
          });
          return { token, urlOptions: { ...CONSTRAINTS, validUntil } };
        },
      });
      return Response.json(result);
    }

    return jsonError(400, 'Invalid upload request.');
  } catch (error) {
    if (error instanceof UploadRefused) return jsonError(400, error.message);
    console.error('[reports/upload] failed:', error instanceof Error ? error.message : error);
    return jsonError(500, 'Could not start the photo upload.');
  }
}
