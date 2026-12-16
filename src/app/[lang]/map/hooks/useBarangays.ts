'use client';

import { useEffect, useMemo, useState } from 'react';
import type { BarangayItem } from '../components/AreaPickers';
import type { BoundaryCollection, BoundaryIndex } from '../lib/boundaries';
import { fetchJson } from '../lib/map-utils';
import type { DrillDownState } from './useDrillDown';
import type { useLocationHierarchy } from './useLocationHierarchy';

type GetCentroid = ReturnType<typeof useLocationHierarchy>['getCentroid'];

/** The picked city's PSGC codes, and its barangay list and borders. */
export function useBarangays({
  boundaryIndex,
  munisFc,
  drill,
  getCentroid,
}: {
  boundaryIndex: BoundaryIndex | null;
  munisFc: BoundaryCollection | null;
  drill: Pick<DrillDownState, 'region' | 'province' | 'municipality' | 'cityFile'>;
  getCentroid: GetCentroid;
}) {
  const { region, province, municipality, cityFile } = drill;
  const [barangayData, setBarangayData] = useState<{
    key: string;
    list: BarangayItem[];
    fc: BoundaryCollection | null;
  } | null>(null);

  const cityCodes = useMemo(() => {
    if (!boundaryIndex || !municipality || !munisFc) return [];
    const provinceCodes = province ? boundaryIndex.provinceCodes(province, region) : [];
    const hint = getCentroid({ region, province, municipality, cityFile })?.center;
    return boundaryIndex.cityCodes(municipality, provinceCodes, hint);
  }, [boundaryIndex, munisFc, region, province, municipality, cityFile, getCentroid]);

  const barangayKey = municipality ? `${province}|${municipality}|${cityFile}|${cityCodes[0] ?? ''}` : '';
  const current = barangayKey && barangayData?.key === barangayKey ? barangayData : null;

  useEffect(() => {
    if (!barangayKey) return;
    let cancelled = false;
    const params = new URLSearchParams({ municipality });
    if (cityCodes[0]) params.set('cityPsgc', String(cityCodes[0]));
    if (cityFile) params.set('cityFile', cityFile);
    if (province) params.set('province', province);

    void fetchJson<{ barangays?: BarangayItem[]; geojson?: BoundaryCollection }>(
      `/api/locations/barangays?${params.toString()}`,
    ).then((data) => {
      if (cancelled) return;
      setBarangayData({
        key: barangayKey,
        list: Array.isArray(data?.barangays) ? data.barangays : [],
        fc: data?.geojson?.features ? data.geojson : null,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [barangayKey, municipality, province, cityFile, cityCodes]);

  return {
    cityCodes,
    barangayFc: current?.fc ?? null,
    barangays: current?.list ?? [],
    loadingBarangays: Boolean(barangayKey) && barangayData?.key !== barangayKey,
  };
}
