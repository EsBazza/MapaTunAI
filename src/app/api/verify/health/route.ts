/**
 * GET /api/verify/health — Bearer CRON_SECRET only.
 * Whether the SMS provider accepts our key and how many credits are left, so
 * the owner can check texts will go out without sending one or seeing the key.
 */
import { env } from '@/lib/env';
import { smsHealth } from '@/lib/reporter/sms';

export async function GET(request: Request) {
  if (request.headers.get('authorization') !== `Bearer ${env.CRON_SECRET()}`) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const sms = await smsHealth();
  return Response.json({ sms }, { status: sms.ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } });
}
