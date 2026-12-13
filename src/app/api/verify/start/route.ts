import { prisma } from '@/lib/prisma';
import { env } from '@/lib/env';
import { getClientIp, jsonError, readJson } from '@/lib/api';
import { DEMO_PHONE_NUMBER } from '@/lib/constants';
import { isBotRequest } from '@/lib/bot-check';
import { limit, tooManyRequests } from '@/lib/rate-limit';
import { normalizePhPhone, maskPhone } from '@/lib/reporter/phone';
import { hmacPhone } from '@/lib/reporter/hmac';
import { OTP_TTL_MS, prismaOtpStore, startChallenge } from '@/lib/reporter/otp';
import { sendOtpSms } from '@/lib/reporter/sms';

/**
 * POST /api/verify/start { phone }
 * Texts a 6-digit code. Every check runs before the SMS is paid for:
 * BotID, phone format, per-IP, per-phone and global daily limits.
 */
export async function POST(request: Request) {
  try {
    if (await isBotRequest()) return jsonError(403, 'Access denied.');

    const body = await readJson<{ phone?: unknown }>(request);
    if (!body.ok) return body.response;

    const phone = normalizePhPhone(body.data.phone);
    if (!phone) {
      return jsonError(400, 'Enter a Philippine mobile number, like 0917 123 4567.');
    }

    const secret = env.PHONE_HASH_SECRET();
    const phoneHmac = hmacPhone(phone, secret);
    const isDemo = env.DEMO_OTP_ALLOWED() && phone === DEMO_PHONE_NUMBER;

    const ip = getClientIp(request);
    // Rate-limit keys use the HMAC, never the raw number.
    for (const [name, key] of [
      ['otpIp', ip],
      ['otpPhone', phoneHmac],
      ['otpPhoneDaily', phoneHmac],
    ] as const) {
      const res = await limit(name, key);
      if (!res.success) return tooManyRequests(res.retryAfter, 'Too many code requests. Please wait and try again.');
    }

    const reporter = await prisma.reporter.findUnique({
      where: { phoneHmac },
      select: { blockedAt: true },
    });
    if (reporter?.blockedAt) {
      return jsonError(403, 'This number can no longer submit reports.');
    }

    if (!isDemo) {
      const global = await limit('smsGlobal', 'all');
      if (!global.success) {
        console.error('[verify/start] global daily SMS cap reached');
        return tooManyRequests(global.retryAfter, 'Verification is busy right now. Please try again later.');
      }
    }

    const { code } = await startChallenge(prismaOtpStore(prisma), phoneHmac, secret);
    const ttlMinutes = Math.round(OTP_TTL_MS / 60_000);

    if (isDemo) {
      return Response.json({ sent: true, demo: true, code, maskedPhone: maskPhone(phone), ttlMinutes });
    }

    const sent = await sendOtpSms(phone, code, ttlMinutes);
    if (!sent) return jsonError(502, "We couldn't send the text message. Please try again.");

    return Response.json({ sent: true, maskedPhone: maskPhone(phone), ttlMinutes });
  } catch (error) {
    console.error('[verify/start] failed:', error instanceof Error ? error.message : error);
    return jsonError(500, 'Could not start verification.');
  }
}
