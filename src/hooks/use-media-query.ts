'use client';

import { useSyncExternalStore } from 'react';

/**
 * True while the media query matches. Server render and first paint use
 * `serverDefault`, so pick the value that is right for phones when unsure.
 */
export function useMediaQuery(query: string, serverDefault = false): boolean {
  return useSyncExternalStore(
    (notify) => {
      const mql = window.matchMedia(query);
      mql.addEventListener('change', notify);
      return () => mql.removeEventListener('change', notify);
    },
    () => window.matchMedia(query).matches,
    () => serverDefault,
  );
}

/** Tailwind `md` and up: tablets in landscape and desktops. */
export const useIsDesktop = () => useMediaQuery('(min-width: 48rem)');
