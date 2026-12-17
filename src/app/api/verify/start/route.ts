import { prisma } from '@/lib/prisma';
import { env } from '@/lib/env';
import { getClientIp, jsonError, readJson } from '@/lib/api';
import { DEMO_EMAIL } from '@/lib/constants';
import { isBotRequest } from '@/lib/bot-check';
import { limit, tooManyRequests } from '@/lib/rate-limit';
import { isDisposableDomain, maskEmail, normalizeEmail } from '@/lib/reporter/email';
import { hmacEmail } from '@/lib/reporter/hmac';
import { OTP_TTL_MS, prismaOtpStore, startChallenge } from '@/lib/reporter/otp';
import { sendOtpEmail } from '@/lib/reporter/mailer';

/**
 * POST /api/verify/start { email, lang? }
 * Emails a 6-digit code. Every check runs before the email goes out:
 * BotID, address format, throwaway inboxes, per-IP, per-address and global daily limits.
 */
export async function POST(request: Request) {
  try {
    if (await isBotRequest()) return jsonError(403, 'Access denied.');

    const body = await readJson<{ email?: unknown; lang?: unknown }>(request);
    if (!body.ok) return body.response;

    const email = normalizeEmail(body.data.email);
    if (!email) return jsonError(400, 'Enter a valid email address, like juan@gmail.com.');
    if (isDisposableDomain(email.domain)) {
      return jsonError(400, 'Use an email address you keep. Temporary inboxes are not accepted.', { reason: 'disposable' });
    }
    const lang = body.data.lang === 'fil' ? 'fil' : 'en';

    const secret = env.PHONE_HASH_SECRET();
    const identityHmac = hmacEmail(email.canonical, secret);
    const isDemo = env.DEMO_OTP_ALLOWED() && email.address === DEMO_EMAIL;

    const ip = getClientIp(request);
    // Rate-limit keys use the HMAC, never the raw address.
    for (const [name, key] of [
      ['otpIp', ip],
      ['otpAddress', identityHmac],
      ['otpAddressDaily', identityHmac],
    ] as const) {
      const res = await limit(name, key);
      if (!res.success) return tooManyRequests(res.retryAfter, 'Too many code requests. Please wait and try again.');
    }

    const reporter = await prisma.reporter.findUnique({
      where: { identityHmac },
      select: { blockedAt: true },
    });
    if (reporter?.blockedAt) {
      return jsonError(403, 'This email address can no longer submit reports.');
    }

    if (!isDemo) {
      const global = await limit('emailGlobal', 'all');
      if (!global.success) {
        console.error('[verify/start] global daily email cap reached');
        return tooManyRequests(global.retryAfter, 'Verification is busy right now. Please try again later.');
      }
    }

    const { code } = await startChallenge(prismaOtpStore(prisma), identityHmac, secret);
    const ttlMinutes = Math.round(OTP_TTL_MS / 60_000);
    const masked = maskEmail(email.address);

    if (isDemo) {
      return Response.json({ sent: true, demo: true, code, maskedEmail: masked, ttlMinutes });
    }

    const sent = await sendOtpEmail(email.address, code, ttlMinutes, lang);
    if (!sent.ok) return jsonError(502, "We couldn't send the email. Please try again.");

    return Response.json({ sent: true, maskedEmail: masked, ttlMinutes });
  } catch (error) {
    console.error('[verify/start] failed:', error instanceof Error ? error.message : error);
    return jsonError(500, 'Could not start verification.');
  }
}
