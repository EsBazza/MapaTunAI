import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { getClientIp, jsonError, readJson } from '@/lib/api';
import { limit, tooManyRequests } from '@/lib/rate-limit';
import { clearAdminCookie, isModeratorRole, isSameOrigin, setAdminCookie } from '@/lib/admin/session';

const NO_STORE = { 'Cache-Control': 'private, no-store' };
// Compared against when the email is unknown, so both cases take the same time.
const DUMMY_HASH = '$2b$12$grJjMJ5M5cV0WYWn//SP7uKI2pMZ57TE5pqs0.ik4TtXB9xlMyl2e';

/** POST /api/admin/login {email, password}: moderator sign-in. */
export async function POST(request: Request) {
  try {
    if (!isSameOrigin(request)) return jsonError(403, 'Cross-site request refused.');

    const body = await readJson<{ email?: unknown; password?: unknown }>(request);
    if (!body.ok) return body.response;
    const email = typeof body.data.email === 'string' ? body.data.email.trim().toLowerCase().slice(0, 254) : '';
    const password = typeof body.data.password === 'string' ? body.data.password.slice(0, 200) : '';
    if (!email || !password) return jsonError(400, 'Enter your email and password.');

    const ipLimit = await limit('adminLoginIp', getClientIp(request));
    if (!ipLimit.success) return tooManyRequests(ipLimit.retryAfter, 'Too many sign-in attempts. Try again later.');
    const emailLimit = await limit('adminLoginEmail', email);
    if (!emailLimit.success) return tooManyRequests(emailLimit.retryAfter, 'Too many sign-in attempts. Try again later.');

    const account = await prisma.agencyAccount.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
      select: { id: true, passwordHash: true, role: true },
    });
    const valid = await bcrypt.compare(password, account?.passwordHash ?? DUMMY_HASH);
    if (!account || !valid || !isModeratorRole(account.role)) {
      return jsonError(401, 'Wrong email or password.');
    }

    await setAdminCookie(account.id);
    return Response.json({ ok: true }, { headers: NO_STORE });
  } catch (error) {
    console.error('[admin/login] failed:', error instanceof Error ? error.message : error);
    return jsonError(500, 'Could not sign in.');
  }
}

/** DELETE /api/admin/login: sign out. */
export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) return jsonError(403, 'Cross-site request refused.');
  await clearAdminCookie();
  return Response.json({ ok: true }, { headers: NO_STORE });
}
