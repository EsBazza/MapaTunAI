'use client';

import { useEffect, useState } from 'react';
import type { PointList } from '../lib/map-utils';
import { isInPhilippines } from './useNearMe';
import type { useSupercluster } from './useSupercluster';

/** Try the smallest circle first; widen until something is found. */
export const NEAR_ME_RADII_KM = [5, 10, 25, 50];
/** Beyond 50 km we just list the closest projects, at any distance. */
const NEAREST_FALLBACK_KM = 3000;
const ZOOM_FOR_RADIUS: Record<number, number> = { 5: 12.3, 10: 11.3, 25: 10, 50: 9 };

type ListNear = ReturnType<typeof useSupercluster>['listNear'];

/**
 * Projects near a spot: 5 km first, then wider, then simply the closest ones.
 * Moves the camera once per answer.
 */
export function useNearMeList({
  coords,
  isReady,
  namesReady,
  warningsOnly,
  listNear,
  flyTo,
}: {
  coords: [number, number] | null;
  isReady: boolean;
  /** Bumps each time more project names arrive. */
  namesReady: number;
  warningsOnly: boolean;
  listNear: ListNear;
  flyTo: (center: [number, number], zoom: number) => void;
}) {
  /** radiusKm: the circle that found projects; null = closest projects at any distance */
  const [nearList, setNearList] = useState<(PointList & { radiusKm: number | null }) | null>(null);
  const nearKey = coords ? `${coords.join(',')}|${namesReady}|${warningsOnly}` : '';
  const nearAnswer = nearKey && nearList?.key === nearKey ? nearList : null;
  const nearRadius = nearAnswer ? nearAnswer.radiusKm : null;
  const outsidePh = coords ? !isInPhilippines(coords) : false;

  useEffect(() => {
    if (!coords || !isReady) return;
    let cancelled = false;
    void (async () => {
      for (const radiusKm of NEAR_ME_RADII_KM) {
        const list = await listNear(coords, radiusKm, 40, warningsOnly);
        if (cancelled) return;
        if (list.total > 0) {
          setNearList({ key: nearKey, items: list.items, total: list.total, radiusKm });
          return;
        }
      }
      const nearest = await listNear(coords, NEAREST_FALLBACK_KM, 20, warningsOnly);
      if (!cancelled) setNearList({ key: nearKey, items: nearest.items, total: nearest.items.length, radiusKm: null });
    })();
    return () => {
      cancelled = true;
    };
  }, [coords, nearKey, isReady, listNear, warningsOnly]);

  // Move the camera once per answer
  const nearFlyKey = nearAnswer ? nearKey : '';
  useEffect(() => {
    if (!nearFlyKey || !nearAnswer || !coords) return;
    if (!outsidePh) {
      flyTo(coords, nearAnswer.radiusKm ? ZOOM_FOR_RADIUS[nearAnswer.radiusKm] ?? 11 : 9);
    } else if (nearAnswer.items[0]?.coordinates) {
      flyTo(nearAnswer.items[0].coordinates, 10);
    }
    // Only when a new answer arrives (nearFlyKey changes)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nearFlyKey]);

  return { nearAnswer, nearRadius, outsidePh };
}
