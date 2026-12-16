import type { Metadata } from 'next';
import Link from '@/i18n/link';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { SiteFooter } from '@/components/site-footer';
import { RegionRanking } from './region-ranking';
import { formatCurrency } from '@/lib/format';
import { shortRegion } from '@/lib/location/display';
import { getAreaTree } from '@/lib/areas';
import { getDict, getLang } from '@/i18n/server';
import { alternatesFor } from '@/i18n/config';

// Area totals change only with an import (which revalidates the stats tag); this is the fallback.
export const revalidate = 21600;

export async function generateMetadata(): Promise<Metadata> {
  const t = (await getDict()).areas.meta;
  return { title: t.indexTitle, description: t.indexDescription, alternates: alternatesFor(await getLang(), '/areas') };
}

const n = (v: number) => v.toLocaleString('en-PH');
const share = (part: number, whole: number) => {
  const p = whole > 0 ? (part / whole) * 100 : 0;
  return p > 0 && p < 10 ? `${p.toFixed(1)}%` : `${Math.round(p)}%`;
};

/** Every region with its provinces: the way into the area report cards. */
export default async function AreasPage() {
  const tree = await getAreaTree();
  const t = (await getDict()).areas.index;
  const provincesOf = (id: string) => tree.provinces.filter((p) => p.parentId === id && p.projects > 0);

  return (
    <div className="bg-canvas text-ink">
      <header className="border-b border-navy-100 bg-navy-50">
        <div className="mx-auto max-w-4xl space-y-3 px-4 py-8 sm:px-8 lg:py-12">
          <h1 className="text-3xl tracking-tight text-heading sm:text-4xl">{t.title}</h1>
          <p className="max-w-[65ch] text-base leading-relaxed text-ink-muted">{t.body}</p>
          {tree.country && (
            <p className="tabular text-sm text-ink-muted">
              {t.totals(n(tree.country.projects), formatCurrency(tree.country.budgetPHP), share(tree.country.flagged, tree.country.projects))}
            </p>
          )}
        </div>
      </header>

      <RegionRanking
        regions={tree.regions}
        unplaced={(tree.country?.projects ?? 0) - tree.regions.reduce((sum, r) => sum + r.projects, 0)}
      />

      {/* One row per region; provinces fold away so the page stays short. */}
      <h2 className="mx-auto mt-10 max-w-4xl px-4 text-xl font-semibold tracking-tight text-ink sm:px-8 sm:text-2xl">{t.browseTitle}</h2>
      <ul className="mx-auto max-w-4xl divide-y divide-line px-4 py-4 sm:px-8">
        {tree.regions.map((r) => {
          const provinces = provincesOf(r.id);
          return (
            <li key={r.id} id={`region-${r.slug}`} className="py-1">
              <div className="flex items-center gap-3">
                <Link
                  href={`/areas/${r.slug}`}
                  className="group flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-lg py-2 hover:text-accent"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-ink group-hover:text-accent">{shortRegion(r.name)}</span>
                    <span className="tabular block text-sm text-ink-muted">
                      {n(r.projects)} {t.projects} · {share(r.flagged, r.projects)} {t.warnings}
                    </span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-ink-subtle group-hover:text-accent" aria-hidden="true" />
                </Link>
              </div>
              {provinces.length > 0 && (
                <details className="group/p pb-2">
                  <summary className="inline-flex min-h-10 cursor-pointer list-none items-center gap-1 text-sm text-ink-muted hover:text-accent [&::-webkit-details-marker]:hidden">
                    {t.provinces(provinces.length)}
                    <ChevronDown className="size-3.5 transition-transform group-open/p:rotate-180" aria-hidden="true" />
                  </summary>
                  <ul className="flex flex-wrap gap-x-4 pb-1 text-sm">
                    {provinces.map((p) => (
                      <li key={p.id}>
                        <Link href={`/areas/${r.slug}/${p.slug}`} className="inline-flex min-h-10 items-center text-accent underline decoration-accent/30 underline-offset-4 hover:decoration-accent">
                          {p.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </li>
          );
        })}
      </ul>

      <SiteFooter className="mt-10" />
    </div>
  );
}
