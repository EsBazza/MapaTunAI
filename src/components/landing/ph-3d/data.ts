'use client';

import { useQuery } from '@tanstack/react-query';

/** One province in public/geo/ph-3d.json (built by scripts/build-ph-3d.mjs). */
export interface Ph3dProvince {
  name: string;
  region: string;
  /** Province name as saved in the database, for /map?province=…; null when there is none (BARMM SGA). */
  mapProvince: string | null;
  count: number;
  flagged: number;
  budgetPHP: number;
  /** Projected [x, y] (north = +y) where the column stands. */
  anchor: [number, number];
  /** Outer rings, flat [x0, y0, x1, y1, …] in the same projected plane. */
  shapes: number[][];
}

export interface Ph3dData {
  version: number;
  generatedAt: string;
  /** projects: counted in a province; approximate: of those, no exact pin; unplaced: no province known. */
  totals: { projects: number; approximate: number; unplaced: number };
  provinces: Ph3dProvince[];
}

export function usePh3dData() {
  return useQuery<Ph3dData>({
    queryKey: ['ph-3d'],
    queryFn: async () => {
      const res = await fetch('/geo/ph-3d.json');
      if (!res.ok) throw new Error('Could not load the country overview');
      return res.json();
    },
    staleTime: Infinity,
  });
}

/** Share of projects with at least one warning sign (0–1). */
export const warningShare = (p: Pick<Ph3dProvince, 'count' | 'flagged'>) => (p.count > 0 ? p.flagged / p.count : 0);

/**
 * Warning share → colour + plain label. Shares are small nationally (max ≈ 6%),
 * so the steps are set where differences are meaningful, not at 30/50%.
 * Always shown with a label, never colour alone.
 */
// Colours are the site's risk tokens (globals.css: --color-risk-*), as literals
// because three.js materials can't read CSS variables.
export const WARNING_LEVELS = [
  { min: 0.03, key: 'more', color: '#dc2626' }, // --color-risk-critical
  { min: 0.01, key: 'some', color: '#d97706' }, // --color-risk-elevated
  { min: 0, key: 'few', color: '#0f9d6b' }, // --color-risk-low
] as const;

export function warningLevel(share: number) {
  return WARNING_LEVELS.find((l) => share >= l.min) ?? WARNING_LEVELS[WARNING_LEVELS.length - 1];
}

/** Where clicking a province should take you on the map. */
export function mapHrefFor(p: Ph3dProvince): string {
  const params = new URLSearchParams();
  if (p.region) params.set('region', p.region);
  if (p.mapProvince) params.set('province', p.mapProvince);
  return `/map?${params.toString()}`;
}

const normName = (s: string | null) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * The saved shapes with today's figures: each province's count, warning signs
 * and budget come from the live totals (the same as the region table and the
 * Areas pages) when there is a row for it; otherwise the saved figures stay.
 */
export function withLiveTotals(
  provinces: Ph3dProvince[],
  live: ReadonlyArray<{ name: string; projects: number; flagged: number; budgetPHP: number }> | undefined,
): Ph3dProvince[] {
  if (!live?.length) return provinces;
  const byName = new Map(live.map((r) => [normName(r.name), r]));
  return provinces.map((p) => {
    const r = p.mapProvince ? byName.get(normName(p.mapProvince)) : undefined;
    return r ? { ...p, count: r.projects, flagged: r.flagged, budgetPHP: r.budgetPHP } : p;
  });
}
