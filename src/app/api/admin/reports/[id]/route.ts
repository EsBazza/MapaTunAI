import { prisma } from '@/lib/prisma';
import { jsonError, readJson } from '@/lib/api';
import { requireAdmin } from '@/lib/admin/session';
import { moderateReport, type ModerationAction } from '@/lib/reports/aggregate';

const ACTIONS: readonly ModerationAction[] = ['publish', 'hide', 'reject', 'restore'];
const NOTE_MAX = 500;

/** POST /api/admin/reports/[id] {action, note}: publish, hide, reject or restore a report. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;
  try {
    const { id } = await params;
    const body = await readJson<{ action?: unknown; note?: unknown }>(request);
    if (!body.ok) return body.response;

    const action = body.data.action;
    if (typeof action !== 'string' || !(ACTIONS as readonly string[]).includes(action)) {
      return jsonError(400, 'Unknown action.');
    }
    const note = typeof body.data.note === 'string' ? body.data.note.trim().slice(0, NOTE_MAX) || null : null;
    // Taking a report down must say why, so the decision can be reviewed later.
    if ((action === 'hide' || action === 'reject') && !note) {
      return jsonError(400, 'Add a short note saying why.');
    }

    const done = await moderateReport(prisma, {
      reportId: id,
      action: action as ModerationAction,
      moderatorId: auth.session.id,
      note,
    });
    if (!done) {
      const exists = await prisma.citizenReport.findUnique({ where: { id }, select: { status: true } });
      return exists
        ? jsonError(409, `This report is already ${exists.status.toLowerCase()}.`, { status: exists.status })
        : jsonError(404, 'Report not found.');
    }
    const updated = await prisma.citizenReport.findUnique({ where: { id }, select: { status: true } });
    return Response.json({ ok: true, status: updated?.status }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('[admin/reports/id] failed:', error instanceof Error ? error.message : error);
    return jsonError(500, 'Could not update the report.');
  }
}
