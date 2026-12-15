'use client';

import { Component, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import Link from '@/i18n/link';
import { useDict, useRouter } from '@/i18n/client';
import { useInView, useReducedMotion } from 'motion/react';
import { Box } from 'lucide-react';
import { FallbackMap } from './fallback-map';
import { WARNING_LEVELS, mapHrefFor, usePh3dData, withLiveTotals } from './data';
import { useHomeStats } from '../live-totals';

// three.js is ~600 KB: only fetched on large screens with a mouse, or on request.
const PhilippinesScene = dynamic(() => import('./scene'), {
  ssr: false,
  loading: () => <StageSkeleton />,
});

function StageSkeleton({ onNavy = false }: { onNavy?: boolean }) {
  return <div className={`shimmer h-full w-full rounded-xl ${onNavy ? 'shimmer-dark' : ''}`} aria-hidden="true" />;
}

let webglSupport: boolean | undefined;
function hasWebGL(): boolean {
  if (webglSupport === undefined) {
    try {
      const canvas = document.createElement('canvas');
      webglSupport = Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
    } catch {
      webglSupport = false;
    }
  }
  return webglSupport;
}

/** If the WebGL scene throws (lost context, old driver), fall back to the flat map. */
class SceneBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.warn('3D view failed, showing the flat map instead:', error);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

const noopSubscribe = () => () => undefined;
function useWebGL(): boolean | null {
  return useSyncExternalStore(noopSubscribe, hasWebGL, () => null);
}

function subscribeVisibility(cb: () => void) {
  document.addEventListener('visibilitychange', cb);
  return () => document.removeEventListener('visibilitychange', cb);
}
function usePageVisible() {
  return useSyncExternalStore(subscribeVisibility, () => document.visibilityState === 'visible', () => true);
}

/** Big screen with a precise pointer: the only place 3D loads by itself. */
const DESKTOP_3D = '(min-width: 64rem) and (pointer: fine)';
function useDesktop3d() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(DESKTOP_3D);
      mq.addEventListener('change', cb);
      return () => mq.removeEventListener('change', cb);
    },
    () => window.matchMedia(DESKTOP_3D).matches,
    () => false,
  );
}

/**
 * The country at a glance: one column (3D) or dot (flat) per province, sized by
 * the number of projects and coloured by the share with warning signs.
 * Phones and reduced-motion visitors get the light flat map, with 3D on request.
 */
/** onNavy: the map sits on the navy hero, so its stage is a deeper navy and its caption light. */
export function CountryMap({ className = '', onNavy = false }: { className?: string; onNavy?: boolean }) {
  const router = useRouter();
  const t = useDict().landing.countryMap;
  const stageRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion() ?? false;
  const desktop3d = useDesktop3d();
  const pageVisible = usePageVisible();
  const onScreen = useInView(stageRef, { amount: 0.15 });

  const webgl = useWebGL();
  const [wants3d, setWants3d] = useState(false);
  const [active, setActive] = useState<number | null>(null);

  const { data, isError } = usePh3dData();
  // Today's figures over the saved shapes, so the popups match the region table and Areas pages.
  const live = useHomeStats().data?.provinces;
  const provinces = useMemo(() => withLiveTotals(data?.provinces ?? [], live), [data, live]);

  const show3d = webgl === true && (wants3d || (desktop3d && !reducedMotion));
  const flat = <FallbackMap provinces={provinces} active={active} onActiveChange={setActive} />;
  const activeProvince = active !== null ? provinces[active] : null;

  return (
    <figure className={className}>
      <div
        ref={stageRef}
        className={`relative aspect-[4/5] w-full overflow-hidden rounded-xl border sm:aspect-square ${
          onNavy ? 'border-white/15 bg-navy-800' : 'border-line bg-[#f1f4f8]'
        }`}
      >
        {isError ? (
          <p
            role="alert"
            className={`flex h-full items-center justify-center p-8 text-center text-sm ${onNavy ? 'text-on-navy-muted' : 'text-ink-muted'}`}
          >
            {t.errorBefore}&nbsp;
            <Link href="/map" className={`font-semibold underline ${onNavy ? 'text-amber-soft' : 'text-accent'}`}>
              {t.errorMap}
            </Link>
            {t.errorAfter.startsWith('.') ? '' : '\u00a0'}
            {t.errorAfter}
          </p>
        ) : !data || webgl === null ? (
          <StageSkeleton onNavy={onNavy} />
        ) : show3d ? (
          <SceneBoundary fallback={<div className="h-full w-full p-4">{flat}</div>}>
            <PhilippinesScene
              provinces={provinces}
              active={active}
              onActiveChange={setActive}
              onOpen={(i) => router.push(mapHrefFor(provinces[i]))}
              running={onScreen && pageVisible}
              reducedMotion={reducedMotion}
              coarsePointer={!desktop3d}
            />
          </SceneBoundary>
        ) : (
          <div className="h-full w-full p-4">{flat}</div>
        )}

        {/* What's under the pointer (or the hint when nothing is). */}
        {data && (
          <p className="pointer-events-none absolute inset-x-3 bottom-3 truncate rounded-lg bg-surface/95 px-3 py-2 text-xs text-ink-muted shadow-[var(--shadow-float)]">
            {activeProvince ? (
              <>
                <strong className="font-semibold text-ink">{activeProvince.name}</strong> ·{' '}
                {t.hover(activeProvince.count.toLocaleString('en-PH'), activeProvince.flagged.toLocaleString('en-PH'))}
              </>
            ) : show3d ? (
              desktop3d ? t.hint3dDesktop : t.hint3dTouch
            ) : (
              t.hintFlat
            )}
          </p>
        )}

        {data && webgl && !show3d && (
          <button
            type="button"
            onClick={() => setWants3d(true)}
            className="absolute right-3 top-3 inline-flex min-h-10 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-ink shadow-[var(--shadow-float)] hover:bg-sunken"
          >
            <Box className="size-4" aria-hidden="true" /> {t.view3d}
          </button>
        )}
      </div>

      <figcaption
        className={`mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs ${onNavy ? 'text-on-navy-muted' : 'text-ink-muted'}`}
      >
        <span>{show3d ? t.caption3d : t.captionFlat}</span>
        {[...WARNING_LEVELS].reverse().map((l) => (
          <span key={l.key} className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ backgroundColor: l.color }} aria-hidden="true" />
            {t.levels[l.key]}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
