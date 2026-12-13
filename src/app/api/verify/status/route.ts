import { jsonError } from '@/lib/api';
import { clearReporterCookie, getReporterSession } from '@/lib/reporter/session';

const NO_STORE = { 'Cache-Control': 'private, no-store' };

/** GET /api/verify/status: is this device verified, and until when? */
export async function GET() {
  try {
    const session = await getReporterSession();
    return Response.json(
      session
        ? { verified: true, reporterId: session.reporterId, expiresAt: session.expiresAt.toISOString() }
        : { verified: false },
      { headers: NO_STORE }
    );
  } catch (error) {
    console.error('[verify/status] failed:', error instanceof Error ? error.message : error);
    return jsonError(500, 'Could not check verification.');
  }
}

/** DELETE /api/verify/status: forget this device ("sign out"). */
export async function DELETE() {
  await clearReporterCookie();
  return Response.json({ verified: false }, { headers: NO_STORE });
}
