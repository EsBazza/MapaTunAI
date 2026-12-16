import Link from '@/i18n/link';
import { ChevronRight, Map as MapIcon, Search } from 'lucide-react';
import { ButtonLink, Section, StatList } from '@/components/ui';
import { SiteFooter } from '@/components/site-footer';
import { NewsGroups } from '@/components/news/in-news';
import { newsForProvince } from '@/lib/news';
import { YearColumns } from '@/components/charts/year-columns';
import { formatCurrency, readableCase } from '@/lib/format';
import { shortRegion } from '@/lib/location/display';
import { childrenOf, type AreaChain, type AreaDetail, type AreaNode, type AreaTree, type FlaggedProject } from '@/lib/areas';
import { areaPath } from '@/lib/areas/slug';
import { getDict, getLang } from '@/i18n/server';
import { statusLabel } from '@/i18n/terms';
import type { AreasDict } from '@/i18n/dictionaries/areas';
import type { Dictionary } from '@/i18n/dictionaries';

const n = (v: number) => v.toLocaleString('en-PH');
const pct = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0);
/** One decimal under 10%, so 0.4% doesn't read as 0%. */
const share = (part: number, whole: number) => {
  const p = pct(part, whole);
  return p > 0 && p < 10 ? `${p.toFixed(1)}%` : `${Math.round(p)}%`;
};

/** The same wording as project cards and the project page. */
function warnings(p: FlaggedProject, t: Dictionary['terms']): string[] {
  const out: string[] = [];
  if (p.flagOverpaid) out.push(t.flags.overpaid);
  if (p.flagStalled) out.push(t.flags.stalled);
  if (p.flagOverdue) out.push(t.flags.overdue);
  if (p.flagNeverStarted) out.push(t.flags.neverStarted);
  return out;
}

/** "Province in Central Luzon", in the page's language. */
export function areaLevelLine(t: AreasDict, chain: AreaChain): string {
  const node = chain[chain.length - 1];
  const parent = chain[chain.length - 2];
  return t.levelLine(node.level, parent ? (parent.level === 'REGION' ? shortRegion(parent.name) : parent.name) : null);
}

function mapHref(chain: AreaChain): string {
  const q = new URLSearchParams({ region: chain[0].name });
  if (chain[1]) q.set('province', chain[1].name);
  if (chain[2]) q.set('city', chain[2].name);
  return `/map?${q}`;
}

/** The search box reads place names, so the area's name is its filter there. */
function searchHref(node: AreaNode): string {
  return `/search?q=${encodeURIComponent(node.level === 'REGION' ? shortRegion(node.name) : node.name)}`;
}

/**
 * One area's report card: totals, projects per year, the projects with warning
 * signs, the contractors that won the most, and the places inside it.
 */
