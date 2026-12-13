import { get } from '@vercel/blob';
import sharp from 'sharp';
import { prisma } from '@/lib/prisma';
import { jsonError } from '@/lib/api';
import { requireAdmin } from '@/lib/admin/session';
import { isBlobConfigured, readCapped } from '@/lib/reports/photos';
import { MAX_PHOTO_BYTES } from '@/lib/reports/constants';

const ORIGINAL_MAX_EDGE = 2400;
const HEADERS = {
  'Content-Type': 'image/jpeg',
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
};

/**
 * GET /api/admin/photos/[photoId]?v=original|public
 * Moderators can see a photo whatever the report's status. "original" is the
 * uploaded file re-encoded at up to 2400 px (function responses are capped at
 * 4.5 MB); its camera time and GPS are shown from the database instead.
 */
export async function GET(request: Request, { params }: { params: Promise<{ photoId: string }> }) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;
  if (!isBlobConfigured()) return jsonError(503, 'Photo storage is not configured.');
  try {
    const { photoId } = await params;
    const variant = new URL(request.url).searchParams.get('v') === 'original' ? 'original' : 'public';
    const photo = await prisma.reportPhoto.findUnique({
      where: { id: photoId },
      select: { originalPathname: true, publicPathname: true },
    });
    if (!photo) return jsonError(404, 'Photo not found.');

    const blob = await get(variant === 'original' ? photo.originalPathname : photo.publicPathname, { access: 'private' });
    if (!blob || blob.statusCode !== 200 || !blob.stream) return jsonError(404, 'Photo not found.');

    if (variant === 'public') return new Response(blob.stream, { headers: HEADERS });

    const input = await readCapped(blob.stream, MAX_PHOTO_BYTES);
    const jpeg = await sharp(input, { failOn: 'error' })
      .rotate()
      .resize({ width: ORIGINAL_MAX_EDGE, height: ORIGINAL_MAX_EDGE, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 88, mozjpeg: true })
      .toBuffer();
    return new Response(new Uint8Array(jpeg), { headers: HEADERS });
  } catch (error) {
    console.error('[admin/photos] failed:', error instanceof Error ? error.message : error);
    return jsonError(500, 'Could not load the photo.');
  }
}
