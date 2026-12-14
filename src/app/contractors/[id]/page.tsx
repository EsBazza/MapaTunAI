import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { Badge, StatList } from '@/components/ui';
import { SiteFooter } from '@/components/site-footer';
import { formatCurrency } from '@/lib/format';
import { loadContractor, type ContractorDetail } from '@/lib/contractors';
import { REPEATED_GROUP_MIN } from '@/lib/procurement-flags';
import { ContractorProjects } from './components/ContractorProjects';
import { YearColumns } from './components/YearColumns';
import { staticMap } from './static-map';

type Props = { params: Promise<{ id: string }> };

const STATUS_LABEL: Record<string, string> = {
  Completed: 'Completed',
  'On-Going': 'Ongoing',
  'For Procurement': 'For procurement',
  'Not Yet Started': 'Not yet started',
  Terminated: 'Cancelled',
};

function Section({ title, id, children }: { title: string; id: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-3 rounded-xl border border-line bg-surface p-4 sm:p-5">
      <h2 id={id} className="text-base font-semibold text-ink">
        {title}
      </h2>
      {children}
    </section>
  );
}

function plural(n: number, one: string, many: string) {
  return `${n.toLocaleString('en-PH')} ${n === 1 ? one : many}`;
}

/**
 * One company's record: what it won, when and where, who it shared contracts
 * with, and its cancelled and not-started projects. Rendered on the server so
 * it shows on first paint; the project list loads in the browser.
 */
