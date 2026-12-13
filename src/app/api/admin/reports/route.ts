import { prisma } from '@/lib/prisma';
import { jsonError, parsePagination } from '@/lib/api';
import { requireAdmin } from '@/lib/admin/session';
import { isQueueStatus, loadQueue } from '@/lib/admin/queue';

/** GET /api/admin/reports?status=PENDING&page=1: the moderation queue. */
export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;
  try {
    const params = new URL(request.url).searchParams;
    const status = params.get('status') ?? 'PENDING';
    if (!isQueueStatus(status)) return jsonError(400, 'Unknown status.');
    const { page, limit, skip } = parsePagination(params, { defaultLimit: 20, maxLimit: 50 });

    const { items, total, counts } = await loadQueue(prisma, { status, skip, take: limit });
    return Response.json(
      { items, counts, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    console.error('[admin/reports] failed:', error instanceof Error ? error.message : error);
    return jsonError(500, 'Could not load the queue.');
  }
}
