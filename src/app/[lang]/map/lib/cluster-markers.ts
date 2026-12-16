import mapboxgl from 'mapbox-gl';
import { PIN_COLORS, RISK_LABELS, type ClusterFeature, type ClusterOrPoint } from './map-types';
import type { MapDict } from '@/i18n/dictionaries/map';

/**
 * Clusters are drawn as HTML markers: a disc with the count, ringed by an SVG
 * donut of its mix of projects (red / amber / green / grey).
 *
 * Markers are cached by a key that includes their contents: panning reuses the
 * same DOM nodes, and only genuinely new clusters are created (and animated in).
 * After a zoom in, a new group starts where the bigger group it split from was
 * and moves out to its own place, so the eye can follow where it came from.
 */

export interface ClusterMix {
  total: number;
  red: number;
  amber: number;
  green: number;
  done: number;
  budget: number;
}

interface CachedMarker {
  marker: mapboxgl.Marker;
  el: HTMLDivElement;
  total: number;
}

const SEGMENTS: Array<{ key: keyof Omit<ClusterMix, 'total' | 'budget'>; color: string; label: string }> = [
  { key: 'red', color: PIN_COLORS.red, label: RISK_LABELS.red },
  { key: 'amber', color: PIN_COLORS.amber, label: RISK_LABELS.amber },
  { key: 'green', color: PIN_COLORS.green, label: RISK_LABELS.green },
  { key: 'done', color: PIN_COLORS.done, label: RISK_LABELS.done },
];

/** Max markers that get a staggered entrance in one update; the rest appear together. */
const STAGGER_LIMIT = 8;
const STAGGER_MS = 24;
const ENTER_MS = 200;
/** A group that split out of a bigger one: how long it takes to reach its place, and how many do it per update. */
const SPLIT_MS = 340;
const SPLIT_LIMIT = 16;
/** How far (px) a new group may be from the group it split from. */
const SPLIT_REACH = 180;
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';

export function mixOf(props: Record<string, unknown>): ClusterMix {
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : Number(v) || 0);
  return {
    total: n(props.totalProjects ?? props.point_count),
    red: n(props.redCount),
    amber: n(props.amberCount),
    green: n(props.greenCount),
    done: n(props.doneCount),
    budget: n(props.totalBudget),
  };
}

export function abbreviateCount(count: number): string {
  if (count >= 10000) return `${Math.round(count / 1000)}k`;
  if (count >= 1000) return `${(Math.round(count / 100) / 10).toString()}k`;
  return String(count);
}

/** Diameter in px: grows with log(count) so 50k is bigger than 50, but not 1000× bigger. */
export function clusterSize(count: number): number {
  return Math.round(Math.min(64, Math.max(32, 26 + 8.5 * Math.log10(Math.max(count, 2)))));
}

/** Screen-reader / tooltip text, so the meaning never depends on colour alone. t: the page language's map words. */
export function describeMix(mix: ClusterMix, t?: Pick<MapDict, 'risk' | 'clusterAria'>): string {
  const parts = SEGMENTS.filter((s) => mix[s.key] > 0).map(
    (s) => `${mix[s.key].toLocaleString('en-PH')} ${(t ? t.risk[s.key] : s.label).toLowerCase()}`,
  );
  if (t) return t.clusterAria(mix.total.toLocaleString('en-PH'), parts.join(', '));
  return `${mix.total.toLocaleString('en-PH')} projects${parts.length ? `: ${parts.join(', ')}` : ''}. Press to zoom in.`;
}

function donutSvg(mix: ClusterMix, size: number): string {
  const stroke = Math.max(4, Math.round(size * 0.12));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const total = Math.max(1, SEGMENTS.reduce((sum, s) => sum + mix[s.key], 0));
  // Tiny gap between segments reads as separate slices without an outline
  const gap = SEGMENTS.filter((s) => mix[s.key] > 0).length > 1 ? Math.min(2, c * 0.01) : 0;

  let offset = 0;
  const arcs: string[] = [];
  for (const seg of SEGMENTS) {
    const value = mix[seg.key];
    if (value <= 0) continue;
    const full = (value / total) * c;
    // Keep very small shares visible: a red sliver matters even at 0.1%
    const len = Math.max(full - gap, Math.min(3, full + 2));
    arcs.push(
      `<circle r="${r}" cx="${size / 2}" cy="${size / 2}" fill="none" stroke="${seg.color}" stroke-width="${stroke}"` +
        ` stroke-dasharray="${len.toFixed(2)} ${(c - len).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" />`,
    );
    offset += full;
  }

  return (
    `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true" focusable="false"` +
    ` style="transform:rotate(-90deg)">` +
    `<circle r="${r}" cx="${size / 2}" cy="${size / 2}" fill="none" style="stroke:var(--color-sunken)" stroke-width="${stroke}" />` +
    arcs.join('') +
    `</svg>`
  );
}

function keyOf(feature: ClusterFeature, mix: ClusterMix): string {
  return `${feature.properties.cluster_id}:${mix.red}:${mix.amber}:${mix.green}:${mix.done}`;
}

export interface ClusterMarkerHandlers {
  onClick: (clusterId: number, coords: [number, number]) => void;
  onEnter?: (el: HTMLElement, mix: ClusterMix, coords: [number, number]) => void;
  onLeave?: () => void;
  /** The page language's words for the marker's label. */
  words?: Pick<MapDict, 'risk' | 'clusterAria'>;
}

