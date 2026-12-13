/**
 * Philippine mobile numbers only (the SMS provider is PH-only).
 * Accepts the ways people actually type them and returns E.164 (+639XXXXXXXXX):
 *   0917 123 4567 · 09171234567 · 9171234567 · 639171234567 · +63 917-123-4567
 */
export function normalizePhPhone(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (trimmed.length > 24) return null;
  // Allow common separators only; anything else (letters, extra '+') is rejected.
  if (!/^\+?[\d\s\-().]+$/.test(trimmed)) return null;

  const digits = trimmed.replace(/\D/g, '');
  let national: string | null = null;
  if (/^09\d{9}$/.test(digits)) national = digits.slice(1);
  else if (/^9\d{9}$/.test(digits)) national = digits;
  else if (/^639\d{9}$/.test(digits)) national = digits.slice(2);

  return national ? `+63${national}` : null;
}

/** Semaphore wants 639XXXXXXXXX (no plus sign). */
export function toSemaphoreNumber(e164: string): string {
  return e164.replace(/^\+/, '');
}

/** For UI echo only: +63 917 ••• 4567 */
export function maskPhone(e164: string): string {
  return `${e164.slice(0, 3)} ${e164.slice(3, 6)} ••• ${e164.slice(-4)}`;
}
