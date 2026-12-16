'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Pause, Play, RotateCw } from 'lucide-react';
import type { YearPhoto } from '@/lib/satellite-releases';
import { buttonClass } from '@/components/ui';
import { useDict, useLang } from '@/i18n/client';

/**
 * Every DIFFERENT satellite photo of the site, one per year, as ready-made
 * pictures from our server (the same ones the before/after view uses). A live
 * map of archive tiles loaded slowly or stayed blank for older years; these
 * load once, are cached, and switch instantly.
 */
export default function SatelliteYears({ projectId }: { projectId: string }) {
  const t = useDict().project.satYears;
  const lang = useLang();
  const { data, isLoading, isError, refetch } = useQuery<{ years: YearPhoto[] }>({
    queryKey: ['satellite-years', projectId],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}/satellite/years`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    },
    staleTime: 24 * 60 * 60 * 1000,
  });
  const years = data?.years ?? [];
  const [index, setIndex] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [loaded, setLoaded] = useState<Record<number, 'ok' | 'failed'>>({});
  const current = index ?? years.length - 1;
  const photo = years[current];

  // Play: step through the years; stop at the newest.
  useEffect(() => {
    if (!playing) return;
    const id = setTimeout(() => {
      if (current >= years.length - 1) setPlaying(false);
      else setIndex(current + 1);
    }, 1400);
    return () => clearTimeout(id);
  }, [playing, current, years.length]);

  const monthYear = (iso: string) =>
    new Date(iso).toLocaleDateString(lang === 'fil' ? 'fil-PH' : 'en-PH', { month: 'short', year: 'numeric' });

  if (isLoading) return <div className="aspect-square w-full animate-pulse rounded-xl bg-sunken sm:aspect-[4/3]" aria-busy="true" />;
  if (isError || years.length === 0) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface p-5 text-sm text-ink-muted">
        <span>{isError ? t.error : t.none}</span>
        {isError && (
          <button type="button" onClick={() => refetch()} className={buttonClass('secondary')}>
            <RotateCw className="size-4" aria-hidden="true" /> {t.retry}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-navy-950 sm:aspect-[4/3]">
        {/* Photos stack; only the chosen one shows. The chosen year and its neighbours load (and stay), so
            stepping through is instant without building every year's photo up front. */}
        {years.map((y, i) =>
          Math.abs(i - current) > 1 && !loaded[y.year] ? null : (
          // eslint-disable-next-line @next/next/no-img-element -- same-origin API image, sized server-side
          <img
            key={y.year}
            src={y.url}
            alt={i === current ? t.alt(y.year) : ''}
            aria-hidden={i === current ? undefined : true}
            decoding="async"
            onLoad={() => setLoaded((l) => ({ ...l, [y.year]: 'ok' }))}
            onError={() => setLoaded((l) => ({ ...l, [y.year]: 'failed' }))}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${i === current ? 'opacity-100' : 'opacity-0'}`}
          />
          ),
        )}
        {!loaded[photo.year] && <div className="shimmer absolute inset-0" aria-hidden="true" />}
        {loaded[photo.year] === 'failed' && (
          <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-white/80">{t.photoFailed}</p>
        )}
        <span className="tabular absolute left-3 top-3 rounded-md bg-scrim/75 px-2.5 py-1 text-base font-bold text-white">{photo.year}</span>
      </div>

      <p className="text-sm text-ink-muted" aria-live="polite">
        {t.caption(photo.year, monthYear(photo.releaseDate))}
      </p>

      {years.length > 1 && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (!playing && current >= years.length - 1) setIndex(0);
              setPlaying((p) => !p);
            }}
            aria-label={playing ? t.pause : t.play}
            className={buttonClass('secondary')}
          >
            {playing ? <Pause className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
            <span className="max-sm:sr-only">{playing ? t.pauseShort : t.playShort}</span>
          </button>
          <div role="group" aria-label={t.yearsLabel} className="flex min-w-0 flex-1 gap-1 overflow-x-auto scrollbar-none">
            {years.map((y, i) => (
              <button
                key={y.year}
                type="button"
                aria-pressed={i === current}
                onClick={() => {
                  setPlaying(false);
                  setIndex(i);
                }}
                className={`tabular min-h-11 shrink-0 rounded-lg px-3 text-sm font-medium transition-colors duration-150 ${
                  i === current ? 'bg-ink text-surface' : 'text-ink-muted hover:bg-sunken hover:text-ink'
                }`}
              >
                {y.year}
              </button>
            ))}
          </div>
        </div>
      )}
      {years.length === 1 && <p className="text-sm text-ink-muted">{t.onlyOne}</p>}
    </div>
  );
}