export async function AreaView({ chain, tree, detail }: { chain: AreaChain; tree: AreaTree; detail: AreaDetail }) {
  const dict = await getDict();
  const t = dict.areas;
  const node = chain[chain.length - 1];
  const lang = await getLang();
  // News is filed by province: shown on the province and on its cities and towns.
  const province = chain[1]?.name ?? null;
  const news = province ? newsForProvince(province) : [];
  const places = childrenOf(tree, node).filter((c) => c.projects > 0);
  const inPlaces = places.reduce((s, c) => s + c.projects, 0);
  const outside = Math.max(0, detail.projects - inPlaces);
  const other = Math.max(0, detail.projects - detail.completed - detail.ongoing - detail.terminated);
  const path = (i: number) => areaPath(chain[0].name, chain[1]?.name, i >= 2 ? chain[2]?.name : null);

  return (
    <div className="bg-canvas text-ink">
      <header className="border-b border-navy-100 bg-navy-50">
        <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-8 lg:py-10">
          <nav aria-label={dict.common.breadcrumb} className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-ink-muted">
            <Link href="/areas" className="inline-flex min-h-10 items-center hover:text-accent">
              {t.crumb}
            </Link>
            {chain.map((c, i) => (
              <span key={c.id} className="inline-flex min-w-0 items-center gap-1.5">
                <ChevronRight className="size-3.5 shrink-0 text-ink-subtle" aria-hidden="true" />
                {i < chain.length - 1 ? (
                  <Link href={path(i)} className="inline-flex min-h-10 max-w-[14rem] items-center truncate hover:text-accent">
                    {c.level === 'REGION' ? shortRegion(c.name) : c.name}
                  </Link>
                ) : (
                  <span aria-current="page" className="max-w-[14rem] truncate">
                    {c.level === 'REGION' ? shortRegion(c.name) : c.name}
                  </span>
                )}
              </span>
            ))}
          </nav>

          <div className="space-y-1">
            <p className="text-sm text-ink-muted">{areaLevelLine(t, chain)}</p>
            <h1 className="text-balance break-words text-2xl font-bold leading-snug tracking-tight sm:text-3xl text-heading">{node.name}</h1>
          </div>

          <StatList
            size="lg"
            stats={[
              { label: t.stats.projects, value: n(detail.projects) },
              { label: t.stats.amounts, value: formatCurrency(detail.budgetPHP), tone: 'money' },
              {
                label: t.stats.flagged,
                value: share(detail.flagged, detail.projects),
                note: t.stats.nProjects(n(detail.flagged)),
                tone: detail.flagged > 0 ? 'warning' : 'default',
              },
            ]}
          />
          <StatList
            stats={[
              { label: t.stats.cancelled, value: n(detail.terminated), tone: detail.terminated > 0 ? 'warning' : 'default' },
              {
                label: t.stats.notStarted,
                value: n(detail.neverStarted),
                note: t.stats.due90,
                tone: detail.neverStarted > 0 ? 'warning' : 'default',
              },
              { label: t.stats.exactPin, value: share(detail.exactPins, detail.projects), note: t.stats.nProjects(n(detail.exactPins)) },
            ]}
          />
          <p className="text-xs leading-relaxed text-ink-subtle">
            {node.level === 'CITY' ? t.countedCity : t.countedOther}
            {t.disclaimer}
          </p>

          <div className="flex flex-wrap gap-2">
            <ButtonLink href={mapHref(chain)} variant="primary">
              <MapIcon className="size-4" aria-hidden="true" />
              {t.openMap}
            </ButtonLink>
            <ButtonLink href={searchHref(node)} variant="secondary">
              <Search className="size-4" aria-hidden="true" />
              {t.searchThese}
            </ButtonLink>
          </div>
        </div>
      </header>

      {/* Phones: chart and warnings, then the side facts, then the list of places. Desktop: facts in a side column. */}
      <div className="mx-auto grid max-w-6xl items-start gap-4 px-4 py-6 sm:px-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr]">
        <div className="min-w-0 space-y-4 lg:col-start-1">
          {detail.byYear.length > 1 && (
            <Section title={t.byYear} id="by-year">
              <YearColumns data={detail.byYear} label={t.byYearLabel(node.name)} />
              <p className="text-xs text-ink-subtle">{t.byYearNote}</p>
            </Section>
          )}
          <Flagged detail={detail} node={node} dict={dict} />
          {province && news.length > 0 && (
            <Section title={dict.common.news.title} id="news">
              <p className="text-xs leading-relaxed text-ink-subtle">{dict.common.news.intro}</p>
              <NewsGroups groups={[{ label: dict.common.news.aboutPlace(province), items: news }]} lang={lang} t={dict.common.news} />
            </Section>
          )}
        </div>

        <aside className="min-w-0 space-y-4 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <Section title={t.byStatus} id="by-status">
            <ul className="divide-y divide-line text-sm">
              {[
                [t.statuses.completed, detail.completed],
                [t.statuses.ongoing, detail.ongoing],
                [t.statuses.cancelled, detail.terminated],
                [t.statuses.other, other],
              ].map(([label, v]) => (
                <li key={label} className="flex justify-between gap-3 py-1.5">
                  <span>{label}</span>
                  <span className="tabular text-ink-muted">{n(v as number)}</span>
                </li>
              ))}
            </ul>
          </Section>

          <Section title={t.topContractors} id="contractors">
            {detail.contractors.length === 0 ? (
              <p className="text-sm text-ink-muted">{t.noContractors}</p>
            ) : (
              <>
                <ul className="divide-y divide-line text-sm">
                  {detail.contractors.map((c) => (
                    <li key={c.id}>
                      <Link href={`/contractors/${encodeURIComponent(c.id)}`} className="group flex min-h-11 items-start justify-between gap-3 py-2">
                        <span className="min-w-0">
                          <span className="block font-medium text-ink group-hover:text-accent">{readableCase(c.name)}</span>
                          <span className="block text-xs text-ink-muted">
                            {t.contractorProjects(c.projects)}
                            {c.cancelled > 0 && <span className="text-signal">{t.contractorCancelled(n(c.cancelled))}</span>}
                            {c.revoked && <span className="text-signal">{t.licenceRevoked}</span>}
                          </span>
                        </span>
                        <span className="tabular shrink-0 text-ink-muted">{formatCurrency(c.budgetPHP)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-ink-subtle">{t.contractorsNote}</p>
              </>
            )}
          </Section>
        </aside>

        {places.length > 0 && (
          <div className="min-w-0 lg:col-start-1 lg:row-start-2">
            <Places node={node} places={places} chain={chain} outside={outside} t={t} />
          </div>
        )}
      </div>

      <SiteFooter className="mt-10" />
    </div>
  );
}

function Flagged({ detail, node, dict }: { detail: AreaDetail; node: AreaNode; dict: Dictionary }) {
  const t = dict.areas;
  const list = detail.flaggedProjects;
  const more = detail.flagged - list.length;
  return (
    <Section
      title={t.flaggedTitle}
      id="flagged"
      action={
        detail.flagged > 0 && <span className="tabular text-sm text-ink-muted">{t.inTotal(n(detail.flagged))}</span>
      }
    >
      {list.length === 0 ? (
        <p className="text-sm text-ink-muted">{t.noneFlagged(node.name)}</p>
      ) : (
        <>
          <p className="text-sm text-ink-muted">
            {more > 0 ? t.flaggedOrderMore(list.length) : t.flaggedOrder}
          </p>
          <ul className="divide-y divide-line">
            {list.map((p) => (
              <li key={p.id}>
                <Link href={`/projects/${encodeURIComponent(p.id)}`} className="group block py-3">
                  <span className="line-clamp-2 font-medium text-ink group-hover:text-accent">{readableCase(p.name)}</span>
                  <span className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-ink-muted">
                    <span className="font-semibold text-signal">{warnings(p, dict.terms).join(' · ')}</span>
                    <span>{p.status === 'Terminated' ? t.cancelledStatus : statusLabel(dict.terms, p.status)}</span>
                    {p.budgetPHP != null && <span className="tabular">{formatCurrency(p.budgetPHP)}</span>}
                    {p.infraYear && <span className="tabular">{p.infraYear}</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </Section>
  );
}

function Places({ node, places, chain, outside, t }: { node: AreaNode; places: AreaNode[]; chain: AreaChain; outside: number; t: AreasDict }) {
  const title = node.level === 'REGION' ? t.provinces : t.cities;
  const href = (c: AreaNode) =>
    node.level === 'REGION' ? areaPath(chain[0].name, c.name) : areaPath(chain[0].name, chain[1]!.name, c.name);
  return (
    <Section title={title} id="places" action={<span className="tabular text-sm text-ink-muted">{n(places.length)}</span>}>
      <div className="hidden grid-cols-[minmax(0,1fr)_5.5rem_5.5rem_6.5rem] gap-3 border-b border-line pb-2 text-xs font-semibold text-ink-muted sm:grid">
        <span>{t.cols.name}</span>
        <span className="text-right">{t.cols.projects}</span>
        <span className="text-right">{t.cols.warnings}</span>
        <span className="text-right">{t.cols.amounts}</span>
      </div>
      <ul className="divide-y divide-line text-sm">
        {places.map((c) => (
          <li key={c.id}>
            <Link
              href={href(c)}
              className="group grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 py-2 sm:grid-cols-[minmax(0,1fr)_5.5rem_5.5rem_6.5rem]"
            >
              <span className="min-w-0 font-medium text-ink group-hover:text-accent">{readableCase(c.name)}</span>
              <span className="tabular text-right text-ink-muted">
                {n(c.projects)}
                <span className="sm:hidden"> · {share(c.flagged, c.projects)}</span>
              </span>
              <span className={`tabular hidden text-right sm:block ${c.flagged > 0 ? 'text-signal' : 'text-ink-muted'}`}>
                {share(c.flagged, c.projects)}
              </span>
              <span className="tabular hidden text-right text-ink-muted sm:block">{formatCurrency(c.budgetPHP)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="text-xs leading-relaxed text-ink-subtle">
        <span className="sm:hidden">{t.mobileKey}</span>
        {outside > 0 && (node.level === 'REGION' ? t.outsideRegion(outside) : t.outsideProvince(outside))}
      </p>
    </Section>
  );
}
