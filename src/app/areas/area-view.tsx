import Link from 'next/link';
import { ChevronRight, Map as MapIcon, Search } from 'lucide-react';
import { ButtonLink, Section, StatList } from '@/components/ui';
import { SiteFooter } from '@/components/site-footer';
import { YearColumns } from '@/components/charts/year-columns';
import { formatCurrency } from '@/lib/format';
import { shortRegion } from '@/lib/location/display';
import { childrenOf, levelLine, type AreaChain, type AreaDetail, type AreaNode, type AreaTree, type FlaggedProject } from '@/lib/areas';
import { areaPath } from '@/lib/areas/slug';

const n = (v: number) => v.toLocaleString('en-PH');
const pct = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0);
/** One decimal under 10%, so 0.4% doesn't read as 0%. */
const share = (part: number, whole: number) => {
  const p = pct(part, whole);
  return p > 0 && p < 10 ? `${p.toFixed(1)}%` : `${Math.round(p)}%`;
};

const STATUS_LABEL: Record<string, string> = {
  Completed: 'Completed',
  'On-Going': 'Ongoing',
  'For Procurement': 'For procurement',
  'Not Yet Started': 'Not yet started',
  Terminated: 'Cancelled',
};

/** The same wording as project cards and the project page. */
function warnings(p: FlaggedProject): string[] {
  const out: string[] = [];
  if (p.flagOverpaid) out.push('Paid but little work done');
  if (p.flagStalled) out.push('No progress for 6+ months');
  if (p.flagOverdue) out.push('Past deadline');
  if (p.flagNeverStarted) out.push('Hasn’t started');
  return out;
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
export function AreaView({ chain, tree, detail }: { chain: AreaChain; tree: AreaTree; detail: AreaDetail }) {
  const node = chain[chain.length - 1];
  const places = childrenOf(tree, node).filter((c) => c.projects > 0);
  const inPlaces = places.reduce((s, c) => s + c.projects, 0);
  const outside = Math.max(0, detail.projects - inPlaces);
  const other = Math.max(0, detail.projects - detail.completed - detail.ongoing - detail.terminated);
  const path = (i: number) => areaPath(chain[0].name, chain[1]?.name, i >= 2 ? chain[2]?.name : null);

  return (
    <div className="bg-canvas text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-8 lg:py-10">
          <nav aria-label="Breadcrumb" className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-ink-muted">
            <Link href="/areas" className="inline-flex min-h-10 items-center hover:text-accent">
              Areas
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
            <p className="text-sm text-ink-muted">{levelLine(chain)}</p>
            <h1 className="text-balance break-words text-2xl font-bold leading-snug tracking-tight sm:text-3xl">{node.name}</h1>
          </div>

          <StatList
            size="lg"
            stats={[
              { label: 'Projects', value: n(detail.projects) },
              { label: 'Contract amounts', value: formatCurrency(detail.budgetPHP), tone: 'money' },
              {
                label: 'With warning signs',
                value: share(detail.flagged, detail.projects),
                note: `${n(detail.flagged)} projects`,
                tone: detail.flagged > 0 ? 'warning' : 'default',
              },
            ]}
          />
          <StatList
            stats={[
              { label: 'Cancelled', value: n(detail.terminated), tone: detail.terminated > 0 ? 'warning' : 'default' },
              {
                label: 'Hasn’t started',
                value: n(detail.neverStarted),
                note: 'Due 90+ days ago',
                tone: detail.neverStarted > 0 ? 'warning' : 'default',
              },
              { label: 'Exact pin', value: share(detail.exactPins, detail.projects), note: `${n(detail.exactPins)} projects` },
            ]}
          />
          <p className="text-xs leading-relaxed text-ink-subtle">
            {node.level === 'CITY'
              ? 'A project counts in a city or town only when it has an exact pin; the others are counted in their province. '
              : 'Projects are counted where their saved location puts them. '}
            Based on DPWH records. Warning signs are things to check, not findings of wrongdoing.
          </p>

          <div className="flex flex-wrap gap-2">
            <ButtonLink href={mapHref(chain)} variant="primary">
              <MapIcon className="size-4" aria-hidden="true" />
              Open on map
            </ButtonLink>
            <ButtonLink href={searchHref(node)} variant="secondary">
              <Search className="size-4" aria-hidden="true" />
              Search these projects
            </ButtonLink>
          </div>
        </div>
      </header>

      {/* Phones: chart and warnings, then the side facts, then the list of places. Desktop: facts in a side column. */}
      <div className="mx-auto grid max-w-6xl items-start gap-4 px-4 py-6 sm:px-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr]">
        <div className="min-w-0 space-y-4 lg:col-start-1">
          {detail.byYear.length > 1 && (
            <Section title="Projects by year" id="by-year">
              <YearColumns data={detail.byYear} label={`Projects in ${node.name} each year`} />
              <p className="text-xs text-ink-subtle">The year in each project&rsquo;s DPWH record. The latest year is still being added to.</p>
            </Section>
          )}
          <Flagged detail={detail} node={node} />
        </div>

        <aside className="min-w-0 space-y-4 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <Section title="By status" id="by-status">
            <ul className="divide-y divide-line text-sm">
              {[
                ['Completed', detail.completed],
                ['Ongoing', detail.ongoing],
                ['Cancelled', detail.terminated],
                ['Not started or in procurement', other],
              ].map(([label, v]) => (
                <li key={label} className="flex justify-between gap-3 py-1.5">
                  <span>{label}</span>
                  <span className="tabular text-ink-muted">{n(v as number)}</span>
                </li>
              ))}
            </ul>
          </Section>

          <Section title="Contractors that won the most" id="contractors">
            {detail.contractors.length === 0 ? (
              <p className="text-sm text-ink-muted">No contractor is linked to these projects yet.</p>
            ) : (
              <>
                <ul className="divide-y divide-line text-sm">
                  {detail.contractors.map((c) => (
                    <li key={c.id}>
                      <Link href={`/contractors/${encodeURIComponent(c.id)}`} className="group flex min-h-11 items-start justify-between gap-3 py-2">
                        <span className="min-w-0">
                          <span className="block font-medium text-ink group-hover:text-accent">{c.name}</span>
                          <span className="block text-xs text-ink-muted">
                            {n(c.projects)} {c.projects === 1 ? 'project' : 'projects'}
                            {c.cancelled > 0 && <span className="text-signal"> · {n(c.cancelled)} cancelled</span>}
                            {c.revoked && <span className="text-signal"> · licence revoked</span>}
                          </span>
                        </span>
                        <span className="tabular shrink-0 text-ink-muted">{formatCurrency(c.budgetPHP)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-ink-subtle">By contract amounts here. A shared contract counts in full for each partner.</p>
              </>
            )}
          </Section>
        </aside>

        {places.length > 0 && (
          <div className="min-w-0 lg:col-start-1 lg:row-start-2">
            <Places node={node} places={places} chain={chain} outside={outside} />
          </div>
        )}
      </div>

      <SiteFooter className="mt-10" />
    </div>
  );
}

function Flagged({ detail, node }: { detail: AreaDetail; node: AreaNode }) {
  const list = detail.flaggedProjects;
  const more = detail.flagged - list.length;
  return (
    <Section
      title="Projects with warning signs"
      id="flagged"
      action={
        detail.flagged > 0 && <span className="tabular text-sm text-ink-muted">{n(detail.flagged)} in total</span>
      }
    >
      {list.length === 0 ? (
        <p className="text-sm text-ink-muted">No project in {node.name} shows a warning sign in DPWH&rsquo;s records.</p>
      ) : (
        <>
          <p className="text-sm text-ink-muted">
            {more > 0 ? `${list.length} of them: most warning signs first, then the largest contract amounts.` : 'Most warning signs first, then the largest contract amounts.'}
          </p>
          <ul className="divide-y divide-line">
            {list.map((p) => (
              <li key={p.id}>
                <Link href={`/projects/${encodeURIComponent(p.id)}`} className="group block py-3">
                  <span className="line-clamp-2 font-medium text-ink group-hover:text-accent">{p.name}</span>
                  <span className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-ink-muted">
                    <span className="font-semibold text-signal">{warnings(p).join(' · ')}</span>
                    <span>{STATUS_LABEL[p.status] ?? p.status}</span>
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

function Places({ node, places, chain, outside }: { node: AreaNode; places: AreaNode[]; chain: AreaChain; outside: number }) {
  const title = node.level === 'REGION' ? 'Provinces' : 'Cities and towns';
  const href = (c: AreaNode) =>
    node.level === 'REGION' ? areaPath(chain[0].name, c.name) : areaPath(chain[0].name, chain[1]!.name, c.name);
  return (
    <Section title={title} id="places" action={<span className="tabular text-sm text-ink-muted">{n(places.length)}</span>}>
      <div className="hidden grid-cols-[minmax(0,1fr)_5.5rem_5.5rem_6.5rem] gap-3 border-b border-line pb-2 text-xs font-semibold text-ink-muted sm:grid">
        <span>Name</span>
        <span className="text-right">Projects</span>
        <span className="text-right">Warnings</span>
        <span className="text-right">Amounts</span>
      </div>
      <ul className="divide-y divide-line text-sm">
        {places.map((c) => (
          <li key={c.id}>
            <Link
              href={href(c)}
              className="group grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 py-2 sm:grid-cols-[minmax(0,1fr)_5.5rem_5.5rem_6.5rem]"
            >
              <span className="min-w-0 font-medium text-ink group-hover:text-accent">{c.name}</span>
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
        <span className="sm:hidden">Projects · share with warning signs. </span>
        {outside > 0 &&
          (node.level === 'REGION'
            ? `${n(outside)} more ${outside === 1 ? 'project has' : 'projects have'} no confirmed province.`
            : `${n(outside)} more ${outside === 1 ? 'project has' : 'projects have'} no exact pin, so ${outside === 1 ? 'it is' : 'they are'} not in a city or town yet.`)}
      </p>
    </Section>
  );
}
