'use client';

import { useState, type ReactNode } from 'react';
import Link from '@/i18n/link';
import { ChartColumn, Layers, LoaderCircle, LocateFixed, MapPin, SlidersHorizontal, X } from 'lucide-react';
import { Button, SegmentedControl, Sheet } from '@/components/ui';
import { useIsDesktop } from '@/hooks/use-media-query';
import { shortRegion } from '@/lib/location';
import { areaPath } from '@/lib/areas/slug';
import { useDict } from '@/i18n/client';
import type { NearMeStatus } from '../hooks/useNearMe';
import MapSearch, { type MapSearchProps } from './MapSearch';
import { AreaBreadcrumb, AreaPickers, type AreaPickersProps, type DrillLevel } from './AreaPickers';

export type { BarangayItem } from './AreaPickers';

interface DrillDownPanelProps extends MapSearchProps, Omit<AreaPickersProps, 'barangays' | 'loadingBarangays'> {
  totalPoints: number;
  isReady: boolean;
  navigateTo: (level: DrillLevel) => void;
  basemap: Basemap;
  setBasemap: (v: Basemap) => void;
  nearMe: NearMeStatus;
  onNearMe: () => void;
  onPickOnMap: () => void;
  onCancelNearMe: () => void;
  barangays?: AreaPickersProps['barangays'];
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
    <MapSearch onFlyToLocation={onFlyToLocation} onSelectProject={onSelectProject} onFocusProject={onFocusProject} />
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
          ? 'border-accent bg-accent text-on-fill'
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
    <AreaBreadcrumb region={region} province={province} municipality={municipality} barangay={barangay} navigateTo={navigateTo} />
  );

  const areaPickers = (
    <AreaPickers
      sortedRegions={sortedRegions}
      region={region}
      province={province}
      municipality={municipality}
      barangay={barangay}
      setRegion={setRegion}
      setProvince={setProvince}
      setMunicipality={setMunicipality}
      setBarangay={setBarangay}
      getProvinces={getProvinces}
      getCities={getCities}
      barangays={barangays}
      loadingBarangays={loadingBarangays}
    />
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
        nearMe.kind === 'error' ? 'border-amber/50 bg-amber-50 text-amber-ink' : 'border-line bg-surface text-ink'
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
              <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-accent text-[11px] font-bold text-on-fill">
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
