import { describe, it, expect } from 'vitest';
import { foldTotals } from './area-stats';

const row = (area: string, parent: string | null, year: string | null, projects: number, budget: number, flagged = 0) => ({
  area, parent, year,
  projects: BigInt(projects), budget, flagged: BigInt(flagged),
  never_started: BigInt(0), terminated: BigInt(0), completed: BigInt(0), ongoing: BigInt(0), exact: BigInt(projects),
});

describe('foldTotals', () => {
  it('adds up the years of one area and keeps them per year', () => {
    const [a] = foldTotals('PROVINCE', [row('p1', 'r1', '2023', 2, 100, 1), row('p1', 'r1', '2024', 3, 50)], () => 'Pangasinan');
    expect(a).toMatchObject({ level: 'PROVINCE', areaId: 'p1', name: 'Pangasinan', parentId: 'r1', projects: 5, budgetPHP: 150, flagged: 1, exactPins: 5 });
    expect(a.byYear).toEqual({ '2023': { projects: 2, budgetPHP: 100 }, '2024': { projects: 3, budgetPHP: 50 } });
  });

  it('files a city under the province most of its projects resolve to', () => {
    const [c] = foldTotals('CITY', [row('c1', 'p1', '2024', 1, 0), row('c1', 'p2', '2024', 4, 0)], () => 'Isabela City');
    expect(c.parentId).toBe('p2');
  });

  it('names a year it does not know "unknown" and an area it cannot name by its id', () => {
    const [a] = foldTotals('CITY', [row('0105546000', 'p1', null, 1, 10)], () => undefined);
    expect(a.name).toBe('0105546000');
    expect(Object.keys(a.byYear)).toEqual(['unknown']);
  });
});
