'use client';

import { useEffect, type MutableRefObject, type RefObject } from 'react';
import mapboxgl from 'mapbox-gl';
import type { MapDict } from '@/i18n/dictionaries/map';
import { ClusterMarkerLayer } from '../lib/cluster-markers';
import { SRC } from '../lib/map-layers';
import { pinPopupHtml, clusterPopupHtml, type PinPopupData } from '../lib/popups';

export const PIN_LAYERS = ['pins', 'pin-icons'];

/**
 * Mouse and touch on the map: hover popups, a tap or click on a pin, the donut
 * cluster markers, and a redraw after each move. Touch screens show a tapped
 * pin as a card (onPinPreview) instead of opening the project.
 */
export function usePinInteractions({
  mapRef,
  isMapLoaded,
  markersRef,
  renderClusters,
  getExpansionZoom,
  openProject,
  onPinPreview,
  t,
  localize,
}: {
  mapRef: RefObject<mapboxgl.Map | null>;
  isMapLoaded: boolean;
  markersRef: MutableRefObject<ClusterMarkerLayer | null>;
  renderClusters: () => Promise<void>;
  getExpansionZoom: (clusterId: number) => Promise<number>;
  openProject: (id: string) => void;
  onPinPreview: (pin: PinPopupData) => void;
  t: MapDict;
  localize: (href: string) => string;
}) {
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded) return;

    const isTouch = window.matchMedia('(hover: none)').matches;
    let hoveredId: string | number | null = null;
    let renderTimeout: ReturnType<typeof setTimeout> | null = null;

    // 'mtn-popup' strips Mapbox's white frame (see map.css)
    const pinPopup = new mapboxgl.Popup({
      closeButton: isTouch,
      closeOnClick: isTouch,
      offset: 14,
      maxWidth: '300px',
      className: 'mtn-popup',
    });
    const clusterPopup = new mapboxgl.Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 22,
      maxWidth: '280px',
      className: 'mtn-popup',
    });

    const setHover = (id: string | number | null) => {
      if (hoveredId !== null && map.getSource(SRC.projects)) {
        map.setFeatureState({ source: SRC.projects, id: hoveredId }, { hover: false });
      }
      hoveredId = id;
      if (id !== null) map.setFeatureState({ source: SRC.projects, id }, { hover: true });
    };

    const pinData = (feature: mapboxgl.GeoJSONFeature): PinPopupData => {
      const p = (feature.properties ?? {}) as Record<string, unknown>;
      return {
        id: String(p.i ?? ''),
        name: typeof p.n === 'string' ? p.n : undefined,
        category: String(p.c ?? 'Other'),
        budget: Number(p.b ?? 0),
        progress: Number(p.g ?? 0),
        risk: Number(p.risk ?? 0) as 0 | 1 | 2,
        done: Number(p.done ?? 0) === 1,
      };
    };

    const showPinPopup = (feature: mapboxgl.GeoJSONFeature, withLink: boolean) => {
      const p = (feature.properties ?? {}) as Record<string, unknown>;
      const coords = (feature.geometry as GeoJSON.Point).coordinates as [number, number];
      pinPopup.setLngLat(coords).setHTML(pinPopupHtml(pinData(feature), withLink, t, localize(`/projects/${encodeURIComponent(String(p.i ?? ''))}`))).addTo(map);

      // Keep navigation inside the app (no full page reload)
      const link = pinPopup.getElement()?.querySelector<HTMLAnchorElement>('[data-project-link]');
      link?.addEventListener('click', (e) => {
        e.preventDefault();
        openProject(String(p.i ?? ''));
      });
    };

    // Donut clusters (HTML markers)
    const markers = new ClusterMarkerLayer(map, {
      onClick: async (clusterId, coords) => {
        const zoom = map.getZoom();
        const expansion = await getExpansionZoom(clusterId);
        map.easeTo({
          center: coords,
          zoom: Math.min(Math.max(expansion + 0.5, zoom + 2), 16),
          duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 600,
        });
      },
      onEnter: (_el, mix, coords) => {
        if (isTouch) return;
        clusterPopup.setLngLat(coords).setHTML(clusterPopupHtml(mix, t)).addTo(map);
      },
      onLeave: () => clusterPopup.remove(),
      words: t,
    });
    markersRef.current = markers;

    const onMoveEnd = () => {
      if (renderTimeout) clearTimeout(renderTimeout);
      renderTimeout = setTimeout(() => void renderClusters(), 40);
    };

    const onPinClick = (e: mapboxgl.MapMouseEvent) => {
      // While choosing a spot for "near me", a tap sets the spot, it doesn't open a project
      if (map.getContainer().closest('.mtn-picking')) return;
      const feature = map.queryRenderedFeatures(e.point, { layers: PIN_LAYERS.filter((l) => map.getLayer(l)) })[0];
      const id = feature?.properties?.i as string | undefined;
      if (!feature || !id) return;
      // On touch screens a tap shows the project card at the bottom; its button opens the project
      if (isTouch) {
        onPinPreview(pinData(feature));
        return;
      }
      openProject(id);
    };

    const onPinMove = (e: mapboxgl.MapMouseEvent & { features?: mapboxgl.GeoJSONFeature[] }) => {
      const feature = e.features?.[0];
      if (!feature) return;
      map.getCanvas().style.cursor = 'pointer';
      if (feature.id !== undefined && feature.id !== hoveredId) {
        setHover(feature.id);
        if (!isTouch) showPinPopup(feature, false);
      }
    };

    const onPinLeave = () => {
      map.getCanvas().style.cursor = '';
      setHover(null);
      if (!isTouch) pinPopup.remove();
    };

    map.on('moveend', onMoveEnd);
    map.on('click', PIN_LAYERS, onPinClick);
    map.on('mousemove', PIN_LAYERS, onPinMove);
    map.on('mouseleave', PIN_LAYERS, onPinLeave);

    // Draw the donuts for the current view now that the layer exists
    void renderClusters();

    return () => {
      map.off('moveend', onMoveEnd);
      map.off('click', PIN_LAYERS, onPinClick);
      map.off('mousemove', PIN_LAYERS, onPinMove);
      map.off('mouseleave', PIN_LAYERS, onPinLeave);
      markers.clear();
      if (markersRef.current === markers) markersRef.current = null;
      pinPopup.remove();
      clusterPopup.remove();
      if (renderTimeout) clearTimeout(renderTimeout);
    };
  }, [isMapLoaded, mapRef, markersRef, renderClusters, getExpansionZoom, openProject, onPinPreview, t, localize]);
}
