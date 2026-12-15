import { describe, expect, it } from 'vitest';
import { withLiveTotals, type Ph3dProvince } from './data';

const shape = (name: string, mapProvince: string | null, count: number): Ph3dProvince => ({
  name,
  region: 'R',
  mapProvince,
  count,
  flagged: 1,
  budgetPHP: 10,
  anchor: [0, 0],
  shapes: [],
});

describe('withLiveTotals', () => {
  it('replaces saved figures with the live ones, matching names loosely', () => {
    const [metro, sga] = withLiveTotals(
      [shape('Metro Manila', 'Metropolitan Manila', 5), shape('Special Geographic Area (BARMM)', null, 3)],
      [{ name: 'METROPOLITAN MANILA', projects: 9, flagged: 4, budgetPHP: 99 }],
    );
    expect(metro).toMatchObject({ name: 'Metro Manila', count: 9, flagged: 4, budgetPHP: 99 });
    expect(sga).toMatchObject({ count: 3, flagged: 1 });
  });

  it('keeps the saved figures until the live ones arrive', () => {
    const saved = [shape('Cebu', 'Cebu', 7)];
    expect(withLiveTotals(saved, undefined)).toBe(saved);
  });
});
