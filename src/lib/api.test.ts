import { describe, expect, it } from 'vitest';
import { isValidProjectId, parsePagination } from './api';

const p = (qs: string, opts?: Parameters<typeof parsePagination>[1]) => parsePagination(new URLSearchParams(qs), opts);

describe('parsePagination', () => {
  it('uses defaults when missing or garbage', () => {
    expect(p('')).toEqual({ page: 1, limit: 20, skip: 0 });
    expect(p('page=abc&limit=xyz')).toEqual({ page: 1, limit: 20, skip: 0 });
  });

  it('clamps out-of-range values', () => {
    expect(p('page=-3&limit=-5')).toEqual({ page: 1, limit: 1, skip: 0 });
    expect(p('limit=100000')).toEqual({ page: 1, limit: 100, skip: 0 });
    expect(p('limit=80', { maxLimit: 50 }).limit).toBe(50);
  });

  it('computes skip', () => {
    expect(p('page=3&limit=10')).toEqual({ page: 3, limit: 10, skip: 20 });
  });
});

describe('isValidProjectId', () => {
  it('accepts real DPWH ids and rejects markup', () => {
    expect(isValidProjectId('24CD0103')).toBe(true);
    expect(isValidProjectId('18Z00004')).toBe(true);
    expect(isValidProjectId('<img src=x onerror=alert(1)>')).toBe(false);
    expect(isValidProjectId('../etc')).toBe(false);
    expect(isValidProjectId('')).toBe(false);
    expect(isValidProjectId(undefined)).toBe(false);
  });
});
