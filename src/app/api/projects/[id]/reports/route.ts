import { prisma } from '@/lib/prisma';
import { isValidProjectId, jsonError, parsePagination } from '@/lib/api';
import { PUBLIC_REPORT_SELECT, toPublicReport } from '@/lib/reports/public';

/**
 * GET /api/projects/[id]/reports?page=&limit=
 * Published citizen reports only, newest first. Never cached, so a report
 * appears as soon as it is published or disappears as soon as it is hidden.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: rawId } = await params;
    const projectId = decodeURIComponent(rawId).trim();
    if (!isValidProjectId(projectId)) return jsonError(400, 'That is not a valid project ID.');

    const { page, limit, skip } = parsePagination(new URL(request.url).searchParams, { defaultLimit: 20, maxLimit: 50 });
    const where = { projectId, status: 'PUBLISHED' as const };

    const [rows, total, stats, progress] = await Promise.all([
      prisma.citizenReport.findMany({
        where,
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
        select: PUBLIC_REPORT_SELECT,
      }),
      prisma.citizenReport.count({ where }),
      prisma.citizenReport.groupBy({ by: ['kind'], where, _count: { _all: true }, _avg: { rating: true } }),
      prisma.citizenReport.aggregate({ where: { ...where, progressEstimate: { not: null } }, _avg: { progressEstimate: true }, _count: { progressEstimate: true } }),
    ]);

    const problems = stats.find((s) => s.kind === 'PROBLEM')?._count._all ?? 0;
    const checks = stats.find((s) => s.kind === 'CHECK');
    return Response.json(
      {
        reports: rows.map(toPublicReport),
        summary: {
          total,
          problems,
          checks: checks?._count._all ?? 0,
          avgRating: checks?._avg.rating != null ? Math.round(checks._avg.rating * 10) / 10 : null,
          avgProgress: progress._avg.progressEstimate != null ? Math.round(progress._avg.progressEstimate) : null,
          progressReports: progress._count.progressEstimate,
        },
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('[projects/reports] failed:', error instanceof Error ? error.message : error);
    return jsonError(500, 'Could not load reports.');
  }
}
