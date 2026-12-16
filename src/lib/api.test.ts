import { describe, expect, it } from 'vitest';
import { projectIdParam } from './api';

describe('projectIdParam', () => {
  it('accepts DPWH contract ids, encoded or not', () => {
    expect(projectIdParam('24CD0103')).toBe('24CD0103');
    expect(projectIdParam('18Z00004%20')).toBe('18Z00004');
  });

  it('returns null for malformed encoding instead of throwing', () => {
    expect(projectIdParam('%')).toBeNull();
    expect(projectIdParam('%E0%A4%A')).toBeNull();
  });

  it('rejects anything that is not an id', () => {
    expect(projectIdParam('%25')).toBeNull();
    expect(projectIdParam('../etc')).toBeNull();
    expect(projectIdParam('')).toBeNull();
  });
});
