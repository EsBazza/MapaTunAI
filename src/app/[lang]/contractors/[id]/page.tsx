import Link from '@/i18n/link';
import { notFound } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { Badge, Section, StatList } from '@/components/ui';
import { SiteFooter } from '@/components/site-footer';
import { formatCurrency, readableCase } from '@/lib/format';
import { loadContractor, type ContractorDetail } from '@/lib/contractors';
import { REPEATED_GROUP_MIN } from '@/lib/procurement-flags';
import { ContractorProjects } from './components/ContractorProjects';
import { YearColumns } from '@/components/charts/year-columns';
import { staticMap } from './static-map';
import { getDict, getLang } from '@/i18n/server';
import { NewsGroups } from '@/components/news/in-news';
import { newsForContractor } from '@/lib/news';
import { statusLabel } from '@/i18n/terms';
import type { ContractorsDict } from '@/i18n/dictionaries/contractors';

type Props = { params: Promise<{ id: string }> };

/**
 * One company's record: what it won, when and where, who it shared contracts
 * with, and its cancelled and not-started projects. Rendered on the server so
 * it shows on first paint; the project list loads in the browser.
 */
export default async function ContractorPage({ params }: Props) {
  const { id: rawId } = await params;
  const c = await loadContractor(decodeURIComponent(rawId));
  if (!c) notFound();
  const dict = await getDict();
  const lang = await getLang();
  const t = dict.contractors.detail;
  const news = newsForContractor(c.id);

  const map = staticMap(c.pins, process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? '');
  const years = c.byYear;
  const span = years.length ? `${years[0].year}–${years[years.length - 1].year}` : null;

  return (
    <div className="bg-canvas text-ink">
      <header className="border-b border-navy-100 bg-navy-50">
        <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-8 lg:py-10">
          <nav aria-label={dict.common.breadcrumb} className="flex items-center gap-1.5 text-sm text-ink-muted">
            <Link href="/contractors" className="inline-flex min-h-10 items-center hover:text-accent">
              {t.crumb}
            </Link>
            <ChevronRight className="size-3.5 shrink-0 text-ink-subtle" aria-hidden="true" />
            <span className="min-w-0 truncate">{readableCase(c.name)}</span>
          </nav>

          <div className="space-y-2">
            <h1 className="text-balance break-words text-2xl font-bold leading-snug tracking-tight sm:text-3xl text-heading">{readableCase(c.name)}</h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-ink-muted">
              {c.pcabId && (
                <span>
                  {t.pcab} <span className="tabular text-ink">{c.pcabId}</span>
                </span>
              )}
              {span && <span>{t.contractsFrom(span)}</span>}
              {c.revoked && <Badge tone="warning">{t.revoked}</Badge>}
            </div>
            {c.aliases.length > 0 && (
              <p className="text-sm text-ink-muted">
                {t.alsoAs} <span className="text-ink">{c.aliases.join('; ')}</span>
              </p>
            )}
            {c.revoked && (
              <p role="note" className="rounded-lg border border-line bg-sunken px-4 py-3 text-sm leading-relaxed text-ink">
                {t.revokedNote}
              </p>
            )}
          </div>

          <StatList
            size="lg"
            stats={[
              { label: t.wonTotal, value: formatCurrency(c.totalValuePHP), tone: 'money' },
              { label: t.projects, value: c.totalContracts.toLocaleString('en-PH') },
              { label: t.avgDone, value: `${Math.round(c.avgProgress || 0)}%` },
            ]}
          />
          <StatList
            stats={[
              {
                label: t.cancelled,
                value: c.terminatedCount.toLocaleString('en-PH'),
                tone: c.terminatedCount > 0 ? 'warning' : 'default',
              },
              {
                label: t.notStarted,
                value: c.neverStartedCount.toLocaleString('en-PH'),
                note: t.due90,
                tone: c.neverStartedCount > 0 ? 'warning' : 'default',
              },
              { label: t.shared, value: c.jointCount.toLocaleString('en-PH'), note: t.joint },
            ]}
          />
          <p className="text-xs text-ink-subtle">
            {t.disclaimer}
          </p>
        </div>
      </header>

      {/* Phones: chart, then the side facts, then the long project list. Desktop: facts in a side column. */}
      <div className="mx-auto grid max-w-6xl items-start gap-4 px-4 py-6 sm:px-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr]">
        {years.length > 1 && (
          <div className="min-w-0 lg:col-start-1">
            <Section title={t.byYear} id="by-year">
              <YearColumns data={years} label={t.byYearLabel(c.name)} />
            </Section>
          </div>
        )}

        <aside className="min-w-0 space-y-4 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          {news.length > 0 && (
            <Section title={dict.common.news.title} id="news">
              <p className="text-xs leading-relaxed text-ink-subtle">{dict.common.news.intro}</p>
              <NewsGroups groups={[{ items: news }]} lang={lang} t={dict.common.news} narrow />
            </Section>
          )}
          {map && (
            <Section title={t.where} id="where">
              <div className="relative overflow-hidden rounded-lg bg-sunken" style={{ aspectRatio: `${map.width} / ${map.height}` }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- Mapbox static image, already sized */}
                <img
                  src={map.url}
                  alt=""
                  width={map.width}
                  height={map.height}
                  loading="lazy"
                  className="absolute inset-0 size-full dark:hidden"
                />
                {/* eslint-disable-next-line @next/next/no-img-element -- the same map, dark */}
                <img
                  src={map.darkUrl}
                  alt=""
                  width={map.width}
                  height={map.height}
                  loading="lazy"
                  className="absolute inset-0 hidden size-full dark:block"
                />
                <svg viewBox={`0 0 ${map.width} ${map.height}`} className="absolute inset-0 size-full" aria-hidden="true">
                  {map.dots.map(([x, y], i) => (
                    <circle key={i} cx={x} cy={y} r={5} className="fill-accent stroke-surface" strokeWidth={2} />
                  ))}
                </svg>
              </div>
              <p className="text-xs text-ink-muted">
                {t.pinned(c.pinned, c.pins.length, c.pins.length >= 150)} © Mapbox © OpenStreetMap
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

          <Section title={t.byStatus} id="by-status">
            <ul className="divide-y divide-line text-sm">
              {c.byStatus.map((s) => (
                <li key={s.status} className="flex justify-between gap-3 py-1.5">
                  <span>{s.status === 'Terminated' ? t.cancelledStatus : statusLabel(dict.terms, s.status)}</span>
                  <span className="tabular text-ink-muted">{s.projects.toLocaleString('en-PH')}</span>
                </li>
              ))}
            </ul>
          </Section>

          {c.partners.length > 0 && (
            <Section title={t.partners} id="partners">
              <ul className="divide-y divide-line text-sm">
                {c.partners.map((p) => (
                  <li key={p.id}>
                    <Link
                      href={`/contractors/${encodeURIComponent(p.id)}`}
                      className="group flex min-h-11 items-center justify-between gap-3 py-1.5"
                    >
                      <span className="min-w-0 font-medium text-ink group-hover:text-accent">
                        {readableCase(p.name)}
                        {p.revoked && <span className="ml-1.5 text-xs font-normal text-signal">{t.partnerRevoked}</span>}
                      </span>
                      <span className="tabular shrink-0 text-ink-muted">{p.shared.toLocaleString('en-PH')}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <Bidding c={c} t={t} />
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

function Bidding({ c, t }: { c: ContractorDetail; t: ContractorsDict['detail'] }) {
  const b = c.bidding;
  return (
    <Section title={t.bidding} id="bidding">
      {b.records === 0 ? (
        <p className="text-sm leading-relaxed text-ink-muted">
          {t.noBidding(c.biddingCoverage.toLocaleString('en-PH'))}
        </p>
      ) : (
        <div className="space-y-3 text-sm leading-relaxed">
          <p className="text-ink-muted">
            {t.biddingRecords(b.records, c.biddingCoverage.toLocaleString('en-PH'))}
          </p>
          {b.singleBidder.length > 0 && (
            <div>
              <p className="font-semibold text-ink">{t.singleBidder(b.singleBidder.length.toLocaleString('en-PH'))}</p>
              <p className="text-ink-muted">{t.singleBidderNote}</p>
              <ProjectLinks ids={b.singleBidder} />
            </div>
          )}
          {b.repeatedGroups.map((g) => (
            <div key={g.bidders.join('|')}>
              <p className="font-semibold text-ink">
                {t.sameBidders(g.bidders.length, g.projectIds.length)}
              </p>
              <p className="text-ink-muted">{g.bidders.join(', ')}</p>
              <ProjectLinks ids={g.projectIds} />
            </div>
          ))}
          {b.singleBidder.length === 0 && b.repeatedGroups.length === 0 && (
            <p className="text-ink-muted">
              {t.noPattern(REPEATED_GROUP_MIN)}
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
