'use client';

import { useState } from 'react';
import Link from '@/i18n/link';
import { ChevronRight } from 'lucide-react';
import { formatCurrency } from '@/lib/format';
import { shortRegion } from '@/lib/location/display';
import { warningLevel } from '@/components/landing/ph-3d/data';
import { useDict } from '@/i18n/client';

export interface RankedRegion {
  name: string;
  slug: string;
  projects: number;
  flagged: number;
  budgetPHP: number;
}

/**
 * Regions ranked by the share of projects with warning signs, from the same
 * AreaStats totals as the rest of the Areas pages (passed in by the server page).
 */
export function RegionRanking({ regions, unplaced }: { regions: RankedRegion[]; unplaced: number }) {
  const t = useDict().areas.ranking;
  // Phones: the top five first; the full list is a tap away (17 rows is a long scroll).
  const [showAll, setShowAll] = useState(false);
  const rows = regions
    .filter((r) => r.projects > 0)
    .map((r) => ({ ...r, share: r.flagged / r.projects }))
    .sort((a, b) => b.share - a.share);
  const maxShare = Math.max(...rows.map((r) => r.share), 0.0001);
  const n = (v: number) => v.toLocaleString('en-PH');

  return (
    <section aria-labelledby="ranking-title" className="mx-auto max-w-4xl px-4 pt-8 sm:px-8">
      <h2 id="ranking-title" className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">
        {t.title}
      </h2>
      <p className="mt-2 max-w-[65ch] text-base leading-relaxed text-ink-muted">{t.body}</p>

      <div className="mt-5 overflow-hidden rounded-xl border border-line bg-surface">
        <div className="hidden grid-cols-[minmax(0,1.5fr)_5.5rem_6.5rem_minmax(0,1.3fr)_8rem_1rem] gap-4 border-b border-line bg-canvas px-5 py-3 text-xs font-semibold text-ink-muted md:grid">
          <span>{t.colRegion}</span>
          <span className="text-right">{t.colProjects}</span>
          <span className="text-right">{t.colFlagged}</span>
          <span>{t.colShare}</span>
          <span className="text-right">{t.colAmounts}</span>
          <span />
        </div>
        <ol className="divide-y divide-line">
          {rows.map((r, i) => {
            const level = warningLevel(r.share);
            return (
              <li key={r.slug} className={i >= 5 && !showAll ? 'max-md:hidden' : undefined}>
                <Link
                  href={`/areas/${r.slug}`}
                  className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-5 py-3.5 transition-colors duration-150 hover:bg-canvas md:grid-cols-[minmax(0,1.5fr)_5.5rem_6.5rem_minmax(0,1.3fr)_8rem_1rem]"
                >
                  <span className="min-w-0 font-semibold text-ink group-hover:text-accent">{shortRegion(r.name)}</span>
                  <span className="tabular text-right text-sm font-semibold text-ink md:hidden">{(r.share * 100).toFixed(1)}%</span>
                  <span className="tabular hidden text-right text-sm text-ink-muted md:block">{n(r.projects)}</span>
                  <span className="tabular hidden text-right text-sm text-ink-muted md:block">{n(r.flagged)}</span>
                  <span className="col-span-2 flex items-center gap-3 md:col-span-1">
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-sunken" aria-hidden="true">
                      <span
                        className="block h-full rounded-full"
                        style={{ width: `${Math.max((r.share / maxShare) * 100, 2)}%`, backgroundColor: level.color }}
                      />
                    </span>
                    <span className="tabular hidden w-12 text-right text-sm font-semibold text-ink md:inline">{(r.share * 100).toFixed(1)}%</span>
                  </span>
                  <span className="col-span-2 text-xs text-ink-subtle md:hidden">
                    {t.ofProjects(n(r.flagged), n(r.projects))} · {formatCurrency(r.budgetPHP)}
                  </span>
                  <span className="tabular hidden text-right text-sm text-ink-muted md:block">{formatCurrency(r.budgetPHP)}</span>
                  <ChevronRight className="hidden size-4 text-ink-subtle group-hover:text-accent md:block" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ol>
        {!showAll && rows.length > 5 && (
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className="flex min-h-12 w-full items-center justify-center border-t border-line text-sm font-semibold text-accent hover:bg-canvas md:hidden"
          >
            {t.showAll(rows.length)}
          </button>
        )}
      </div>
      <p className="mt-3 text-xs leading-relaxed text-ink-subtle">{t.footnote(n(Math.max(0, unplaced)))}</p>
    </section>
  );
}
