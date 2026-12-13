import { describe, expect, it } from 'vitest';
import { isModeratorRole, isSameOrigin, signAdminToken, verifyAdminToken } from './session';
import { isQueueStatus, queueOrderSql } from './queue';
import { signReporterToken } from '@/lib/reporter/session';

const SECRET = 'test-secret-that-is-at-least-32-characters-long';

describe('admin tokens', () => {
  it('round-trips the account id', () => {
    expect(verifyAdminToken(signAdminToken('acc_1', SECRET), SECRET)).toBe('acc_1');
  });

  it('rejects a wrong secret, garbage and a missing token', () => {
    expect(verifyAdminToken(signAdminToken('acc_1', SECRET), SECRET + 'x')).toBeNull();
    expect(verifyAdminToken('not-a-jwt', SECRET)).toBeNull();
    expect(verifyAdminToken(undefined, SECRET)).toBeNull();
  });

  it('never accepts a reporter token, even signed with the same secret', () => {
    expect(verifyAdminToken(signReporterToken('rep_1', SECRET), SECRET)).toBeNull();
  });
});

describe('isModeratorRole', () => {
  it('allows only MODERATOR and ADMIN', () => {
    expect(isModeratorRole('MODERATOR')).toBe(true);
    expect(isModeratorRole('ADMIN')).toBe(true);
    // Seeded demo agency accounts use OFFICIAL and must never reach the console.
    expect(isModeratorRole('OFFICIAL')).toBe(false);
    expect(isModeratorRole('admin')).toBe(false);
  });
});

describe('isSameOrigin', () => {
  const req = (headers: Record<string, string>) => new Request('https://mapatunai.ph/api/admin/x', { method: 'POST', headers });

  it('accepts a matching Origin and Host', () => {
    expect(isSameOrigin(req({ origin: 'https://mapatunai.ph', host: 'mapatunai.ph' }))).toBe(true);
  });

  it('prefers x-forwarded-host behind the proxy', () => {
    expect(isSameOrigin(req({ origin: 'https://mapatunai.ph', host: 'internal', 'x-forwarded-host': 'mapatunai.ph' }))).toBe(true);
  });

  it('refuses another site, a missing Origin and a malformed one', () => {
    expect(isSameOrigin(req({ origin: 'https://evil.example', host: 'mapatunai.ph' }))).toBe(false);
    expect(isSameOrigin(req({ host: 'mapatunai.ph' }))).toBe(false);
    expect(isSameOrigin(req({ origin: 'null', host: 'mapatunai.ph' }))).toBe(false);
  });
});

describe('queue ordering', () => {
  it('sorts pending reports by severity, then oldest first', () => {
    const sql = queueOrderSql('PENDING').sql;
    expect(sql.indexOf("'critical'")).toBeLessThan(sql.indexOf("'high'"));
    expect(sql).toContain('"createdAt" ASC');
  });

  it('shows other statuses newest first', () => {
    expect(queueOrderSql('PUBLISHED').sql).toContain('DESC');
  });

  it('validates the status filter', () => {
    expect(isQueueStatus('PENDING')).toBe(true);
    expect(isQueueStatus('pending')).toBe(false);
    expect(isQueueStatus("PENDING'; drop table")).toBe(false);
  });
});
