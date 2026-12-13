import { prisma } from '@/lib/prisma';
import { jsonError, readJson } from '@/lib/api';
import { requireAdmin } from '@/lib/admin/session';
import { moderateReport } from '@/lib/reports/aggregate';

const REASON_MAX = 500;

/**
 * POST /api/admin/reporters/[id] {action: 'block' | 'unblock', reason, hideReports?}
 * Blocking stops new codes, reports and confirmations from this number. With
 * hideReports, every pending or published report from it is hidden as well.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;
  try {
    const { id } = await params;
    const body = await readJson<{ action?: unknown; reason?: unknown; hideReports?: unknown }>(request);
    if (!body.ok) return body.response;
    const { action } = body.data;
    const reason = typeof body.data.reason === 'string' ? body.data.reason.trim().slice(0, REASON_MAX) : '';

    const reporter = await prisma.reporter.findUnique({ where: { id }, select: { id: true } });
    if (!reporter) return jsonError(404, 'Reporter not found.');

    if (action === 'unblock') {
      await prisma.reporter.update({ where: { id }, data: { blockedAt: null, blockedReason: null } });
      return Response.json({ ok: true, blocked: false, hidden: 0 });
    }
    if (action !== 'block') return jsonError(400, 'Unknown action.');
    if (!reason) return jsonError(400, 'Add a short reason for blocking.');

    await prisma.reporter.update({ where: { id }, data: { blockedAt: new Date(), blockedReason: reason } });

    let hidden = 0;
    if (body.data.hideReports === true) {
      const reports = await prisma.citizenReport.findMany({
        where: { reporterId: id, status: { in: ['PENDING', 'PUBLISHED'] } },
        select: { id: true },
      });
      for (const r of reports) {
        const ok = await moderateReport(prisma, {
          reportId: r.id,
          action: 'hide',
          moderatorId: auth.session.id,
          note: `Reporter blocked: ${reason}`,
        });
        if (ok) hidden++;
      }
    }
    return Response.json({ ok: true, blocked: true, hidden }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('[admin/reporters] failed:', error instanceof Error ? error.message : error);
    return jsonError(500, 'Could not update the reporter.');
  }
}
