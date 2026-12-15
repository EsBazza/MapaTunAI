import type { Metadata } from 'next';
import Link from '@/i18n/link';
import { Section } from '@/components/ui';
import { SiteFooter } from '@/components/site-footer';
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
        <div className="mx-auto max-w-6xl space-y-3 px-4 py-8 sm:px-8 lg:py-12">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl text-navy">{t.title}</h1>
          <p className="max-w-[65ch] text-base leading-relaxed text-ink-muted">{t.body}</p>
          {tree.country && (
            <p className="tabular text-sm text-ink-muted">
              {t.totals(n(tree.country.projects), formatCurrency(tree.country.budgetPHP), share(tree.country.flagged, tree.country.projects))}
            </p>
          )}
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-4 px-4 py-6 sm:px-8 md:grid-cols-2 lg:grid-cols-3">
        {tree.regions.map((r) => {
          const provinces = provincesOf(r.id);
          return (
            <Section
              key={r.id}
              id={`region-${r.slug}`}
              title={shortRegion(r.name)}
              action={<span className="tabular text-sm text-ink-muted">{n(r.projects)}</span>}
            >
              <Link href={`/areas/${r.slug}`} className="inline-flex min-h-10 items-center text-sm font-semibold text-accent hover:underline">
                {t.regionReport(share(r.flagged, r.projects))}
              </Link>
              {provinces.length > 0 && (
                <ul className="flex flex-wrap gap-x-4 text-sm">
                  {provinces.map((p) => (
                    <li key={p.id}>
                      <Link href={`/areas/${r.slug}/${p.slug}`} className="inline-flex min-h-10 items-center text-accent underline decoration-accent/30 underline-offset-4 hover:decoration-accent">
                        {p.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          );
        })}
      </div>

      <SiteFooter className="mt-10" />
    </div>
  );
}
