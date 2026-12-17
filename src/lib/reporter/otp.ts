import crypto from 'crypto';
import type { PrismaClient } from '@prisma/client';
import { hmacCode, safeEqualHex } from './hmac';

export const OTP_TTL_MS = 5 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;

export interface OpenChallenge {
  id: string;
  codeHmac: string;
  attempts: number;
  expiresAt: Date;
}

/** The few DB operations OTP needs, so the logic can be unit-tested without Postgres. */
export interface OtpStore {
  /** Close every open challenge for this reporter, then open a new one. */
  replaceOpen(identityHmac: string, codeHmac: string, expiresAt: Date): Promise<void>;
  findLatestOpen(identityHmac: string): Promise<OpenChallenge | null>;
  /** Atomically attempts += 1 if attempts < max. False when no attempts are left. */
  claimAttempt(id: string, max: number): Promise<boolean>;
  /** Atomically mark consumed if it is still open. False if someone else got there first. */
  consume(id: string): Promise<boolean>;
}

export function generateOtpCode(): string {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
}

export async function startChallenge(
  store: OtpStore,
  identityHmac: string,
  secret: string,
  now = new Date()
): Promise<{ code: string; expiresAt: Date }> {
  const code = generateOtpCode();
  const expiresAt = new Date(now.getTime() + OTP_TTL_MS);
  await store.replaceOpen(identityHmac, hmacCode(identityHmac, code, secret), expiresAt);
  return { code, expiresAt };
}

export type ConfirmResult =
  | { ok: true }
  | { ok: false; reason: 'expired' | 'locked' }
  | { ok: false; reason: 'invalid'; attemptsLeft: number };

export async function confirmChallenge(
  store: OtpStore,
  identityHmac: string,
  code: string,
  secret: string,
  now = new Date()
): Promise<ConfirmResult> {
  if (!/^\d{6}$/.test(code)) {
    // Malformed input still costs an attempt, so it can't be used to probe for free.
    code = '';
  }
  const challenge = await store.findLatestOpen(identityHmac);
  if (!challenge || challenge.expiresAt.getTime() <= now.getTime()) {
    return { ok: false, reason: 'expired' };
  }

  // Spend the attempt BEFORE comparing. With compare-then-increment, many
  // parallel requests could all read attempts=0 and each get a free guess.
  const claimed = await store.claimAttempt(challenge.id, OTP_MAX_ATTEMPTS);
  if (!claimed) return { ok: false, reason: 'locked' };

  const matches = code !== '' && safeEqualHex(hmacCode(identityHmac, code, secret), challenge.codeHmac);
  if (!matches) {
    const attemptsLeft = Math.max(0, OTP_MAX_ATTEMPTS - (challenge.attempts + 1));
    return attemptsLeft === 0 ? { ok: false, reason: 'locked' } : { ok: false, reason: 'invalid', attemptsLeft };
  }

  // Single use: only one request can consume it.
  const consumed = await store.consume(challenge.id);
  return consumed ? { ok: true } : { ok: false, reason: 'expired' };
}

export function prismaOtpStore(db: PrismaClient): OtpStore {
  return {
    async replaceOpen(identityHmac, codeHmac, expiresAt) {
      await db.$transaction([
        db.otpChallenge.updateMany({
          where: { identityHmac, consumedAt: null },
          data: { consumedAt: new Date() },
        }),
        db.otpChallenge.create({ data: { identityHmac, codeHmac, expiresAt } }),
      ]);
    },
    findLatestOpen(identityHmac) {
      return db.otpChallenge.findFirst({
        where: { identityHmac, consumedAt: null },
        orderBy: { createdAt: 'desc' },
        select: { id: true, codeHmac: true, attempts: true, expiresAt: true },
      });
    },
    async claimAttempt(id, max) {
      const { count } = await db.otpChallenge.updateMany({
        where: { id, consumedAt: null, attempts: { lt: max } },
        data: { attempts: { increment: 1 } },
      });
      return count === 1;
    },
    async consume(id) {
      const { count } = await db.otpChallenge.updateMany({
        where: { id, consumedAt: null },
        data: { consumedAt: new Date() },
      });
      return count === 1;
    },
  };
}
