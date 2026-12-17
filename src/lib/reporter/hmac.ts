import crypto from 'crypto';

/**
 * Keyed hashes, so a database leak does not reveal email addresses. (A plain
 * SHA-256 of a guessable identifier is reversible by trying candidates.)
 * Reporters from before 2026-12-17 were hashed from phone numbers with the tag
 * 'phone'; the 'email' tag keeps the two apart.
 */
function hmac(secret: string, ...parts: string[]): string {
  if (!secret || secret.length < 32) {
    throw new Error('PHONE_HASH_SECRET must be at least 32 characters.');
  }
  const h = crypto.createHmac('sha256', secret);
  // Length-prefix each part so ("ab","c") and ("a","bc") never collide.
  for (const p of parts) h.update(`${p.length}:${p}`);
  return h.digest('hex');
}

/** Pass the canonical form from normalizeEmail. */
export function hmacEmail(canonical: string, secret: string): string {
  return hmac(secret, 'email', canonical);
}

/** Bound to the reporter hash so a code hash is useless for any other address. */
export function hmacCode(identityHmac: string, code: string, secret: string): string {
  return hmac(secret, 'otp', identityHmac, code);
}

/** Constant-time comparison of two hex digests. */
export function safeEqualHex(a: string, b: string): boolean {
  const ab = Buffer.from(a, 'hex');
  const bb = Buffer.from(b, 'hex');
  return ab.length === bb.length && ab.length > 0 && crypto.timingSafeEqual(ab, bb);
}
