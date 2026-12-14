'use client';

import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { formatCurrency } from '@/lib/format';
import { areaPath } from '@/lib/areas/slug';
import { summariseRegions, usePh3dData, warningLevel } from './ph-3d';

/** Regions ranked by the share of projects with warning signs. */
export function RegionsTable() {
  const { data, isLoading, isError } = usePh3dData();
  const regions = data ? summariseRegions(data).sort((a, b) => b.flagged / b.count - a.flagged / a.count) : [];
  const maxShare = Math.max(...regions.map((r) => r.flagged / r.count), 0.0001);

  return (
    <section aria-labelledby="regions-title" className="border-b border-line bg-surface">
      <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
        <div className="max-w-2xl">
          <h2 id="regions-title" className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            Warning signs by region
          </h2>
          <p className="mt-3 max-w-[65ch] text-base leading-relaxed text-ink-muted">
            Regions ranked by the share of projects whose record shows at least one warning sign, such as being past the
            deadline or showing no work. Open a region for its report card: its provinces, projects with warning signs and top contractors.
          </p>
        </div>

        {isError ? (
          <p role="alert" className="mt-8 rounded-lg border border-line bg-canvas p-5 text-sm text-ink-muted">
            Regional figures could not be loaded right now. The{' '}
            <Link href="/map" className="font-semibold text-accent underline">
              map
            </Link>{' '}
            still works.
          </p>
        ) : (
          <div className="mt-8 overflow-hidden rounded-xl border border-line">
            <div className="hidden grid-cols-[minmax(0,1.6fr)_7rem_7rem_minmax(0,1.4fr)_9rem_1.5rem] gap-4 border-b border-line bg-canvas px-5 py-3 text-xs font-semibold text-ink-muted md:grid">
              <span>Region</span>
              <span className="text-right">Projects</span>
              <span className="text-right">With warnings</span>
              <span>Share with warnings</span>
              <span className="text-right">Contract amounts</span>
              <span />
            </div>
            <ul className="divide-y divide-line">
              {isLoading
                ? Array.from({ length: 8 }, (_, i) => (
                    <li key={i} className="px-5 py-4" aria-hidden="true">
                      <div className="shimmer h-5 w-2/3 rounded" />
                    </li>
                  ))
                : regions.map((r) => {
                    const share = r.count > 0 ? r.flagged / r.count : 0;
                    const level = warningLevel(share);
                    return (
                      <li key={r.name}>
                        <Link
                          href={r.name === 'Other areas' ? '/map' : areaPath(r.name)}
                          className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-5 py-3.5 transition-colors duration-150 hover:bg-canvas md:grid-cols-[minmax(0,1.6fr)_7rem_7rem_minmax(0,1.4fr)_9rem_1.5rem]"
                        >
                          <span className="min-w-0 font-semibold text-ink group-hover:text-accent">{r.name}</span>
                          <span className="tabular text-right text-sm font-semibold text-ink md:hidden">
                            {(share * 100).toFixed(1)}%
                          </span>
                          <span className="tabular hidden text-right text-sm text-ink-muted md:block">
                            {r.count.toLocaleString('en-PH')}
                          </span>
                          <span className="tabular hidden text-right text-sm text-ink-muted md:block">
                            {r.flagged.toLocaleString('en-PH')}
                          </span>
                          <span className="col-span-2 flex items-center gap-3 md:col-span-1">
                            <span className="h-2 flex-1 overflow-hidden rounded-full bg-sunken" aria-hidden="true">
                              <span
                                className="block h-full rounded-full"
                                style={{ width: `${Math.max((share / maxShare) * 100, 2)}%`, backgroundColor: level.color }}
                              />
                            </span>
                            <span className="tabular hidden w-12 text-right text-sm font-semibold text-ink md:inline">
                              {(share * 100).toFixed(1)}%
                            </span>
                          </span>
                          <span className="col-span-2 text-xs text-ink-subtle md:hidden">
                            {r.flagged.toLocaleString('en-PH')} of {r.count.toLocaleString('en-PH')} projects ·{' '}
                            {formatCurrency(r.budgetPHP)}
                          </span>
                          <span className="tabular hidden text-right text-sm text-ink-muted md:block">
                            {formatCurrency(r.budgetPHP)}
                          </span>
                          <ChevronRight className="hidden size-4 text-ink-subtle group-hover:text-accent md:block" aria-hidden="true" />
                        </Link>
                      </li>
                    );
                  })}
            </ul>
          </div>
        )}

        {data && (
          <p className="mt-3 text-xs leading-relaxed text-ink-subtle">
            Counted from each project&apos;s saved location, including {data.totals.approximate.toLocaleString('en-PH')}{' '}
            projects with an approximate location. {data.totals.unplaced.toLocaleString('en-PH')} projects have no
            confirmed province and are not counted here.
          </p>
        )}

        <Link href="/areas" className="mt-4 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-accent hover:underline">
          Every province, city and town
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
