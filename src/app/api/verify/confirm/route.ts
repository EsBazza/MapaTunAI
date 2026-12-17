import { prisma } from '@/lib/prisma';
import { env } from '@/lib/env';
import { getClientIp, jsonError, readJson } from '@/lib/api';
import { limit, tooManyRequests } from '@/lib/rate-limit';
import { normalizeEmail } from '@/lib/reporter/email';
import { hmacEmail } from '@/lib/reporter/hmac';
import { confirmChallenge, prismaOtpStore } from '@/lib/reporter/otp';
import { setReporterCookie } from '@/lib/reporter/session';

/**
 * POST /api/verify/confirm { email, code }
 * On success, marks this device as verified for 30 days (httpOnly cookie).
 */
export async function POST(request: Request) {
  try {
    const rl = await limit('verifyIp', getClientIp(request));
    if (!rl.success) return tooManyRequests(rl.retryAfter);

    const body = await readJson<{ email?: unknown; code?: unknown }>(request);
    if (!body.ok) return body.response;

    const email = normalizeEmail(body.data.email);
    const code = typeof body.data.code === 'string' ? body.data.code.trim() : '';
    if (!email) return jsonError(400, 'Enter a valid email address.');

    const secret = env.PHONE_HASH_SECRET();
    const identityHmac = hmacEmail(email.canonical, secret);
    const result = await confirmChallenge(prismaOtpStore(prisma), identityHmac, code, secret);

    if (!result.ok) {
      switch (result.reason) {
        case 'expired':
          return jsonError(410, 'That code has expired. Request a new one.', { reason: 'expired' });
        case 'locked':
          return jsonError(429, 'Too many wrong codes. Request a new one.', { reason: 'locked' });
        case 'invalid':
          return jsonError(401, 'That code is not right.', { reason: 'invalid', attemptsLeft: result.attemptsLeft });
      }
    }

    const now = new Date();
    const reporter = await prisma.reporter.upsert({
      where: { identityHmac },
      create: { identityHmac, verifiedAt: now },
      update: { verifiedAt: now },
      select: { id: true, blockedAt: true },
    });
    if (reporter.blockedAt) {
      return jsonError(403, 'This email address can no longer submit reports.');
    }

    const expiresAt = await setReporterCookie(reporter.id);
    // The id is only returned to this device (it names the private upload folder); it is never shown publicly.
    return Response.json({ verified: true, reporterId: reporter.id, expiresAt: expiresAt.toISOString() });
  } catch (error) {
    console.error('[verify/confirm] failed:', error instanceof Error ? error.message : error);
    return jsonError(500, 'Could not confirm the code.');
  }
}
