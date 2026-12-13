import jwt from 'jsonwebtoken';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { env } from '@/lib/env';
import { jsonError } from '@/lib/api';

export const ADMIN_COOKIE = 'mtn_admin';
export const ADMIN_SESSION_HOURS = 12;
/** Only these AgencyAccount roles may use the moderation console. */
export const MODERATOR_ROLES = ['MODERATOR', 'ADMIN'] as const;
export type ModeratorRole = (typeof MODERATOR_ROLES)[number];

export interface AdminSession {
  id: string;
  email: string;
  role: ModeratorRole;
}

export function isModeratorRole(role: string): role is ModeratorRole {
  return (MODERATOR_ROLES as readonly string[]).includes(role);
}

export function signAdminToken(accountId: string, secret: string): string {
  return jwt.sign({ v: 1, aud: 'mtn-admin' }, secret, {
    subject: accountId,
    expiresIn: ADMIN_SESSION_HOURS * 60 * 60,
    algorithm: 'HS256',
  });
}

export function verifyAdminToken(token: string | undefined, secret: string): string | null {
  if (!token) return null;
  try {
    const claims = jwt.verify(token, secret, { algorithms: ['HS256'], audience: 'mtn-admin' }) as jwt.JwtPayload;
    return claims.v === 1 && typeof claims.sub === 'string' ? claims.sub : null;
  } catch {
    return null;
  }
}

/** Route handlers only. */
export async function setAdminCookie(accountId: string): Promise<void> {
  const store = await cookies();
  store.set(ADMIN_COOKIE, signAdminToken(accountId, env.ADMIN_SESSION_SECRET()), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    // Strict: the console never needs the cookie on a cross-site navigation.
    sameSite: 'strict',
    path: '/',
    maxAge: ADMIN_SESSION_HOURS * 60 * 60,
  });
}

export async function clearAdminCookie(): Promise<void> {
  (await cookies()).delete(ADMIN_COOKIE);
}

/**
 * The signed-in moderator, re-checked against the database on every call so a
 * deleted account or changed role takes effect immediately.
 */
export async function getAdminSession(): Promise<AdminSession | null> {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  const id = verifyAdminToken(token, env.ADMIN_SESSION_SECRET());
  if (!id) return null;
  const account = await prisma.agencyAccount.findUnique({ where: { id }, select: { id: true, email: true, role: true } });
  if (!account || !isModeratorRole(account.role)) return null;
  return { id: account.id, email: account.email, role: account.role };
}

/** For admin pages (Server Components): sends signed-out visitors to the login page. */
export async function verifyAdminPage(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) redirect('/admin/login');
  return session;
}

/**
 * For /api/admin/* handlers. Mutating requests must also come from this site:
 * SameSite=strict already blocks cross-site cookies; the Origin check is a second lock.
 */
export async function requireAdmin(
  request: Request
): Promise<{ ok: true; session: AdminSession } | { ok: false; response: Response }> {
  if (request.method !== 'GET' && request.method !== 'HEAD' && !isSameOrigin(request)) {
    return { ok: false, response: jsonError(403, 'Cross-site request refused.') };
  }
  const session = await getAdminSession();
  if (!session) return { ok: false, response: jsonError(401, 'Sign in to the moderation console.') };
  return { ok: true, session };
}

export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try {
    const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
