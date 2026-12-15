import { get } from '@vercel/blob';
import { prisma } from '@/lib/prisma';
import { isBlobConfigured } from '@/lib/reports/photos';

const notFound = () => new Response('Not found', { status: 404, headers: { 'Cache-Control': 'public, s-maxage=60' } });

/**
 * GET /api/location-photos/[proposalId]
 * The EXIF-free photo a visitor took when placing a pin. Public only once the
 * spot is part of a crowd fix; a spot still waiting for a second visitor stays private.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ proposalId: string }> }) {
  try {
    const { proposalId } = await params;
    if (!/^[A-Za-z0-9_-]{8,40}$/.test(proposalId)) return notFound();

    const proposal = await prisma.locationProposal.findFirst({
      where: { id: proposalId, fixId: { not: null } },
      select: { publicPathname: true },
    });
    if (!proposal) return notFound();
    if (!isBlobConfigured()) return new Response('Photo storage is not set up', { status: 503 });

    const blob = await get(proposal.publicPathname, { access: 'private' });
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
    console.error('[location-photos] failed:', error instanceof Error ? error.message : error);
    return new Response('Error', { status: 500, headers: { 'Cache-Control': 'no-store' } });
  }
}
