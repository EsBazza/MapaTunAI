'use client';

import { useMemo } from 'react';
import { ChevronRight } from 'lucide-react';
import { selectClass } from '@/components/ui';
import { useDict } from '@/i18n/client';

export interface CityItem {
  id: string;
  name: string;
  file?: string;
}

export interface ProvinceItem {
  id: string;
  name: string;
  cities: CityItem[];
}

export interface RegionItem {
  id: string;
  name: string;
  provinces: ProvinceItem[];
}

export interface BarangayItem {
  name: string;
  bounds?: [[number, number], [number, number]];
  center?: [number, number];
  zoom?: number;
}

export type DrillLevel = 'root' | 'region' | 'province' | 'municipality';

/** Country › region › province › city › barangay, each step a button back to it. */
export function AreaBreadcrumb({
  region,
  province,
  municipality,
  barangay,
  navigateTo,
}: {
  region: string;
  province: string;
  municipality: string;
  barangay: string;
  navigateTo: (level: DrillLevel) => void;
}) {
  const t = useDict().map.panel;
  // Keyed by level: a province and its town can share a name (Quezon, Quezon).
  const crumbs: Array<{ level: string; label: string; go?: () => void }> = [];
  if (region) crumbs.push({ level: 'region', label: region.replace(/\s*\(.*\)/, ''), go: () => navigateTo('region') });
  if (province) crumbs.push({ level: 'province', label: province, go: () => navigateTo('province') });
  if (municipality) crumbs.push({ level: 'municipality', label: municipality, go: () => navigateTo('municipality') });
  if (barangay) crumbs.push({ level: 'barangay', label: barangay });

  return (
    <nav aria-label={t.area} className="flex min-w-0 flex-wrap items-center gap-0.5 text-sm text-ink-muted">
      <button type="button" onClick={() => navigateTo('root')} className="inline-flex min-h-10 items-center rounded px-1 font-medium hover:text-accent">
        {t.country}
      </button>
      {crumbs.map((c) => (
        <span key={c.level} className="inline-flex min-w-0 items-center gap-0.5">
          <ChevronRight className="size-3.5 shrink-0 text-ink-subtle" aria-hidden="true" />
          {c.go ? (
            <button type="button" onClick={c.go} className="inline-flex min-h-10 max-w-[12rem] items-center truncate rounded px-1 hover:text-accent">
              {c.label}
            </button>
          ) : (
            <span className="truncate px-1 font-semibold text-ink">{c.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

export interface AreaPickersProps {
  sortedRegions: RegionItem[];
  region: string;
  province: string;
  municipality: string;
  barangay: string;
  setRegion: (v: string) => void;
  setProvince: (v: string) => void;
  setMunicipality: (v: string, file?: string) => void;
  setBarangay: (v: string, bounds?: [[number, number], [number, number]]) => void;
  getProvinces: (regionName: string) => ProvinceItem[];
  getCities: (regionName: string, provinceName: string) => CityItem[];
  barangays: BarangayItem[];
  loadingBarangays: boolean;
}

/** One dropdown per level; each appears once the level above is picked. */
export function AreaPickers({
  sortedRegions,
  region,
  province,
  municipality,
  barangay,
  setRegion,
  setProvince,
  setMunicipality,
  setBarangay,
  getProvinces,
  getCities,
  barangays,
  loadingBarangays,
}: AreaPickersProps) {
  const t = useDict().map.panel;
  const currentProvinces = useMemo(() => getProvinces(region), [region, getProvinces]);
  const currentCities = useMemo(() => getCities(region, province), [region, province, getCities]);

  return (
    <div data-guide="map-area" className="grid gap-2">
      <select aria-label={t.region} value={region} onChange={(e) => setRegion(e.target.value)} className={selectClass}>
        <option value="">{t.allRegions}</option>
        {sortedRegions.map((r) => (
          <option key={r.id} value={r.name}>
            {r.name}
          </option>
        ))}
      </select>

      {region && (
        <select aria-label={t.province} value={province} onChange={(e) => setProvince(e.target.value)} className={selectClass}>
          <option value="">{t.allProvinces}</option>
          {currentProvinces.map((p) => (
            <option key={p.id} value={p.name}>
              {p.name}
            </option>
          ))}
        </select>
      )}

      {province && (
        <select
          aria-label={t.city}
          value={municipality}
          onChange={(e) => {
            const val = e.target.value;
            const cityItem = currentCities.find((c) => c.name === val);
            setMunicipality(val, cityItem?.file);
          }}
          className={selectClass}
        >
          <option value="">{t.allCities}</option>
          {currentCities.map((c) => (
            <option key={c.id} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>
      )}

      {(municipality || province) && (barangays.length > 0 || loadingBarangays) && (
        <select
          aria-label={t.barangay}
          value={barangay}
          onChange={(e) => {
            const val = e.target.value;
            const bObj = barangays.find((b) => b.name === val);
            setBarangay(val, bObj?.bounds);
          }}
          className={selectClass}
        >
          <option value="">{loadingBarangays ? t.loadingBarangays : t.allBarangays}</option>
          {barangays.map((b) => (
            <option key={b.name} value={b.name}>
              {b.name}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
