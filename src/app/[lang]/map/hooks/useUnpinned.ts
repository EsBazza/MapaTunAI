'use client';

import { useEffect, useMemo, useState } from 'react';
import { normName, provinceKeys, regionKey } from '../lib/boundaries';
import { fetchJson, toSidebarPoint, type PointList, type UnpinnedProject } from '../lib/map-utils';
import type { useSupercluster } from './useSupercluster';

type Supercluster = ReturnType<typeof useSupercluster>;

/**
 * Projects in the picked region or province that have no exact pin. They are
 * counted in the province from DPWH records, not GPS, so they are listed in the
 * side panel on request instead of pinned.
 */
export function useUnpinned({
  metadata,
  provinceCounts,
  drawnArea,
  province,
  region,
  nearMeActive,
}: {
  metadata: Supercluster['metadata'];
  provinceCounts: Supercluster['provinceCounts'];
  /** A city or barangay outline is drawn: its pins are listed instead. */
  drawnArea: boolean;
  province: string;
  region: string;
  nearMeActive: boolean;
}) {
  const unpinned = useMemo(() => {
    const totals = metadata?.provinceTotals;
    if (!metadata || !totals || !provinceCounts.length || drawnArea) return null;
    let idx: number[];
    let query: string | null = null;
    let label: string;
    if (province) {
      const keys = new Set(provinceKeys(province));
      idx = metadata.provinces.flatMap((name, i) => (keys.has(normName(name)) ? [i] : []));
      if (idx.length === 1) query = `province=${encodeURIComponent(metadata.provinces[idx[0]])}`;
      label = province;
    } else if (region) {
      const key = regionKey(region);
      const r = metadata.regions.findIndex((name) => regionKey(name) === key);
      if (r === -1) return null;
      idx = metadata.provinceToRegion.flatMap((ri, i) => (ri === r ? [i] : []));
      query = `region=${encodeURIComponent(metadata.regions[r])}`;
      label = region.replace(/\s*\(.*\)/, '');
    } else {
      return null;
    }
    const count = idx.reduce((s, i) => s + Math.max(0, (totals[i]?.count ?? 0) - (provinceCounts[i] ?? 0)), 0);
    return count > 0 ? { count, label, query } : null;
  }, [metadata, provinceCounts, drawnArea, province, region]);

  const unpinnedQuery = unpinned?.query ?? null;
  const [unpinnedOpen, setUnpinnedOpen] = useState<string | null>(null);
  const [unpinnedList, setUnpinnedList] = useState<(Omit<PointList, 'key'> & { query: string }) | null>(null);
  const showUnpinned = Boolean(unpinnedQuery) && unpinnedOpen === unpinnedQuery && !nearMeActive;

  useEffect(() => {
    if (!showUnpinned || !unpinnedQuery || unpinnedList?.query === unpinnedQuery) return;
    let cancelled = false;
    void fetchJson<{ projects?: UnpinnedProject[]; pagination?: { total?: number } }>(
      `/api/projects?${unpinnedQuery}&location=approximate&limit=40&sort=budgetPHP&order=desc`,
    ).then((data) => {
      if (cancelled) return;
      const items = (data?.projects ?? []).map(toSidebarPoint);
      setUnpinnedList({ query: unpinnedQuery, items, total: data?.pagination?.total ?? items.length });
    });
    return () => {
      cancelled = true;
    };
  }, [showUnpinned, unpinnedQuery, unpinnedList?.query]);

  const list = unpinnedList?.query === unpinnedQuery ? unpinnedList : null;
  return {
    unpinned,
    unpinnedQuery,
    showUnpinned,
    /** The list for the current area, or null while it loads. */
    list,
    open: setUnpinnedOpen,
  };
}
