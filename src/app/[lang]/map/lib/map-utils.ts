import type mapboxgl from 'mapbox-gl';
import type { SidebarPoint } from './map-types';

/** A list of projects for the side panel. */
export interface PointList {
  /** What this list answers (selection key or near-me coordinates) */
  key: string;
  items: SidebarPoint[];
  total: number;
}

/**
 * `map.isStyleLoaded()` is false while *any* source or tile is loading, which
 * used to make border layers silently skip. Sources and layers can be added
 * as soon as the style JSON itself is parsed.
 */
export function styleReady(map: mapboxgl.Map): boolean {
  return Boolean((map as unknown as { style?: { _loaded?: boolean } }).style?._loaded);
}

export async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url);
    return res.ok ? ((await res.json()) as T) : null;
  } catch (err) {
    console.error(`Failed to load ${url}:`, err);
    return null;
  }
}

/** The fields of /api/projects that the side list needs. */
export interface UnpinnedProject {
  id: string;
  name: string;
  budgetPHP: number;
  progress: number;
  status: string;
  category: string;
  flagOverpaid?: boolean;
  flagStalled?: boolean;
  flagNeverStarted?: boolean;
  flagOverdue?: boolean;
}

/** Same risk rule as the pins (cluster.worker riskFromFlags). */
export function toSidebarPoint(p: UnpinnedProject): SidebarPoint {
  const risk = p.flagOverpaid ? 2 : p.flagStalled || p.flagNeverStarted || p.flagOverdue ? 1 : 0;
  return {
    id: p.id,
    name: p.name,
    budget: p.budgetPHP,
    progress: p.progress,
    category: p.category,
    risk,
    done: p.status === 'Completed',
  };
}