export class ClusterMarkerLayer {
  private cache = new Map<string, CachedMarker>();
  private reduceMotion: boolean;

  constructor(
    private map: mapboxgl.Map,
    private handlers: ClusterMarkerHandlers,
  ) {
    this.reduceMotion =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  update(features: ClusterOrPoint[]) {
    const wanted = new Map<string, { cluster: ClusterFeature; mix: ClusterMix; coords: [number, number] }>();
    for (const feature of features) {
      if (!('cluster' in feature.properties) || !feature.properties.cluster) continue;
      const cluster = feature as ClusterFeature;
      const mix = mixOf(cluster.properties as unknown as Record<string, unknown>);
      wanted.set(keyOf(cluster, mix), { cluster, mix, coords: cluster.geometry.coordinates as [number, number] });
    }

    // Groups about to go, where they are on screen now: a new, smaller group nearby split out of one of them.
    const leaving: Array<{ x: number; y: number; total: number }> = [];
    if (!this.reduceMotion) {
      for (const [key, cached] of this.cache) {
        if (wanted.has(key)) continue;
        const at = this.map.project(cached.marker.getLngLat());
        leaving.push({ x: at.x, y: at.y, total: cached.total });
      }
    }

    let entering = 0;
    let splitting = 0;
    for (const [key, { cluster, mix, coords }] of wanted) {
      const cached = this.cache.get(key);
      if (cached) {
        cached.marker.setLngLat(coords);
        continue;
      }
      const el = this.createElement(cluster, mix, coords);
      const marker = new mapboxgl.Marker({ element: el, anchor: 'center' }).setLngLat(coords).addTo(this.map);
      this.cache.set(key, { marker, el, total: mix.total });

      let from: { dx: number; dy: number } | undefined;
      if (splitting < SPLIT_LIMIT && leaving.length > 0) {
        const at = this.map.project(coords);
        let best = SPLIT_REACH ** 2;
        for (const l of leaving) {
          const d = (l.x - at.x) ** 2 + (l.y - at.y) ** 2;
          if (l.total > mix.total && d < best) {
            best = d;
            from = { dx: l.x - at.x, dy: l.y - at.y };
          }
        }
        if (from) splitting++;
      }
      this.animateIn(el, entering++, from);
    }

    for (const [key, cached] of this.cache) {
      if (!wanted.has(key)) {
        cached.marker.remove();
        this.cache.delete(key);
      }
    }
  }

  clear() {
    for (const cached of this.cache.values()) cached.marker.remove();
    this.cache.clear();
  }

  private createElement(cluster: ClusterFeature, mix: ClusterMix, coords: [number, number]): HTMLDivElement {
    const size = clusterSize(mix.total);
    const root = document.createElement('div');
    root.className = 'mtn-cluster';
    root.setAttribute('role', 'button');
    root.setAttribute('tabindex', '0');
    root.setAttribute('aria-label', describeMix(mix, this.handlers.words));

    // Mapbox owns the root's transform (positioning), so all motion lives on the body
    const body = document.createElement('div');
    body.className = 'mtn-cluster__body';
    body.style.width = `${size}px`;
    body.style.height = `${size}px`;
    body.innerHTML =
      donutSvg(mix, size) +
      `<span class="mtn-cluster__count" style="font-size:${size >= 52 ? 14 : size >= 40 ? 12.5 : 11.5}px">${abbreviateCount(mix.total)}</span>`;
    root.appendChild(body);

    const id = cluster.properties.cluster_id;
    const activate = (e: Event) => {
      e.stopPropagation();
      this.handlers.onLeave?.();
      this.handlers.onClick(id, coords);
    };
    root.addEventListener('click', activate);
    root.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        activate(e);
      }
    });
    root.addEventListener('mouseenter', () => this.handlers.onEnter?.(root, mix, coords));
    root.addEventListener('mouseleave', () => this.handlers.onLeave?.());
    root.addEventListener('focus', () => this.handlers.onEnter?.(root, mix, coords));
    root.addEventListener('blur', () => this.handlers.onLeave?.());
    return root;
  }

  /**
   * WAAPI: transform + opacity only, runs off the main thread where supported.
   * from: the offset to the group this one split from; it starts there, small, and moves out.
   */
  private animateIn(root: HTMLDivElement, index: number, from?: { dx: number; dy: number }) {
    const body = root.firstElementChild as HTMLElement | null;
    if (!body || typeof body.animate !== 'function') return;
    if (this.reduceMotion) {
      body.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ENTER_MS, easing: EASE_OUT, fill: 'backwards' });
      return;
    }
    if (from) {
      body.animate(
        [
          { opacity: 0.4, transform: `translate(${from.dx.toFixed(1)}px, ${from.dy.toFixed(1)}px) scale(0.55)` },
          { opacity: 1, transform: 'none' },
        ],
        { duration: SPLIT_MS, easing: EASE_OUT, fill: 'backwards' },
      );
      return;
    }
    const delay = index < STAGGER_LIMIT ? index * STAGGER_MS : STAGGER_LIMIT * STAGGER_MS;
    body.animate(
      [
        { opacity: 0, transform: 'scale(0.9)' },
        { opacity: 1, transform: 'scale(1)' },
      ],
      { duration: ENTER_MS, delay, easing: EASE_OUT, fill: 'backwards' },
    );
  }
}
