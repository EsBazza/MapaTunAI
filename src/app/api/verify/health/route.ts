/**
 * GET /api/verify/health — Bearer CRON_SECRET only.
 * Whether Gmail accepts our sign-in, so the owner can check codes will go out
 * without sending one or seeing the password.
 */
import { env } from '@/lib/env';
import { emailHealth } from '@/lib/reporter/mailer';

export async function GET(request: Request) {
  if (request.headers.get('authorization') !== `Bearer ${env.CRON_SECRET()}`) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const email = await emailHealth();
  return Response.json({ email }, { status: email.ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } });
}
