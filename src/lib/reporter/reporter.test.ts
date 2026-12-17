import { describe, expect, it } from 'vitest';
import { hmacCode, hmacEmail, safeEqualHex } from './hmac';
import { confirmChallenge, generateOtpCode, OTP_MAX_ATTEMPTS, startChallenge, type OtpStore } from './otp';
import { signReporterToken, verifyReporterToken } from './session';

const SECRET = 'test-secret-that-is-at-least-32-characters-long';

describe('hmac', () => {
  it('is deterministic per secret and differs across secrets', () => {
    const a = hmacEmail('juan@gmail.com', SECRET);
    expect(a).toBe(hmacEmail('juan@gmail.com', SECRET));
    expect(a).not.toBe(hmacEmail('juan@gmail.com', SECRET + 'x'));
    expect(a).not.toBe(hmacEmail('juan2@gmail.com', SECRET));
    expect(a).toMatch(/^[0-9a-f]{64}$/);
  });

  it('binds codes to the reporter', () => {
    expect(hmacCode('p1', '123456', SECRET)).not.toBe(hmacCode('p2', '123456', SECRET));
  });

  it('refuses a short secret', () => {
    expect(() => hmacEmail('juan@gmail.com', 'short')).toThrow();
  });

  it('compares safely', () => {
    const h = hmacEmail('juan@gmail.com', SECRET);
    expect(safeEqualHex(h, h)).toBe(true);
    expect(safeEqualHex(h, h.replace(/.$/, h.endsWith('0') ? '1' : '0'))).toBe(false);
    expect(safeEqualHex(h, '')).toBe(false);
  });
});

/** In-memory OtpStore with the same atomic semantics as the Prisma one. */
function memoryStore() {
  type Row = { id: string; identityHmac: string; codeHmac: string; attempts: number; expiresAt: Date; consumed: boolean };
  const rows: Row[] = [];
  const store: OtpStore = {
    async replaceOpen(identityHmac, codeHmac, expiresAt) {
      rows.filter((r) => r.identityHmac === identityHmac).forEach((r) => (r.consumed = true));
      rows.push({ id: String(rows.length + 1), identityHmac, codeHmac, attempts: 0, expiresAt, consumed: false });
    },
    async findLatestOpen(identityHmac) {
      const r = [...rows].reverse().find((x) => x.identityHmac === identityHmac && !x.consumed);
      return r ? { id: r.id, codeHmac: r.codeHmac, attempts: r.attempts, expiresAt: r.expiresAt } : null;
    },
    async claimAttempt(id, max) {
      const r = rows.find((x) => x.id === id);
      if (!r || r.consumed || r.attempts >= max) return false;
      r.attempts++;
      return true;
    },
    async consume(id) {
      const r = rows.find((x) => x.id === id);
      if (!r || r.consumed) return false;
      r.consumed = true;
      return true;
    },
  };
  return { store, rows };
}

describe('OTP challenge', () => {
  const reporter = hmacEmail('juan@gmail.com', SECRET);

  it('generates zero-padded 6-digit codes', () => {
    for (let i = 0; i < 200; i++) expect(generateOtpCode()).toMatch(/^\d{6}$/);
  });

  it('accepts the right code exactly once', async () => {
    const { store } = memoryStore();
    const { code } = await startChallenge(store, reporter, SECRET);
    expect(await confirmChallenge(store, reporter, code, SECRET)).toEqual({ ok: true });
    expect(await confirmChallenge(store, reporter, code, SECRET)).toEqual({ ok: false, reason: 'expired' });
  });

  it('locks after the maximum number of wrong attempts, even for the right code', async () => {
    const { store } = memoryStore();
    const { code } = await startChallenge(store, reporter, SECRET);
    const wrong = code === '000000' ? '111111' : '000000';
    for (let i = 1; i < OTP_MAX_ATTEMPTS; i++) {
      expect(await confirmChallenge(store, reporter, wrong, SECRET)).toEqual({
        ok: false,
        reason: 'invalid',
        attemptsLeft: OTP_MAX_ATTEMPTS - i,
      });
    }
    expect(await confirmChallenge(store, reporter, wrong, SECRET)).toEqual({ ok: false, reason: 'locked' });
    expect(await confirmChallenge(store, reporter, code, SECRET)).toEqual({ ok: false, reason: 'locked' });
  });

  it('caps parallel guesses at the attempt limit', async () => {
    const { store, rows } = memoryStore();
    await startChallenge(store, reporter, SECRET);
    const guesses = Array.from({ length: 50 }, (_, i) => String(i).padStart(6, '0'));
    await Promise.all(guesses.map((g) => confirmChallenge(store, reporter, g, SECRET)));
    expect(rows[0].attempts).toBe(OTP_MAX_ATTEMPTS);
  });

  it('counts malformed codes as attempts', async () => {
    const { store, rows } = memoryStore();
    await startChallenge(store, reporter, SECRET);
    await confirmChallenge(store, reporter, 'abc', SECRET);
    expect(rows[0].attempts).toBe(1);
  });

  it('rejects expired codes', async () => {
    const { store } = memoryStore();
    const start = new Date('2026-01-01T00:00:00Z');
    const { code } = await startChallenge(store, reporter, SECRET, start);
    const later = new Date(start.getTime() + 6 * 60 * 1000);
    expect(await confirmChallenge(store, reporter, code, SECRET, later)).toEqual({ ok: false, reason: 'expired' });
  });

  it('only the newest code works after a resend', async () => {
    const { store } = memoryStore();
    const first = await startChallenge(store, reporter, SECRET);
    const second = await startChallenge(store, reporter, SECRET);
    if (first.code !== second.code) {
      expect((await confirmChallenge(store, reporter, first.code, SECRET)).ok).toBe(false);
    }
    expect(await confirmChallenge(store, reporter, second.code, SECRET)).toEqual({ ok: true });
  });
});

describe('reporter session token', () => {
  it('round-trips and rejects tampering or the wrong secret', () => {
    const token = signReporterToken('rep_123', SECRET);
    expect(verifyReporterToken(token, SECRET)).toBe('rep_123');
    expect(verifyReporterToken(token, SECRET + 'x')).toBeNull();
    expect(verifyReporterToken(token.slice(0, -2) + 'xx', SECRET)).toBeNull();
    expect(verifyReporterToken(undefined, SECRET)).toBeNull();
  });
});
