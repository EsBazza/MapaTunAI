'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from '@/i18n/link';
import { useSearchParams } from 'next/navigation';
import { useDict, usePathname, useRouter } from '@/i18n/client';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronRight, Search as SearchIcon, Users } from 'lucide-react';
import { SiteFooter } from '@/components/site-footer';
import { Button, EmptyState, ErrorState, SegmentedControl, selectClass } from '@/components/ui';
import { formatCurrency, readableCase } from '@/lib/format';
import type {
  ContractorListResponse,
  ContractorSortField,
  RiskFilter,
} from './components/types';
import { getContractorRisk } from './components/types';

const PAGE_SIZE = 12;
const SEARCH_DEBOUNCE_MS = 300;

const FILTERS: RiskFilter[] = ['all', 'clean', 'cancelled'];

const SORT_OPTIONS: ContractorSortField[] = ['totalValuePHP', 'totalContracts', 'terminatedCount', 'neverStartedCount', 'avgProgress'];

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(t);
  }, [value, delayMs]);
  return debounced;
}

function ContractorsContent() {
  const router = useRouter();
  const dict = useDict();
  const t = dict.contractors.list;
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('q') ?? '';

  const [searchTerm, setSearchTerm] = useState(initialQuery);
  const debouncedSearch = useDebouncedValue(searchTerm.trim(), SEARCH_DEBOUNCE_MS);
  const [sortBy, setSortBy] = useState<ContractorSortField>('totalValuePHP');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [filterRisk, setFilterRisk] = useState<RiskFilter>('all');
  const [page, setPage] = useState(1);

  // ?q= seeds the search on arrival (e.g. from a project page link); after that,
  // keep the URL in sync with the debounced search so it can be shared.
  useEffect(() => {
    const current = searchParams.get('q') ?? '';
    if (current === debouncedSearch) return;
    const params = new URLSearchParams(searchParams.toString());
    if (debouncedSearch) params.set('q', debouncedSearch);
    else params.delete('q');
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [debouncedSearch, pathname, router, searchParams]);

  const { data, isLoading, isError, isFetching, refetch } = useQuery<ContractorListResponse>({
    queryKey: ['contractors', { q: debouncedSearch, page, sortBy, sortOrder, filterRisk }],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_SIZE),
        sort: sortBy,
        order: sortOrder,
      });
      if (debouncedSearch) params.set('q', debouncedSearch);
      if (filterRisk !== 'all') params.set('risk', filterRisk);
      const res = await fetch(`/api/contractors?${params.toString()}`);
      if (!res.ok) throw new Error('Failed to fetch contractors');
      return res.json();
    },
    placeholderData: keepPreviousData,
  });

  const contractors = data?.contractors ?? [];
  const totalPages = data?.pagination.totalPages ?? 1;
  const total = data?.pagination.total ?? 0;

  const changeFilter = (id: RiskFilter) => {
    setFilterRisk(id);
    setPage(1);
  };

  return (
    <div className="bg-canvas">
      <header className="border-b border-navy-100 bg-navy-50">
        <div className="mx-auto max-w-5xl space-y-4 px-4 py-6 sm:px-8 sm:py-8">
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl text-heading">{t.title}</h1>
            <p className="mt-1 max-w-2xl text-base text-ink-muted">{t.body}</p>
          </div>
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-ink-subtle" aria-hidden="true" />
            <input
              type="text"
              inputMode="search"
              enterKeyHint="search"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              placeholder={t.placeholder}
              aria-label={t.searchLabel}
              className="min-h-12 w-full rounded-lg border border-line-strong bg-surface pl-10 pr-4 text-base text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
            />
          </div>
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <SegmentedControl
              stackOnPhone
              label={t.showWith}
              value={filterRisk}
              onChange={changeFilter}
              options={FILTERS.map((f) => ({
                value: f,
                label: t.filters[f],
                count: data?.counts ? (f === 'all' ? data.counts.all : data.counts[f]) : undefined,
              }))}
            />
            <label className="flex items-center gap-2 text-sm text-ink-muted">
              <span className="shrink-0">{t.sortBy}</span>
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value as ContractorSortField);
                  setSortOrder('desc');
                  setPage(1);
                }}
                className={`${selectClass} md:w-64`}
              >
                {SORT_OPTIONS.map((o) => (
                  <option key={o} value={o}>
                    {t.sorts[o]}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl space-y-4 px-4 py-6 sm:px-8">
        <p className="text-sm text-ink-muted" aria-live="polite">
          {isLoading ? dict.common.loading : (
            <>
              <strong className="tabular text-ink">{total.toLocaleString('en-PH')}</strong>
              {t.count(total.toLocaleString('en-PH'))}
              {debouncedSearch && t.matching(debouncedSearch)}
              {isFetching && t.updating}
            </>
          )}
        </p>

        {isError ? (
          <ErrorState title={dict.common.somethingWrong} actions={<Button onClick={() => refetch()}>{dict.common.tryAgain}</Button>}>
            {t.failed}
          </ErrorState>
        ) : !isLoading && contractors.length === 0 ? (
          <EmptyState icon={Users} title={debouncedSearch ? t.noMatch(debouncedSearch) : t.noGroup}>
            {t.emptyHint}
          </EmptyState>
        ) : (
          <section aria-label={t.sectionLabel} className="overflow-hidden rounded-xl border border-line bg-surface">
            {isLoading ? (
              <ul className="divide-y divide-line" aria-hidden="true">
                {Array.from({ length: 6 }, (_, i) => (
                  <li key={i} className="space-y-2 px-4 py-4 sm:px-5">
                    <div className="shimmer h-4 w-2/3 rounded" />
                    <div className="shimmer h-3 w-1/3 rounded" />
                  </li>
                ))}
              </ul>
            ) : (
              <ol className="divide-y divide-line">
                {contractors.map((c, idx) => {
                  const risk = getContractorRisk(c);
                  return (
                    <li key={c.id}>
                      <Link
                        href={`/contractors/${encodeURIComponent(c.id)}`}
                        className="group flex w-full items-start gap-3 px-4 py-4 text-left transition-colors duration-150 hover:bg-canvas focus-visible:bg-canvas sm:gap-4 sm:px-5"
                      >
                        <span className="tabular w-7 shrink-0 pt-0.5 text-right text-sm text-ink-subtle">
                          {(page - 1) * PAGE_SIZE + idx + 1}
                        </span>
                        <span className="min-w-0 flex-1 space-y-1">
                          <span className="line-clamp-2 block text-[15px] font-semibold leading-snug text-ink group-hover:text-accent">
                            {readableCase(c.name)}
                          </span>
                          <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted">
                            <span className="tabular font-semibold text-ink">{formatCurrency(c.totalValuePHP)}</span>
                            <span className="tabular">
                              {c.totalContracts.toLocaleString('en-PH')} {t.projects(c.totalContracts)}
                            </span>
                            <span className="tabular">{dict.common.rows.avgDone(Math.round(c.avgProgress || 0))}</span>
                          </span>
                          {(risk === 'cancelled' || c.neverStartedCount > 0 || c.revoked) && (
                            <span className="flex flex-wrap gap-1.5 pt-1 text-xs font-medium">
                              {c.revoked && <span className="rounded-full bg-signal-50 px-2 py-0.5 text-signal">{dict.common.rows.revoked}</span>}
                              {risk === 'cancelled' && (
                                <span className="rounded-full bg-signal-50 px-2 py-0.5 text-signal">
                                  {dict.common.rows.cancelled(c.terminatedCount.toLocaleString('en-PH'))}
                                </span>
                              )}
                              {c.neverStartedCount > 0 && (
                                <span className="rounded-full bg-amber/15 px-2 py-0.5 text-amber-ink">
                                  {t.notStarted(c.neverStartedCount.toLocaleString('en-PH'))}
                                </span>
                              )}
                            </span>
                          )}
                        </span>
                        <ChevronRight className="mt-1 size-4 shrink-0 text-ink-subtle group-hover:text-accent" aria-hidden="true" />
                      </Link>
                    </li>
                  );
                })}
              </ol>
            )}
            {totalPages > 1 && (
              <nav aria-label={dict.common.pages} className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 sm:px-5">
                <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(p - 1, 1))}>
                  {dict.common.previous}
                </Button>
                <p className="tabular text-sm text-ink-muted">{dict.common.pageOf(page, totalPages.toLocaleString('en-PH'))}</p>
                <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(p + 1, totalPages))}>
                  {dict.common.next}
                </Button>
              </nav>
            )}
          </section>
        )}
        <p className="text-xs text-ink-subtle">{t.disclaimer}</p>
      </div>

      <SiteFooter className="mt-10" />
    </div>
  );
}

export default function ContractorsPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-canvas" />}>
      <ContractorsContent />
    </Suspense>
  );
}
