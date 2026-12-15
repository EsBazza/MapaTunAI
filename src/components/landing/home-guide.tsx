'use client';

import { useMemo } from 'react';
import { GuideButton, useGuide, type GuideStep } from '@/components/guide/guide';
import { useDict } from '@/i18n/client';

/** The home page's step-by-step guide and its replay button (on the navy hero). */
export function HomeGuide({ className = '' }: { className?: string }) {
  const t = useDict().tour;
  const steps = useMemo<GuideStep[]>(
    () => [
      { target: '[data-guide="home-search"]', ...t.home[0] },
      { target: '[data-guide="home-near"]', ...t.home[1] },
      { target: '[data-guide="lang"]', ...t.home[2] },
      { target: '[data-guide="home-totals"]', ...t.home[3] },
      { target: '[data-guide="home-country"]', ...t.home[4] },
      { target: '[data-guide="nav-map"]', ...t.home[5] },
    ],
    [t],
  );
  const guide = useGuide('home', steps);
  return (
    <>
      <GuideButton onClick={guide.start} label={t.helpButton} tone="onNavy" className={className} />
      {guide.ui}
    </>
  );
}
