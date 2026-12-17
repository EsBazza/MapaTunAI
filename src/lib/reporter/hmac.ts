import crypto from 'crypto';

/**
 * Keyed hashes, so a database leak does not reveal email addresses or phone numbers.
 * (A plain SHA-256 of a PH mobile number is reversible: there are only ~1e9
 * candidates, which a laptop enumerates in minutes.)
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

export function hmacPhone(e164: string, secret: string): string {
  return hmac(secret, 'phone', e164);
}

/** Pass the canonical form from normalizeEmail. The 'email' tag keeps it apart from phone hashes. */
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
