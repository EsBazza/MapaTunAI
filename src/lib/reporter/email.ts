/**
 * Email addresses for verification codes.
 *
 * Two forms come out of one typed address:
 * - `address`: where the code is sent (trimmed, lower-cased, +tag kept so the person's filters still work);
 * - `canonical`: what identifies the reporter (hashed, never stored as text). It drops +tags everywhere and,
 *   for Gmail, the dots Gmail ignores, so one inbox can't pose as several reporters with
 *   `juan+1@`, `juan+2@` or `j.u.a.n@`.
 */

const MAX_LENGTH = 254;
const MAX_LOCAL = 64;

// No spaces, quotes, angle brackets or commas: nothing that could break a header or hide a second address.
const LOCAL_RE = /^[a-z0-9!#$%&'*+/=?^_`{|}~.-]+$/;
const LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

const GMAIL_DOMAINS = new Set(['gmail.com', 'googlemail.com']);

/**
 * Throwaway inbox services. Not complete (there are thousands), just the ones people find first;
 * the per-IP and per-address limits do the rest.
 */
const DISPOSABLE_DOMAINS = new Set([
  '10minutemail.com', '1secmail.com', 'burnermail.io', 'dispostable.com', 'emailondeck.com',
  'fakeinbox.com', 'getnada.com', 'guerrillamail.com', 'guerrillamail.net', 'guerrillamail.org',
  'grr.la', 'mail.tm', 'maildrop.cc', 'mailinator.com', 'mailnesia.com', 'mintemail.com',
  'minuteinbox.com', 'moakt.com', 'mohmal.com', 'mytemp.email', 'sharklasers.com', 'tempail.com',
  'temp-mail.org', 'tempmail.com', 'tempmailo.com', 'throwawaymail.com', 'trashmail.com', 'yopmail.com',
]);

export interface NormalizedEmail {
  address: string;
  canonical: string;
  domain: string;
}

export function normalizeEmail(input: unknown): NormalizedEmail | null {
  if (typeof input !== 'string') return null;
  const address = input.trim().toLowerCase();
  if (address.length === 0 || address.length > MAX_LENGTH) return null;

  const at = address.lastIndexOf('@');
  if (at <= 0 || address.indexOf('@') !== at) return null;
  const local = address.slice(0, at);
  const domain = address.slice(at + 1);

  if (local.length > MAX_LOCAL || !LOCAL_RE.test(local)) return null;
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return null;

  const labels = domain.split('.');
  if (labels.length < 2 || !labels.every((l) => LABEL_RE.test(l))) return null;
  if (!/^[a-z]{2,}$/.test(labels[labels.length - 1])) return null;

  let canonicalLocal = local.split('+')[0];
  let canonicalDomain = domain;
  if (GMAIL_DOMAINS.has(domain)) {
    canonicalLocal = canonicalLocal.replace(/\./g, '');
    canonicalDomain = 'gmail.com';
  }
  if (!canonicalLocal) return null;

  return { address, canonical: `${canonicalLocal}@${canonicalDomain}`, domain };
}

export function isDisposableDomain(domain: string): boolean {
  const d = domain.toLowerCase();
  for (const bad of DISPOSABLE_DOMAINS) {
    if (d === bad || d.endsWith(`.${bad}`)) return true;
  }
  return false;
}

/** For UI echo only: j•••@gmail.com */
export function maskEmail(address: string): string {
  const at = address.lastIndexOf('@');
  if (at <= 0) return '•••';
  return `${address[0]}•••${address.slice(at)}`;
}
