'use client';

import { useState, useEffect, useRef, useCallback, useMemo, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useDict, useLocalize, useRouter } from '@/i18n/client';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import './map.css';
import DrillDownPanel, { type Basemap } from './components/DrillDownPanel';
import ProjectSidebar from './components/ProjectSidebar';
import MapLegend from './components/MapLegend';
import PinPreview from './components/PinPreview';
import { GUIDE_IDS, useGuide, type GuideStep } from '@/components/guide/guide';
import { useMapInstance } from './hooks/useMapInstance';
import { useLocationHierarchy } from './hooks/useLocationHierarchy';
import { useOverview } from './hooks/useOverview';
import { overviewClusters } from './lib/cluster-index';
import { useSupercluster } from './hooks/useSupercluster';
import { useDrillDown } from './hooks/useDrillDown';
import { useNearMe } from './hooks/useNearMe';
import { useBoundaries } from './hooks/useBoundaries';
import { useBarangays } from './hooks/useBarangays';
import { useNearMeList, NEAR_ME_RADII_KM } from './hooks/useNearMeList';
import { useUnpinned } from './hooks/useUnpinned';
import { usePinInteractions } from './hooks/usePinInteractions';
import type { ClusterMarkerLayer } from './lib/cluster-markers';
import { normName, provinceKeys, regionKey, geometriesOf, type BoundaryCollection } from './lib/boundaries';
import { selectArea } from './lib/area-selection';
import { SRC, upsertSource, ensureLayers, emptyCollection, circlePolygon } from './lib/map-layers';
import { isDarkMap } from './lib/basemaps';
import { useTheme } from '@/lib/theme';
import { fetchJson, styleReady, type PointList } from './lib/map-utils';
import type { PinPopupData } from './lib/popups';
import type { ClusterOrPoint, SidebarPoint, WorkerFilters } from './lib/map-types';
import { getBBox, createInvertedMask, toPolygons, type LngLatBounds } from '@/lib/geo-bounds';

const NATIONAL_VIEW: { center: [number, number]; zoom: number } = { center: [122.0, 12.8], zoom: 5.8 };

function MapContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const t = useDict().map;
  const guideT = useDict().tour;
  const guideSteps = useMemo<GuideStep[]>(
    () => [
      { target: '[data-guide="map-near"]', ...guideT.map[1] },
      { target: '[data-guide="map-search"]', ...guideT.map[0] },
      { target: '[data-guide="map-area"]', ...guideT.map[2] },
      { target: '[data-guide="map-show"]', ...guideT.map[6] },
      { ...guideT.map[3] },
      { target: '[data-guide="map-legend"]', ...guideT.map[4] },
      { target: '[data-guide="map-style"]', ...guideT.map[5] },
    ],
    [guideT],
  );
  // The map's part of the site tour: it starts here when the home page's tour hands over
  // (src/components/landing/home-guide.tsx). Visitors who come straight here are offered it once.
  const guide = useGuide(GUIDE_IDS.map, guideSteps);
  const localize = useLocalize();
  const mapContainerRef = useRef<HTMLDivElement>(null);

  const [basemap, setBasemap] = useState<Basemap>('streets');
  // "Only warning signs": pins, clusters and the near-me list show only projects with one.
  const [warningsOnly, setWarningsOnly] = useState(false);
  /** Touch devices: the tapped pin, shown as a card at the bottom. */
  const [pinPreview, setPinPreview] = useState<PinPopupData | null>(null);
  const dark = useTheme() === 'dark';
  const { mapRef, isMapLoaded, styleLoadCount, currentZoom, flyTo, fitBounds } = useMapInstance(
    mapContainerRef,
    basemap,
    dark,
  );
  // Overlays take their dark colours on the dark street map (read by syncMap after each style load).
  const darkMapRef = useRef(isDarkMap(basemap, dark));
  useEffect(() => {
    darkMapRef.current = isDarkMap(basemap, dark);
  }, [basemap, dark]);
  const {
    isReady,
    namesReady,
    loadError,
    totalPoints,
    unlocated,
    metadata,
    provinceCounts,
    getClusters,
    applyFilters,
    listPoints,
    getExpansionZoom,
    findProject,
    listNear,
  } = useSupercluster();
  // Area lists once the map can draw; fallback camera targets once every pin is in.
  const { sortedRegions, getProvinces, getCities, getCentroid } = useLocationHierarchy({
    loadLists: isMapLoaded,
    loadCentroids: isReady,
  });
  const overview = useOverview();
  const drill = useDrillDown();
  /** The overview covers every project in the whole country only: not while an area is picked or warnings are filtered. */
  const overviewAllowedRef = useRef(true);
  useEffect(() => {
    overviewAllowedRef.current = !drill.region && !drill.province && !drill.municipality && !warningsOnly;
  }, [drill.region, drill.province, drill.municipality, warningsOnly]);

  // --- Boundary data -------------------------------------------------------
  const { regionsFc, provincesFc, munisFc, boundaryIndex } = useBoundaries({
    currentZoom,
    province: drill.province,
    municipality: drill.municipality,
  });

  // --- Other UI state ------------------------------------------------------
  const selectedProjectId = searchParams.get('project') || searchParams.get('projectId');
  const nearMe = useNearMe();
  const nearMeCoords = nearMe.coords;
  const [areaList, setAreaList] = useState<PointList | null>(null);
  const markersRef = useRef<ClusterMarkerLayer | null>(null);
  const pulseMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const youMarkerRef = useRef<mapboxgl.Marker | null>(null);

  /** Everything the map needs to rebuild itself after a basemap switch. */
  const mapDataRef = useRef({
    regions: null as BoundaryCollection | null,
    provinces: null as BoundaryCollection | null,
    munis: null as BoundaryCollection | null,
    barangays: null as BoundaryCollection | null,
    selection: emptyCollection(),
    mask: emptyCollection(),
    nearMe: emptyCollection(),
    provinceCounts: new Map<number, number>(),
    selectedPinId: null as string | null,
    hoverListId: null as string | null,
  });
  const renderSeqRef = useRef(0);
  const lastFitRef = useRef('');

  // --- Draw clusters/pins for the current viewport -------------------------
  const renderClusters = useCallback(async () => {
    const map = mapRef.current;
    if (!map) return;
    // Until the worker has every pin, zoomed-out views come from the overview file.
    const fromOverview = !isReady && overview !== null && overviewAllowedRef.current;
    if (!isReady && !fromOverview) return;
    const bounds = map.getBounds();
    if (!bounds) return;

    const seq = ++renderSeqRef.current;
    const bbox: [number, number, number, number] = [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()];
    const clusters = fromOverview ? overviewClusters(overview, bbox, map.getZoom()) : await getClusters(bbox, map.getZoom());
    // A newer render started while we waited: drop this stale result
    if (seq !== renderSeqRef.current || !styleReady(map)) return;

    const source = map.getSource(SRC.projects) as mapboxgl.GeoJSONSource | undefined;
    source?.setData({ type: 'FeatureCollection', features: clusters } as GeoJSON.FeatureCollection);
    // Clusters are drawn as HTML donuts; single projects stay map layers
    markersRef.current?.update(clusters as ClusterOrPoint[]);
  }, [mapRef, isReady, overview, getClusters]);

  // The overview arrived after the map was ready: draw it now.
  useEffect(() => {
    if (overview && isMapLoaded && !isReady) void renderClusters();
  }, [overview, isMapLoaded, isReady, renderClusters]);

  // More project names arrived (the worker loads them per area): redraw so popups show them.
  useEffect(() => {
    if (namesReady) void renderClusters();
  }, [namesReady, renderClusters]);

  // --- Make sure every source + layer exists (idempotent) ------------------
  const syncMap = useCallback(() => {
    const map = mapRef.current;
    if (!map || !styleReady(map)) return false;
    const d = mapDataRef.current;

    // Static boundary sources are only added once per style (they are large)
    if (d.regions && !map.getSource(SRC.regions)) upsertSource(map, SRC.regions, d.regions as unknown as GeoJSON.FeatureCollection, 'psgcCode');
    if (d.provinces && !map.getSource(SRC.provinces)) upsertSource(map, SRC.provinces, d.provinces as unknown as GeoJSON.FeatureCollection, 'psgcCode');
    if (d.munis && !map.getSource(SRC.munis)) upsertSource(map, SRC.munis, d.munis as unknown as GeoJSON.FeatureCollection, 'psgcCode');

    upsertSource(map, SRC.barangays, (d.barangays as unknown as GeoJSON.FeatureCollection | null) ?? emptyCollection());
    upsertSource(map, SRC.selection, d.selection);
    upsertSource(map, SRC.mask, d.mask);
    upsertSource(map, SRC.nearMe, d.nearMe);
    if (!map.getSource(SRC.projects)) upsertSource(map, SRC.projects, emptyCollection(), 'i');

    ensureLayers(map, darkMapRef.current);

    if (map.getSource(SRC.provinces)) {
      d.provinceCounts.forEach((count, code) => {
        map.setFeatureState({ source: SRC.provinces, id: code }, { count });
      });
    }
    if (d.selectedPinId) {
      map.setFeatureState({ source: SRC.projects, id: d.selectedPinId }, { selected: true });
    }
    return true;
  }, [mapRef]);

  /** Run syncMap now, or as soon as the style is ready. */
  const syncMapSoon = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!syncMap()) map.once('style.load', () => syncMap());
  }, [mapRef, syncMap]);

  // --- Initial + basemap change: rebuild everything ------------------------
  useEffect(() => {
    if (!isMapLoaded) return;
    syncMapSoon();
    void renderClusters();
  }, [isMapLoaded, styleLoadCount, syncMapSoon, renderClusters]);

  // --- Read URL params ------------------------------------------------------
  useEffect(() => {
    const rawRegion = searchParams.get('region');
    const rawProvince = searchParams.get('province');
    const m = searchParams.get('city') || searchParams.get('municipality');
    // Links use the database names ("Region IV-A (CALABARZON)", "Davao de Oro"); the area
    // lists use older ones ("CALABARZON (Region IV-A)", "Compostela Valley"). Pick the list's.
    const region = rawRegion ? sortedRegions.find((x) => regionKey(x.name) === regionKey(rawRegion)) : undefined;
    const r = region?.name ?? rawRegion;
    let p = rawProvince;
    if (rawProvince && region) {
      const key = normName(rawProvince);
      const match =
        region.provinces.find((x) => normName(x.name) === key) ??
        region.provinces.find((x) => provinceKeys(x.name).includes(key));
      if (match) p = match.name;
    }
    if (r) drill.setRegion(r);
    if (p) drill.setProvince(p);
    if (m) drill.setMunicipality(m);
    // Only react to URL changes (and the area list arriving), not to the (stable) setters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, sortedRegions]);

  useEffect(() => {
    const d = mapDataRef.current;
    d.regions = regionsFc;
    d.provinces = provincesFc;
    d.munis = munisFc;
    if (isMapLoaded) syncMapSoon();
  }, [regionsFc, provincesFc, munisFc, isMapLoaded, syncMapSoon]);

  // --- Province shading = number of projects (same data as the pins) -------
  useEffect(() => {
    if (!boundaryIndex || !metadata || !provinceCounts.length) return;
    const counts = new Map<number, number>();
    metadata.provinces.forEach((name, i) => {
      const regionName = metadata.regions[metadata.provinceToRegion[i]];
      for (const code of boundaryIndex.provinceCodes(name, regionName)) {
        counts.set(code, (counts.get(code) ?? 0) + (provinceCounts[i] ?? 0));
      }
    });
    mapDataRef.current.provinceCounts = counts;
    if (isMapLoaded) syncMapSoon();
  }, [boundaryIndex, metadata, provinceCounts, isMapLoaded, syncMapSoon]);

  // --- The selected city's PSGC codes, barangay list and borders -----------
  const { cityCodes, barangayFc, barangays, loadingBarangays } = useBarangays({ boundaryIndex, munisFc, drill, getCentroid });

  useEffect(() => {
    mapDataRef.current.barangays = barangayFc;
    if (isMapLoaded) syncMapSoon();
  }, [barangayFc, isMapLoaded, syncMapSoon]);

  // --- What area is selected, and which border do we draw? -----------------
  const selection = useMemo(
    () =>
      selectArea(boundaryIndex, barangayFc, cityCodes, {
        region: drill.region,
        province: drill.province,
        municipality: drill.municipality,
        barangay: drill.barangay,
      }),
    [boundaryIndex, barangayFc, cityCodes, drill.region, drill.province, drill.municipality, drill.barangay],
  );

  // Draw the outline + dark mask, and fit the camera to it
  useEffect(() => {
    const d = mapDataRef.current;
    const geometries = geometriesOf(selection.features);
    d.selection = { type: 'FeatureCollection', features: selection.features as unknown as GeoJSON.Feature[] };
    d.mask = geometries.length
      ? { type: 'FeatureCollection', features: [createInvertedMask(geometries) as unknown as GeoJSON.Feature] }
      : emptyCollection();
    if (isMapLoaded) syncMapSoon();

    // Fit once per user choice, and again if a deeper border arrives later
    const fitKey = `${drill.focusSeq}|${selection.key}`;
    if (!isMapLoaded || fitKey === lastFitRef.current) return;

    if (selection.requested === 'none') {
      if (drill.focusSeq > 0) {
        lastFitRef.current = fitKey;
        flyTo(NATIONAL_VIEW.center, NATIONAL_VIEW.zoom);
      }
      return;
    }

    let target: LngLatBounds | null = null;
    if (selection.level === selection.requested) {
      target = getBBox(geometries);
    } else if (selection.requested === 'barangay' && drill.barangayBounds) {
      target = drill.barangayBounds;
    } else {
      // No polygon for this exact area (e.g. a lake): use its centroid box
      target =
        getCentroid({
          region: drill.region,
          province: drill.province,
          municipality: drill.municipality,
          cityFile: drill.cityFile,
        })?.bounds ?? getBBox(geometries);
    }
    if (target) {
      lastFitRef.current = fitKey;
      fitBounds(target);
    }
  }, [selection, isMapLoaded, drill.focusSeq, drill.barangayBounds, drill.region, drill.province, drill.municipality, drill.cityFile, syncMapSoon, fitBounds, flyTo, getCentroid]);

  // --- Filter pins to the selected area -------------------------------------
  useEffect(() => {
    if (!isReady) return;
    let cancelled = false;

    const filters: WorkerFilters = { warningsOnly };
    const drawnArea = selection.level === 'city' || selection.level === 'barangay';
    if (drawnArea) {
      // Pins match the drawn outline exactly
      filters.polygons = selection.features.flatMap((f) => toPolygons(f.geometry));
      filters.bounds = getBBox(geometriesOf(selection.features)) ?? undefined;
    } else {
      if (drill.region) filters.region = drill.region;
      if (drill.province) filters.province = drill.province;
    }

    void applyFilters(filters).then(async () => {
      if (cancelled) return;
      void renderClusters();
      if (!drawnArea) return;
      const list = await listPoints(40);
      if (!cancelled) setAreaList({ key: `${selection.key}|${namesReady}`, items: list.items, total: list.total });
    });

    return () => {
      cancelled = true;
    };
    // namesReady: refresh the list once project names arrive
  }, [isReady, namesReady, selection, drill.region, drill.province, warningsOnly, applyFilters, listPoints, renderClusters]);

  // --- Selected project from the URL ----------------------------------------
  useEffect(() => {
    if (!selectedProjectId || !isMapLoaded || !isReady) return;
    let cancelled = false;
    const map = mapRef.current;
    const d = mapDataRef.current;

    if (map && d.selectedPinId && styleReady(map) && map.getSource(SRC.projects)) {
      map.setFeatureState({ source: SRC.projects, id: d.selectedPinId }, { selected: false });
    }
    d.selectedPinId = selectedProjectId;

    void findProject(selectedProjectId).then(async (coords) => {
      if (cancelled) return;
      let target = coords;
      if (!target) {
        const data = await fetchJson<{ project?: { gpsLat?: number; gpsLng?: number; location?: { exactPin?: boolean } } }>(
          `/api/projects/${encodeURIComponent(selectedProjectId)}`,
        );
        const p = data?.project;
        // Only an exact pin is worth flying to; anything else would point at the wrong place
        target = p?.location?.exactPin && p.gpsLat && p.gpsLng ? [p.gpsLng, p.gpsLat] : null;
      }
      if (!cancelled && target) {
        flyTo(target, 15);
        // Two pulses, then a steady ring, so the eye finds the chosen project
        pulseMarkerRef.current?.remove();
        const el = document.createElement('div');
        el.className = 'mtn-pulse';
        if (map) pulseMarkerRef.current = new mapboxgl.Marker({ element: el }).setLngLat(target).addTo(map);
      }
      syncMapSoon();
    });
    return () => {
      cancelled = true;
    };
  }, [selectedProjectId, isMapLoaded, isReady, mapRef, findProject, flyTo, syncMapSoon]);

  // --- Near me ---------------------------------------------------------------
  const { nearAnswer, nearRadius, outsidePh } = useNearMeList({
    coords: nearMeCoords,
    isReady,
    namesReady,
    warningsOnly,
    listNear,
    flyTo,
  });

  // Draw the circle that was actually used, plus a "you are here" dot
  useEffect(() => {
    const map = mapRef.current;
    mapDataRef.current.nearMe =
      nearMeCoords && nearRadius ? circlePolygon(nearMeCoords, nearRadius) : emptyCollection();
    if (isMapLoaded) syncMapSoon();

    youMarkerRef.current?.remove();
    youMarkerRef.current = null;
    if (!map || !nearMeCoords || outsidePh) return;
    const el = document.createElement('div');
    el.className = 'mtn-you';
    el.setAttribute('aria-hidden', 'true');
    youMarkerRef.current = new mapboxgl.Marker({ element: el }).setLngLat(nearMeCoords).addTo(map);
  }, [nearMeCoords, nearRadius, outsidePh, isMapLoaded, syncMapSoon, mapRef]);

  // "Projects near me" on the landing page links here with ?near=1
  const { locate } = nearMe;
  const wantsNear = searchParams.get('near') === '1';
  const nearRequestedRef = useRef(false);
  useEffect(() => {
    if (!wantsNear || nearRequestedRef.current || !isMapLoaded) return;
    nearRequestedRef.current = true;
    void locate();
  }, [wantsNear, isMapLoaded, locate]);

  // While picking, the next tap on the map sets the location
  const picking = nearMe.status.kind === 'picking';
  const { pick } = nearMe;
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded || !picking) return;
    const onPick = (e: mapboxgl.MapMouseEvent) => pick([e.lngLat.lng, e.lngLat.lat]);
    map.once('click', onPick);
    return () => {
      map.off('click', onPick);
    };
  }, [picking, pick, isMapLoaded, mapRef]);

  // --- Side list: "near me" wins over the selected city/barangay -----------
  const drawnArea = selection.level === 'city' || selection.level === 'barangay';
  const areaKey = `${selection.key}|${namesReady}`;
  const pickedSpot = nearMe.status.kind === 'located' && nearMe.status.source === 'picked';
  const youLabel = pickedSpot ? t.sidebar.pickedSpot : t.sidebar.you;
  const lastRadius = NEAR_ME_RADII_KM[NEAR_ME_RADII_KM.length - 1];
  let nearSubtitle: string | undefined;
  if (nearAnswer && outsidePh) {
    nearSubtitle = t.sidebar.outsidePh;
  } else if (nearAnswer && nearRadius && nearRadius > NEAR_ME_RADII_KM[0]) {
    nearSubtitle = t.sidebar.wider(NEAR_ME_RADII_KM[0]);
  } else if (nearAnswer && !nearRadius) {
    nearSubtitle = t.sidebar.nothingWithin(lastRadius);
  }
  // --- Projects in the picked area that have no exact pin --------------------
  const { unpinned, unpinnedQuery, showUnpinned, list: unpinnedList, open: setUnpinnedOpen } = useUnpinned({
    metadata,
    provinceCounts,
    drawnArea,
    province: drill.province,
    region: drill.region,
    nearMeActive: Boolean(nearMeCoords),
  });

  const sidebar = nearMeCoords
    ? {
        mode: 'near' as const,
        title: !nearAnswer
          ? t.sidebar.near(youLabel)
          : nearRadius
            ? t.sidebar.within(nearRadius, youLabel)
            : t.sidebar.closest,
        subtitle: nearSubtitle,
        items: nearAnswer ? nearAnswer.items : [],
        total: nearAnswer ? nearAnswer.total : 0,
        loading: !nearAnswer,
      }
    : drawnArea
      ? {
          mode: 'area' as const,
          title: drill.barangay ? t.sidebar.barangay(drill.barangay) : drill.municipality,
          subtitle: undefined as string | undefined,
          items: areaList?.key === areaKey ? areaList.items : [],
          total: areaList?.key === areaKey ? areaList.total : 0,
          loading: areaList?.key !== areaKey,
        }
      : showUnpinned && unpinned
        ? {
            mode: 'unpinned' as const,
            title: t.sidebar.unpinnedTitle(unpinned.label),
            subtitle: t.sidebar.unpinnedSubtitle as string | undefined,
            items: unpinnedList?.items ?? [],
            total: unpinnedList?.total ?? 0,
            loading: !unpinnedList,
          }
        : null;

  // --- Mouse / touch interactions -------------------------------------------
  const openProject = useCallback(
    (id: string) => router.push(`/projects/${encodeURIComponent(id)}`),
    [router],
  );

  /** Search result chosen: select it on the map (URL drives the selection + pulse). */
  const focusProject = useCallback(
    (id: string) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set('project', id);
      params.delete('projectId');
      router.replace(`/map?${params.toString()}`, { scroll: false });
    },
    [router, searchParams],
  );

  usePinInteractions({
    mapRef,
    isMapLoaded,
    markersRef,
    renderClusters,
    getExpansionZoom,
    openProject,
    onPinPreview: setPinPreview,
    t,
    localize,
  });

  // Remove one-off markers when leaving the page
  useEffect(
    () => () => {
      pulseMarkerRef.current?.remove();
      youMarkerRef.current?.remove();
    },
    [],
  );

  // Highlight a pin while hovering its row in the side list
  const onHoverSidebarItem = useCallback(
    (item: SidebarPoint | null) => {
      const map = mapRef.current;
      if (!map || !styleReady(map) || !map.getSource(SRC.projects)) return;
      const d = mapDataRef.current;
      if (d.hoverListId) map.setFeatureState({ source: SRC.projects, id: d.hoverListId }, { hover: false });
      d.hoverListId = item?.id ?? null;
      if (item) map.setFeatureState({ source: SRC.projects, id: item.id }, { hover: true });
    },
    [mapRef],
  );

  const sidebarMode = sidebar?.mode;
  const { setMunicipality } = drill;
  const { reset: resetNearMe } = nearMe;
  const closeSidebar = useCallback(() => {
    if (sidebarMode === 'near') resetNearMe();
    else if (sidebarMode === 'unpinned') setUnpinnedOpen(null);
    else setMunicipality('');
  }, [sidebarMode, setMunicipality, resetNearMe, setUnpinnedOpen]);

  const hasToken = Boolean(process.env.NEXT_PUBLIC_MAPBOX_TOKEN);

  return (
    <div className={`relative h-full w-full overflow-hidden bg-canvas ${picking ? 'mtn-picking' : ''}`}>
      <div ref={mapContainerRef} className="h-full w-full" />

      {!hasToken && (
        <div className="absolute inset-0 z-40 flex items-center justify-center p-6 text-center text-sm text-ink-muted">
          {t.noToken}
        </div>
      )}

      {(loadError || (!isReady && hasToken)) && (
        <div
          role="status"
          className="absolute bottom-6 left-1/2 z-30 -translate-x-1/2 rounded-full border border-line bg-surface px-4 py-2 text-sm text-ink shadow-[var(--shadow-float)]"
        >
          {loadError ? t.loadError(loadError) : t.loading}
        </div>
      )}

      <DrillDownPanel
        totalPoints={totalPoints}
        isReady={isReady}
        sortedRegions={sortedRegions}
        region={drill.region}
        province={drill.province}
        municipality={drill.municipality}
        barangay={drill.barangay}
        setRegion={drill.setRegion}
        setProvince={drill.setProvince}
        setMunicipality={drill.setMunicipality}
        setBarangay={drill.setBarangay}
        navigateTo={drill.navigateTo}
        basemap={basemap}
        warningsOnly={warningsOnly}
        setWarningsOnly={setWarningsOnly}
        setBasemap={setBasemap}
        getProvinces={getProvinces}
        getCities={getCities}
        barangays={barangays}
        loadingBarangays={loadingBarangays}
        onFlyToLocation={(coords, zoom) => flyTo(coords, zoom ?? 15)}
        onSelectProject={openProject}
        onFocusProject={focusProject}
        nearMe={nearMe.status}
        onNearMe={nearMe.locate}
        onPickOnMap={nearMe.startPicking}
        onCancelNearMe={nearMe.reset}
        unpinned={unpinned ? { count: unpinned.count, label: unpinned.label } : null}
        onShowUnpinned={unpinnedQuery ? () => setUnpinnedOpen(unpinnedQuery) : undefined}
      />

      <MapLegend
        unlocated={unlocated}
        // Phones: under the search bar and the All / Only warning signs switch.
        phoneTop="7.75rem"
      />
      {guide.ui}

      {pinPreview && <PinPreview pin={pinPreview} onClose={() => setPinPreview(null)} />}

      {sidebar && (
        <ProjectSidebar
          title={sidebar.title}
          subtitle={sidebar.subtitle}
          items={sidebar.items}
          total={sidebar.total}
          loading={sidebar.loading}
          emptyText={sidebar.mode === 'near' ? t.sidebar.emptyNear : t.sidebar.emptyArea}
          onSelectProject={openProject}
          onHoverProject={onHoverSidebarItem}
          onClose={closeSidebar}
        />
      )}
    </div>
  );
}

/** The whole map, loaded by page.tsx only when the page mounts (mapbox-gl is ~470 KB gzipped). */
export default function MapView() {
  return (
    <Suspense fallback={<div className="h-full w-full bg-canvas" />}>
      <MapContent />
    </Suspense>
  );
}
