'use client';

import { useMemo, useState, useEffect, useRef, type ReactNode } from 'react';
import Link from '@/i18n/link';
import { ChartColumn, ChevronRight, Layers, LoaderCircle, LocateFixed, MapPin, Search, SlidersHorizontal, X } from 'lucide-react';
import { Button, SegmentedControl, Sheet, selectClass } from '@/components/ui';
import { useIsDesktop } from '@/hooks/use-media-query';
import { formatCurrency } from '@/lib/format';
import { shortRegion, type ProjectLocation } from '@/lib/location';
import { areaPath } from '@/lib/areas/slug';
import { categoryInfo } from '../lib/pin-icons';
import { useDict } from '@/i18n/client';
import type { MapDict } from '@/i18n/dictionaries/map';
import type { NearMeStatus } from '../hooks/useNearMe';

interface CityItem {
  id: string;
  name: string;
  file?: string;
}

interface ProvinceItem {
  id: string;
  name: string;
  cities: CityItem[];
}

interface RegionItem {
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

interface SearchProjectResult {
  id: string;
  name: string;
  budgetPHP?: number;
  progress?: number;
  gpsLat?: number | null;
  gpsLng?: number | null;
  category?: string;
  /** The saved location (src/lib/location) */
  location?: Pick<ProjectLocation, 'province' | 'region' | 'exactPin' | 'approximate' | 'label'>;
  contractorRaw?: string | null;
}

interface DrillDownPanelProps {
  totalPoints: number;
  isReady: boolean;
  sortedRegions: RegionItem[];
  region: string;
  province: string;
  municipality: string;
  barangay: string;
  setRegion: (v: string) => void;
  setProvince: (v: string) => void;
  setMunicipality: (v: string, file?: string) => void;
  setBarangay: (v: string, bounds?: [[number, number], [number, number]]) => void;
  navigateTo: (level: 'root' | 'region' | 'province' | 'municipality') => void;
  basemap: Basemap;
  setBasemap: (v: Basemap) => void;
  getProvinces: (regionName: string) => ProvinceItem[];
  getCities: (regionName: string, provinceName: string) => CityItem[];
  onFlyToLocation?: (coords: [number, number], zoom?: number) => void;
  onSelectProject?: (projectId: string) => void;
  /** Select a search result on the map: fly there and highlight its pin */
  onFocusProject?: (projectId: string, coords: [number, number]) => void;
  nearMe: NearMeStatus;
  onNearMe: () => void;
  onPickOnMap: () => void;
  onCancelNearMe: () => void;
  barangays?: BarangayItem[];
  loadingBarangays?: boolean;
  /** Projects in the picked region/province with no exact pin (counted there, not on the map) */
  unpinned?: { count: number; label: string } | null;
  /** Opens the list of those projects; absent when there is no single area to list */
  onShowUnpinned?: () => void;
  /** Desktop: the "How to use this map" button, beside the map style. */
  guideButton?: ReactNode;
  warningsOnly: boolean;
  setWarningsOnly: (v: boolean) => void;
}

export type Basemap = 'streets' | 'satellite' | 'terrain';

const BASEMAP_KEYS = ['streets', 'satellite', 'terrain'] as const;
/** Bolds the first part of the name that matches the search. */
function Highlight({ text, query }: { text: string; query: string }) {
  const tokens = query.toLowerCase().split(/\s+/).filter((t) => t.length >= 2);
  const lower = text.toLowerCase();
  let at = -1;
  let len = 0;
  for (const t of tokens) {
    const i = lower.indexOf(t);
    if (i !== -1 && (at === -1 || i < at)) {
      at = i;
      len = t.length;
    }
  }
  if (at === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark className="rounded-sm bg-accent-100 px-0.5 text-ink">{text.slice(at, at + len)}</mark>
      {text.slice(at + len)}
    </>
  );
}

function placeOf(item: SearchProjectResult, t: MapDict['panel']): string {
  const loc = item.location;
  if (!loc?.province) return loc?.label ?? t.noLocation;
  const region = loc.region ? shortRegion(loc.region) : '';
  const place = region && region !== loc.province ? `${loc.province}, ${region}` : loc.province;
  return loc.approximate ? `${place}${t.approximate}` : place;
}

export default function DrillDownPanel({
  totalPoints,
  isReady,
  sortedRegions,
  region,
  province,
  municipality,
  barangay,
  setRegion,
  setProvince,
  setMunicipality,
  setBarangay,
  navigateTo,
  basemap,
  setBasemap,
  getProvinces,
  getCities,
  onFlyToLocation,
  onSelectProject,
  onFocusProject,
  nearMe,
  onNearMe,
  onPickOnMap,
  onCancelNearMe,
  barangays = [],
  loadingBarangays = false,
  unpinned = null,
  onShowUnpinned,
  guideButton,
  warningsOnly,
  setWarningsOnly,
}: DrillDownPanelProps) {
  const dict = useDict();
  const t = dict.map.panel;
  const currentProvinces = useMemo(() => getProvinces(region), [region, getProvinces]);
  const currentCities = useMemo(() => getCities(region, province), [region, province, getCities]);

  // --- Search ---------------------------------------------------------------
  const [searchQuery, setSearchQuery] = useState('');
  // Results remember the query they answer, so a slow reply never shows for a newer query
  const [searchState, setSearchState] = useState<{ q: string; items: SearchProjectResult[] }>({ q: '', items: [] });
  const trimmedQuery = searchQuery.trim();
  const searchActive = trimmedQuery.length >= 2;
  const searchResults = searchActive && searchState.q === trimmedQuery ? searchState.items : [];
  const isSearching = searchActive && searchState.q !== trimmedQuery;
  const noResults = searchActive && !isSearching && searchResults.length === 0;
  const [showDropdown, setShowDropdown] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (trimmedQuery.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      fetch(`/api/projects?q=${encodeURIComponent(trimmedQuery)}&limit=6`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (cancelled) return;
          const items = Array.isArray(data?.projects) ? (data.projects as SearchProjectResult[]) : [];
          setSearchState({ q: trimmedQuery, items });
        })
        .catch((err) => {
          console.error(err);
          if (!cancelled) setSearchState({ q: trimmedQuery, items: [] });
        });
    }, 280);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [trimmedQuery]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectResult = (p: SearchProjectResult) => {
    setShowDropdown(false);
    setSearchQuery(p.name);
    const realSpot = Boolean(p.location?.exactPin && p.gpsLng && p.gpsLat);
    if (realSpot && onFocusProject) {
      onFocusProject(p.id, [p.gpsLng as number, p.gpsLat as number]);
    } else if (realSpot && onFlyToLocation) {
      onFlyToLocation([p.gpsLng as number, p.gpsLat as number], 16);
    } else {
      // No real map location: the project page is more useful than a wrong spot
      onSelectProject?.(p.id);
    }
  };

  // --- Near me ----------------------------------------------------------------
  const isLocating = nearMe.kind === 'locating';
  const nearActive = nearMe.kind === 'located' || nearMe.kind === 'picking';
  const showNearStatus = nearMe.kind === 'locating' || nearMe.kind === 'picking' || nearMe.kind === 'error';

  const handleNearMe = () => {
    if (nearActive || nearMe.kind === 'error' || isLocating) onCancelNearMe();
    else onNearMe();
  };

  const isDesktop = useIsDesktop();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const areaDepth = [region, province, municipality, barangay].filter(Boolean).length;
  const areaName = barangay || municipality || province || (region ? region.replace(/\s*\(.*\)/, '') : '');
  const countLabel = isReady ? t.onMap(totalPoints.toLocaleString('en-PH')) : dict.map.loading;

  // --- Pieces shared by the phone and desktop layouts -----------------------
  const searchBox = (
    <div ref={searchContainerRef} data-guide="map-search" className="relative min-w-0 flex-1">
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-ink-subtle">
          {isSearching ? (
            <LoaderCircle className="size-4 animate-spin text-accent" aria-hidden="true" />
          ) : (
            <Search className="size-4" aria-hidden="true" />
          )}
        </span>
        <input
          type="text"
                inputMode="search"
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setShowDropdown(true);
          }}
          onFocus={() => setShowDropdown(true)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setShowDropdown(false);
          }}
          aria-label={t.searchLabel}
          placeholder={t.searchPlaceholder}
          enterKeyHint="search"
          autoComplete="off"
          className="min-h-11 w-full rounded-lg border border-line-strong bg-surface py-2 pl-9 pr-10 text-base text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setShowDropdown(false);
            }}
            aria-label={t.clear}
            className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-ink-subtle hover:text-ink"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {showDropdown && (searchResults.length > 0 || noResults) && (
        <div className="absolute left-0 right-0 z-50 mt-1.5 max-h-[min(24rem,60dvh)] divide-y divide-line overflow-y-auto overscroll-contain rounded-lg border border-line bg-surface shadow-[var(--shadow-float)]">
          {noResults && <p className="p-3 text-sm text-ink-muted">{t.noResults(trimmedQuery)}</p>}
          {searchResults.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectResult(item)}
              className="flex w-full flex-col gap-1 px-3 py-2.5 text-left transition-colors hover:bg-canvas focus-visible:bg-canvas focus-visible:outline-none"
            >
              <span className="flex items-start justify-between gap-2">
                <span className="line-clamp-2 text-sm font-medium leading-snug text-ink">
                  <Highlight text={item.name} query={trimmedQuery} />
                </span>
                {item.budgetPHP !== undefined && (
                  <span className="tabular shrink-0 text-sm font-semibold text-ink">{formatCurrency(item.budgetPHP)}</span>
                )}
              </span>
              <span className="flex items-center justify-between gap-2 text-xs text-ink-subtle">
                <span className="inline-flex min-w-0 items-center gap-1">
                  <MapPin className="size-3 shrink-0" aria-hidden="true" />
                  <span className={`truncate ${item.location?.province ? '' : 'italic'}`}>{placeOf(item, t)}</span>
                  {item.category && <span className="hidden shrink-0 sm:inline">· {dict.map.category[categoryInfo(item.category).key]}</span>}
                </span>
                <span className="shrink-0 font-mono">{item.id}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const nearMeButton = (
    <button
      type="button"
      data-guide="map-near"
      onClick={handleNearMe}
      aria-pressed={nearActive}
      title={nearActive ? t.stopNear : t.showNear}
      className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg border px-3 text-sm font-semibold transition-colors duration-150 ${
        isLocating || nearActive
          ? 'border-accent bg-accent text-white'
          : 'border-line-strong bg-surface text-ink hover:bg-sunken'
      }`}
    >
      {isLocating ? (
        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
      ) : (
        <LocateFixed className={`size-4 ${nearActive ? '' : 'text-accent'}`} aria-hidden="true" />
      )}
      {/* Labelled on phones too (an icon alone doesn't say "near me"), except the narrowest, where search needs the room. */}
      <span className="max-md:max-w-[4.5rem] max-md:truncate max-[359px]:sr-only">{isLocating ? t.finding : t.nearMe}</span>
      {nearActive && <X className="size-3.5 max-md:hidden" aria-hidden="true" />}
    </button>
  );

  const breadcrumb = (
    <nav aria-label={t.area} className="flex min-w-0 flex-wrap items-center gap-0.5 text-sm text-ink-muted">
      <button type="button" onClick={() => navigateTo('root')} className="inline-flex min-h-10 items-center rounded px-1 font-medium hover:text-accent">
        {t.country}
      </button>
      {[
        region && { label: region.replace(/\s*\(.*\)/, ''), go: () => navigateTo('region') },
        province && { label: province, go: () => navigateTo('province') },
        municipality && { label: municipality, go: () => navigateTo('municipality') },
        barangay && { label: barangay, go: undefined },
      ]
        .filter(Boolean)
        .map((crumb) => {
          const c = crumb as { label: string; go?: () => void };
          return (
            <span key={c.label} className="inline-flex min-w-0 items-center gap-0.5">
              <ChevronRight className="size-3.5 shrink-0 text-ink-subtle" aria-hidden="true" />
              {c.go ? (
                <button type="button" onClick={c.go} className="inline-flex min-h-10 max-w-[12rem] items-center truncate rounded px-1 hover:text-accent">
                  {c.label}
                </button>
              ) : (
                <span className="truncate px-1 font-semibold text-ink">{c.label}</span>
              )}
            </span>
          );
        })}
    </nav>
  );

  const areaPickers = (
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

  const unpinnedNote = unpinned && !municipality && (
    <p className="flex flex-wrap items-center gap-x-2 text-sm text-ink-muted">
      <span>
        {t.unpinned(unpinned.count, unpinned.label)}
      </span>
      {onShowUnpinned && (
        <button
          type="button"
          onClick={() => {
            setFiltersOpen(false);
            onShowUnpinned();
          }}
          className="min-h-9 font-semibold text-accent hover:underline"
        >
          {t.seeList}
        </button>
      )}
    </p>
  );

  // The picked area's report card (a barangay opens its city's card: there is none per barangay yet).
  const reportLink = region && (
    <Link
      href={areaPath(region, province, municipality)}
      className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-accent hover:underline"
    >
      <ChartColumn className="size-4 shrink-0" aria-hidden="true" />
      <span className="truncate">{t.reportCard(municipality || province || shortRegion(region))}</span>
    </Link>
  );

  // What the pins show: every project, or only those whose record shows a warning sign.
  const showControl = (floating: boolean) => (
    <div
      data-guide="map-show"
      className={floating ? 'w-fit max-w-full rounded-xl bg-surface p-1 shadow-[var(--shadow-float)]' : undefined}
    >
      <SegmentedControl
        label={t.show}
        value={warningsOnly ? 'warnings' : 'all'}
        options={[
          { value: 'all', label: t.showAll },
          { value: 'warnings', label: t.showWarnings },
        ]}
        onChange={(v) => setWarningsOnly(v === 'warnings')}
      />
    </div>
  );

  const basemapControl = (
    <SegmentedControl label={t.mapStyle} value={basemap} options={BASEMAP_KEYS.map((value) => ({ value, label: t.basemaps[value] }))} onChange={setBasemap} />
  );

  const nearStatus = showNearStatus && (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col gap-2 rounded-lg border p-3 text-sm shadow-[var(--shadow-float)] sm:flex-row sm:items-center ${
        nearMe.kind === 'error' ? 'border-amber/50 bg-[#fffaeb] text-amber-ink' : 'border-line bg-surface text-ink'
      }`}
    >
      <span className="min-w-0 flex-1">
        {nearMe.kind === 'locating' && t.locating}
        {nearMe.kind === 'picking' && t.picking}
        {nearMe.kind === 'error' && t.nearErrors[nearMe.reason]}
      </span>
      <span className="flex shrink-0 flex-wrap items-center gap-1.5">
        {nearMe.kind !== 'picking' && (
          <Button variant="secondary" size="sm" onClick={onPickOnMap}>
            {t.tapMap}
          </Button>
        )}
        {nearMe.kind === 'error' && nearMe.reason !== 'unsupported' && nearMe.reason !== 'insecure' && (
          <Button size="sm" onClick={onNearMe}>
            {t.tryAgain}
          </Button>
        )}
        <Button variant="ghost" size="sm" onClick={onCancelNearMe}>
          {t.cancel}
        </Button>
      </span>
    </div>
  );

  // --- Phones: one row of controls; area and map style live in a sheet ------
  if (!isDesktop) {
    return (
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 space-y-2 p-2 [&>*]:pointer-events-auto">
        <div className="flex gap-2 rounded-xl bg-surface p-1.5 shadow-[var(--shadow-float)]">
          {searchBox}
          {nearMeButton}
          <button
            type="button"
            onClick={() => setFiltersOpen(true)}
            data-guide="map-area"
            className="relative inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 text-sm font-semibold text-ink hover:bg-sunken"
            aria-label={areaDepth ? t.areaAndStyleSelected(areaName) : t.areaAndStyle}
          >
            <SlidersHorizontal className="size-4 text-accent" aria-hidden="true" />
            <span aria-hidden="true" className="max-[359px]:hidden">{t.area}</span>
            {areaDepth > 0 && (
              <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-accent text-[11px] font-bold text-white">
                {areaDepth}
              </span>
            )}
          </button>
        </div>

        {showControl(true)}

        {areaName && !showNearStatus && (
          <button
            type="button"
            onClick={() => setFiltersOpen(true)}
            className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-sm font-medium text-ink shadow-[var(--shadow-float)]"
          >
            <MapPin className="size-3.5 shrink-0 text-accent" aria-hidden="true" />
            <span className="truncate">{areaName}</span>
          </button>
        )}

        {nearStatus}

        <Sheet
          open={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          title={t.areaAndStyle}
          description={countLabel}
          footer={
            <div className="flex gap-2">
              {areaDepth > 0 && (
                <Button
                  variant="secondary"
                  className="flex-1"
                  onClick={() => {
                    navigateTo('root');
                  }}
                >
                  {t.clearArea}
                </Button>
              )}
              <Button className="flex-1" onClick={() => setFiltersOpen(false)}>
                {t.showOnMap}
              </Button>
            </div>
          }
        >
          <div className="space-y-5">
            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-ink">{t.area}</h3>
              {breadcrumb}
              {areaPickers}
              {unpinnedNote}
              {reportLink}
            </section>
            <section className="space-y-2">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                <Layers className="size-4 text-ink-subtle" aria-hidden="true" /> {t.mapStyle}
              </h3>
              {basemapControl}
            </section>
          </div>
        </Sheet>
      </div>
    );
  }

  // --- Desktop: a floating panel at the top left ---------------------------
  return (
    <div className="absolute left-4 top-4 z-30 w-[26rem] max-w-[calc(100%-2rem)] space-y-2">
      <div className="space-y-3 rounded-xl border border-line bg-surface p-3 shadow-[var(--shadow-float)]">
        <div className="flex gap-2">
          {searchBox}
          {nearMeButton}
        </div>
        {showControl(false)}
        <div className="flex items-center justify-between gap-2">
          {breadcrumb}
          <span className="tabular shrink-0 text-xs text-ink-subtle">{countLabel}</span>
        </div>
        {areaPickers}
        {unpinnedNote}
        {reportLink}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          <div data-guide="map-style">{basemapControl}</div>
          {guideButton}
        </div>
      </div>
      {nearStatus}
    </div>
  );
}
