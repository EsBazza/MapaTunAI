import jwt from 'jsonwebtoken';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { env } from '@/lib/env';

export const REPORTER_COOKIE = 'mtn_reporter';
/** One email verification lasts this long on a device. */
export const VERIFICATION_TTL_DAYS = 30;
const TTL_SECONDS = VERIFICATION_TTL_DAYS * 24 * 60 * 60;

interface SessionClaims {
  sub: string; // Reporter.id
  v: 1;
}

export function signReporterToken(reporterId: string, secret: string): string {
  return jwt.sign({ v: 1 } satisfies Omit<SessionClaims, 'sub'>, secret, {
    subject: reporterId,
    expiresIn: TTL_SECONDS,
    algorithm: 'HS256',
  });
}

/** Returns the reporter id, or null for a missing, forged or expired token. */
export function verifyReporterToken(token: string | undefined, secret: string): string | null {
  if (!token) return null;
  try {
    const claims = jwt.verify(token, secret, { algorithms: ['HS256'] }) as jwt.JwtPayload;
    return claims.v === 1 && typeof claims.sub === 'string' ? claims.sub : null;
  } catch {
    return null;
  }
}

/** Route handlers only (cookies can't be set after streaming starts). */
export async function setReporterCookie(reporterId: string): Promise<Date> {
  const store = await cookies();
  store.set(REPORTER_COOKIE, signReporterToken(reporterId, env.REPORTER_SESSION_SECRET()), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: TTL_SECONDS,
  });
  return new Date(Date.now() + TTL_SECONDS * 1000);
}

export async function clearReporterCookie(): Promise<void> {
  (await cookies()).delete(REPORTER_COOKIE);
}

export interface ReporterSession {
  reporterId: string;
  expiresAt: Date;
}

/**
 * The current device's verified reporter, or null. Re-checks the database so a
 * blocked reporter loses access at once, even with a valid cookie.
 */
export async function getReporterSession(): Promise<ReporterSession | null> {
  const token = (await cookies()).get(REPORTER_COOKIE)?.value;
  const reporterId = verifyReporterToken(token, env.REPORTER_SESSION_SECRET());
  if (!reporterId) return null;

  const reporter = await prisma.reporter.findUnique({
    where: { id: reporterId },
    select: { id: true, verifiedAt: true, blockedAt: true },
  });
  if (!reporter || reporter.blockedAt) return null;

  const expiresAt = new Date(reporter.verifiedAt.getTime() + TTL_SECONDS * 1000);
  if (expiresAt.getTime() <= Date.now()) return null;
  return { reporterId: reporter.id, expiresAt };
}
