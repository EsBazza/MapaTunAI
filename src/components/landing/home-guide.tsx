'use client';

import { useMemo } from 'react';
import { GUIDE_IDS, GuideButton, handOffGuide, useGuide, type GuideStep } from '@/components/guide/guide';
import { useDict, useRouter } from '@/i18n/client';

/**
 * The site's general tour and its replay button (on the hero). It walks through the
 * home page, then its last step opens the map, where the map's steps carry on.
 */
export function HomeGuide({ className = '' }: { className?: string }) {
  const t = useDict().tour;
  const router = useRouter();
  const steps = useMemo<GuideStep[]>(
    () => [
      { ...t.home[0] },
      { target: '[data-guide="nav-search"]', ...t.home[1] },
      { target: '[data-guide="lang"]', ...t.home[2] },
      { target: '[data-guide="home-totals"]', ...t.home[3] },
      { target: '[data-guide="home-news"]', ...t.home[4] },
      { target: '[data-guide="home-country"]', ...t.home[5] },
      {
        target: '[data-guide="nav-map"]',
        ...t.home[6],
        action: {
          label: t.toMap,
          run: (done) => {
            handOffGuide(GUIDE_IDS.map, done); // the map's steps: src/app/[lang]/map/MapView.tsx
            router.push('/map');
          },
        },
      },
    ],
    [t, router],
  );
  // The tour covers the map too, so the map doesn't offer its own afterwards.
  const guide = useGuide(GUIDE_IDS.home, steps, { alsoSeen: [GUIDE_IDS.map] });
  return (
    <>
      <GuideButton onClick={guide.start} label={t.helpButton} tone="onNavy" className={className} />
      {guide.ui}
    </>
  );
}
