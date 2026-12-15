'use client';

import { useEffect, useState } from 'react';
import { decodeOverview, type OverviewFile } from '../lib/cluster-index';
import type { ClusterOrPoint } from '../lib/map-types';

/**
 * The zoomed-out clusters from overview.json (~20 KB), so the first view of the
 * map shows pins while the worker is still loading every project. The page
 * preloads the file (see page.tsx), so this fetch is usually already done.
 */
export function useOverview(): ClusterOrPoint[][] | null {
  const [zooms, setZooms] = useState<ClusterOrPoint[][] | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetch('/geo/overview.json')
      .then((res) => (res.ok ? (res.json() as Promise<OverviewFile>) : null))
      .then((file) => {
        if (!cancelled && file?.version === 1) setZooms(decodeOverview(file));
      })
      // No overview: the map simply waits for the worker, as before.
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  return zooms;
}
