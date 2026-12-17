'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { BoundaryIndex, type BoundaryCollection } from '../lib/boundaries';
import { fetchJson } from '../lib/map-utils';

const MUNIS_MIN_ZOOM = 7;

/**
 * Region and province borders, loaded once; city and town borders (big) only
 * once they become useful: zoomed in, or a province or city picked.
 * These are the lighter drawing copies from scripts/simplify-boundaries.mjs.
 */
export function useBoundaries({ currentZoom, province, municipality }: { currentZoom: number; province: string; municipality: string }) {
  const [regionsFc, setRegionsFc] = useState<BoundaryCollection | null>(null);
  const [provincesFc, setProvincesFc] = useState<BoundaryCollection | null>(null);
  const [munisFc, setMunisFc] = useState<BoundaryCollection | null>(null);
  const munisRequestedRef = useRef(false);

  useEffect(() => {
    void fetchJson<BoundaryCollection>('/geo/display/regions.json').then((d) => d && setRegionsFc(d));
    void fetchJson<BoundaryCollection>('/geo/display/provinces.json').then((d) => d && setProvincesFc(d));
  }, []);

  useEffect(() => {
    if (munisRequestedRef.current) return;
    if (currentZoom < MUNIS_MIN_ZOOM && !province && !municipality) return;
    munisRequestedRef.current = true;
    void fetchJson<BoundaryCollection>('/geo/display/municities.json').then((d) => d && setMunisFc(d));
  }, [currentZoom, province, municipality]);

  const boundaryIndex = useMemo(() => {
    if (!regionsFc || !provincesFc) return null;
    const index = new BoundaryIndex(regionsFc, provincesFc);
    if (munisFc) index.setMunicities(munisFc);
    return index;
  }, [regionsFc, provincesFc, munisFc]);

  return { regionsFc, provincesFc, munisFc, boundaryIndex };
}
