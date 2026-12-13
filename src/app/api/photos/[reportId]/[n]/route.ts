import { get } from '@vercel/blob';
import { prisma } from '@/lib/prisma';
import { MAX_PHOTOS } from '@/lib/reports/constants';
import { isBlobConfigured } from '@/lib/reports/photos';

const notFound = () => new Response('Not found', { status: 404, headers: { 'Cache-Control': 'public, s-maxage=60' } });

/**
 * GET /api/photos/[reportId]/[n]
 * Streams the EXIF-free public copy of a photo, only while its report is
 * PUBLISHED. Photos live in a private store, so hiding a report takes the
 * photo down too (the CDN copy expires within the hour).
 */
export async function GET(_request: Request, { params }: { params: Promise<{ reportId: string; n: string }> }) {
  try {
    const { reportId, n } = await params;
    const position = Number(n);
    if (!/^[A-Za-z0-9_-]{8,40}$/.test(reportId) || !Number.isInteger(position) || position < 0 || position >= MAX_PHOTOS) {
      return notFound();
    }

    const photo = await prisma.reportPhoto.findFirst({
      where: { reportId, position, report: { status: 'PUBLISHED' } },
      select: { publicPathname: true },
    });
    if (!photo) return notFound();
    if (!isBlobConfigured()) return new Response('Photo storage is not set up', { status: 503 });

    const blob = await get(photo.publicPathname, { access: 'private' });
    if (!blob || blob.statusCode !== 200) return notFound();

    return new Response(blob.stream, {
      headers: {
        'Content-Type': 'image/jpeg',
        'Content-Length': String(blob.blob.size),
        'Cache-Control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400',
        'X-Content-Type-Options': 'nosniff',
        'Content-Disposition': 'inline',
      },
    });
  } catch (error) {
    console.error('[photos] failed:', error instanceof Error ? error.message : error);
    return new Response('Error', { status: 500, headers: { 'Cache-Control': 'no-store' } });
  }
}