export default async function ContractorPage({ params }: Props) {
  const { id: rawId } = await params;
  const c = await loadContractor(decodeURIComponent(rawId));
  if (!c) notFound();

  const map = staticMap(c.pins, process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? '');
  const years = c.byYear;
  const span = years.length ? `${years[0].year}–${years[years.length - 1].year}` : null;

  return (
    <div className="bg-canvas text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-8 lg:py-10">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-ink-muted">
            <Link href="/contractors" className="inline-flex min-h-10 items-center hover:text-accent">
              Contractors
            </Link>
            <ChevronRight className="size-3.5 shrink-0 text-ink-subtle" aria-hidden="true" />
            <span className="min-w-0 truncate">{c.name}</span>
          </nav>

          <div className="space-y-2">
            <h1 className="text-balance break-words text-2xl font-bold leading-snug tracking-tight sm:text-3xl">{c.name}</h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-ink-muted">
              {c.pcabId && (
                <span>
                  PCAB licence <span className="tabular text-ink">{c.pcabId}</span>
                </span>
              )}
              {span && <span>Contracts from {span}</span>}
              {c.revoked && <Badge tone="warning">Licence marked revoked</Badge>}
            </div>
            {c.aliases.length > 0 && (
              <p className="text-sm text-ink-muted">
                Also in the records as <span className="text-ink">{c.aliases.join('; ')}</span>
              </p>
            )}
            {c.revoked && (
              <p role="note" className="rounded-lg border border-line bg-sunken px-4 py-3 text-sm leading-relaxed text-ink">
                DPWH&rsquo;s records mark this company&rsquo;s PCAB licence as revoked. The projects below are the ones it
                won while listed.
              </p>
            )}
          </div>

          <StatList
            size="lg"
            stats={[
              { label: 'Won in total', value: formatCurrency(c.totalValuePHP), tone: 'money' },
              { label: 'Projects', value: c.totalContracts.toLocaleString('en-PH') },
              { label: 'Average work done', value: `${Math.round(c.avgProgress || 0)}%` },
            ]}
          />
          <StatList
            stats={[
              {
                label: 'Cancelled',
                value: c.terminatedCount.toLocaleString('en-PH'),
                tone: c.terminatedCount > 0 ? 'warning' : 'default',
              },
              {
                label: 'Hasn’t started',
                value: c.neverStartedCount.toLocaleString('en-PH'),
                note: 'Due 90+ days ago',
                tone: c.neverStartedCount > 0 ? 'warning' : 'default',
              },
              { label: 'Shared with partners', value: c.jointCount.toLocaleString('en-PH'), note: 'Joint ventures' },
            ]}
          />
          <p className="text-xs text-ink-subtle">
            Contract amounts as DPWH lists them; a shared contract counts in full for each partner. Based on DPWH records.
            Not a finding of wrongdoing.
          </p>
        </div>
      </header>

      {/* Phones: chart, then the side facts, then the long project list. Desktop: facts in a side column. */}
      <div className="mx-auto grid max-w-6xl items-start gap-4 px-4 py-6 sm:px-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr]">
        {years.length > 1 && (
          <div className="min-w-0 lg:col-start-1">
            <Section title="Projects won each year" id="by-year">
              <YearColumns data={years} label={`Projects ${c.name} won each year`} />
            </Section>
          </div>
        )}

        <aside className="min-w-0 space-y-4 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          {map && (
            <Section title="Where their projects are" id="where">
              <div className="relative overflow-hidden rounded-lg bg-sunken" style={{ aspectRatio: `${map.width} / ${map.height}` }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- Mapbox static image, already sized */}
                <img
                  src={map.url}
                  alt=""
                  width={map.width}
                  height={map.height}
                  loading="lazy"
                  className="absolute inset-0 size-full"
                />
                <svg viewBox={`0 0 ${map.width} ${map.height}`} className="absolute inset-0 size-full" aria-hidden="true">
                  {map.dots.map(([x, y], i) => (
                    <circle key={i} cx={x} cy={y} r={5} className="fill-accent stroke-surface" strokeWidth={2} />
                  ))}
                </svg>
              </div>
              <p className="text-xs text-ink-muted">
                {plural(c.pinned, 'project has', 'projects have')} an exact pin, at {plural(c.pins.length, 'spot', 'spots')}
                {c.pins.length >= 150 ? ' (the 150 busiest shown)' : ''}. © Mapbox © OpenStreetMap
              </p>
              {c.provinces.length > 0 && (
                <ul className="divide-y divide-line text-sm">
                  {c.provinces.map((p) => (
                    <li key={p.name} className="flex justify-between gap-3 py-1.5">
                      <span className="min-w-0 truncate">{p.name}</span>
                      <span className="tabular text-ink-muted">{p.projects.toLocaleString('en-PH')}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          )}

          <Section title="By status" id="by-status">
            <ul className="divide-y divide-line text-sm">
              {c.byStatus.map((s) => (
                <li key={s.status} className="flex justify-between gap-3 py-1.5">
                  <span>{STATUS_LABEL[s.status] ?? s.status}</span>
                  <span className="tabular text-ink-muted">{s.projects.toLocaleString('en-PH')}</span>
                </li>
              ))}
            </ul>
          </Section>

          {c.partners.length > 0 && (
            <Section title="Partners on shared contracts" id="partners">
              <ul className="divide-y divide-line text-sm">
                {c.partners.map((p) => (
                  <li key={p.id}>
                    <Link
                      href={`/contractors/${encodeURIComponent(p.id)}`}
                      className="group flex min-h-11 items-center justify-between gap-3 py-1.5"
                    >
                      <span className="min-w-0 font-medium text-ink group-hover:text-accent">
                        {p.name}
                        {p.revoked && <span className="ml-1.5 text-xs font-normal text-signal">licence revoked</span>}
                      </span>
                      <span className="tabular shrink-0 text-ink-muted">{p.shared.toLocaleString('en-PH')}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <Bidding c={c} />
        </aside>

        <div className={`min-w-0 lg:col-start-1 ${years.length > 1 ? 'lg:row-start-2' : 'lg:row-start-1'}`}>
          <ContractorProjects
            contractorId={c.id}
            total={c.totalContracts}
            cancelled={c.terminatedCount}
            neverStarted={c.neverStartedCount}
          />
        </div>
      </div>

      <SiteFooter className="mt-10" />
    </div>
  );
}

function Bidding({ c }: { c: ContractorDetail }) {
  const b = c.bidding;
  return (
    <Section title="Bidding records" id="bidding">
      {b.records === 0 ? (
        <p className="text-sm leading-relaxed text-ink-muted">
          DPWH has published the list of bidders for {c.biddingCoverage.toLocaleString('en-PH')} projects so far, none of
          them this company&rsquo;s. More are added as contract documents are read.
        </p>
      ) : (
        <div className="space-y-3 text-sm leading-relaxed">
          <p className="text-ink-muted">
            {plural(b.records, 'of their contracts has', 'of their contracts have')} a published list of bidders (out of{' '}
            {c.biddingCoverage.toLocaleString('en-PH')} projects with one so far).
          </p>
          {b.singleBidder.length > 0 && (
            <div>
              <p className="font-semibold text-ink">Only one company bid: {b.singleBidder.length.toLocaleString('en-PH')}</p>
              <p className="text-ink-muted">Worth a closer look: with one bidder, no other price was compared.</p>
              <ProjectLinks ids={b.singleBidder} />
            </div>
          )}
          {b.repeatedGroups.map((g) => (
            <div key={g.bidders.join('|')}>
              <p className="font-semibold text-ink">
                The same {g.bidders.length} companies bid on {g.projectIds.length} contracts
              </p>
              <p className="text-ink-muted">{g.bidders.join(', ')}</p>
              <ProjectLinks ids={g.projectIds} />
            </div>
          ))}
          {b.singleBidder.length === 0 && b.repeatedGroups.length === 0 && (
            <p className="text-ink-muted">
              None of these had a single bidder, and no group of bidders repeats on {REPEATED_GROUP_MIN} or more contracts.
            </p>
          )}
        </div>
      )}
    </Section>
  );
}

function ProjectLinks({ ids }: { ids: string[] }) {
  return (
    <p className="flex flex-wrap gap-x-3">
      {ids.map((id) => (
        <Link key={id} href={`/projects/${encodeURIComponent(id)}`} className="inline-flex min-h-10 items-center font-mono text-accent hover:underline">
          {id}
        </Link>
      ))}
    </p>
  );
}
