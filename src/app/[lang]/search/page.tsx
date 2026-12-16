'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from '@/i18n/link';
import { useSearchParams } from 'next/navigation';
import { useDict, useRouter } from '@/i18n/client';
import { categoryLabel, chipLabel, noticeText, statusLabel } from '@/i18n/terms';
import { SearchX, Search as SearchIcon, SlidersHorizontal, X } from 'lucide-react';
import { useProjects, useContractors } from '@/hooks/use-projects';
import { useIsDesktop } from '@/hooks/use-media-query';
import { PROJECT_CATEGORIES } from '@/lib/constants';
import { Button, EmptyState, ErrorState, SegmentedControl, Sheet, selectClass } from '@/components/ui';
import { ContractorRow, ProjectRow, RowSkeleton } from '@/components/project-card';
import { SiteFooter } from '@/components/site-footer';

const STATUSES = ['On-Going', 'Completed', 'For Procurement', 'Not Yet Started', 'Terminated'];
// Only signs the current data can show. "Paid but little work done" and "Payment
// not yet released" need payment amounts, "Past deadline" needs target dates and
// "No progress for 6+ months" needs activity dates; DPWH's public data has none of
// these yet (see src/lib/anomaly-flags.ts). Add them back when the sync brings them in.
const FLAGS = ['neverStarted'] as const;
const SORTS = ['budgetPHP-desc', 'budgetPHP-asc', 'progress-asc', 'progress-desc', 'startDate-desc', 'startDate-asc'];

type Tab = 'all' | 'projects' | 'contractors';
const FILTER_KEYS = ['category', 'status', 'flag'] as const;

function SearchContent() {
  const params = useSearchParams();
  const router = useRouter();
  const dict = useDict();
  const t = dict.search;
  const terms_ = dict.terms;
  const isDesktop = useIsDesktop();
  const query = (params.get('q') ?? params.get('search') ?? '').trim();

  // Every choice lives in the URL, so results can be shared and the back button works.
  const tab = (['projects', 'contractors'].includes(params.get('tab') ?? '') ? params.get('tab') : 'all') as Tab;
  const category = params.get('category') ?? '';
  const status = params.get('status') ?? '';
  // An old link may carry a sign we no longer offer; ignore it rather than filter invisibly.
  const flagParam = params.get('flag') ?? '';
  const flag = (FLAGS as readonly string[]).includes(flagParam) ? flagParam : '';
  const sort = SORTS.includes(params.get('sort') ?? '') ? (params.get('sort') as string) : 'budgetPHP-desc';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const [sortField, sortOrder] = sort.split('-');

  const setParams = (changes: Record<string, string | null>, mode: 'push' | 'replace' = 'replace') => {
    const next = new URLSearchParams(params.toString());
    next.delete('search');
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    // Any change other than paging starts again at page 1.
    if (!('page' in changes)) next.delete('page');
    const url = `/search${next.size ? `?${next}` : ''}`;
    if (mode === 'push') router.push(url, { scroll: false });
    else router.replace(url, { scroll: false });
  };

  const [draft, setDraft] = useState(query);
  const [lastQuery, setLastQuery] = useState(query);
  if (query !== lastQuery) {
    // The URL changed (back button, example link): show it in the box.
    setLastQuery(query);
    setDraft(query);
  }
  const [filtersOpen, setFiltersOpen] = useState(false);

  const projectLimit = tab === 'all' ? 8 : 20;
  const projects = useProjects({
    q: query || undefined,
    page: tab === 'projects' ? page : 1,
    limit: projectLimit,
    category: category || undefined,
    status: status || undefined,
    flag: flag || undefined,
    sort: sortField,
    order: sortOrder,
  });
  const contractors = useContractors({
    q: query || undefined,
    page: tab === 'contractors' ? page : 1,
    limit: tab === 'all' ? 4 : 20,
  });

  const hasQuery = query.length > 0;
  const totalProjects = projects.data?.pagination?.total ?? 0;
  const totalContractors = contractors.data?.pagination?.total ?? 0;
  const activeFilters = FILTER_KEYS.filter((k) => params.get(k)).length;
  const loading = projects.isLoading || contractors.isLoading;
  const failed = projects.isError && contractors.isError;
  const understood = projects.data?.understood;
  const terms = understood?.terms ?? [];
  const removeTerm = (without: string) => setParams({ q: without.trim() || null }, 'push');
  const asTyped = `"${query.replace(/"/g, '').trim()}"`;

  // A contract ID and nothing else: go straight to that project.
  const onlyProject =
    terms.length === 1 && terms[0].kind === 'contract' && !understood?.text.length && totalProjects === 1
      ? projects.data?.projects[0]?.id
      : undefined;
  useEffect(() => {
    if (onlyProject) router.replace(`/projects/${encodeURIComponent(onlyProject)}`);
  }, [onlyProject, router]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = draft.trim();
    router.push(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
  };

  const filterControls = (
    <>
      <label className="block space-y-1.5">
        <span className="text-sm font-semibold text-ink">{t.typeOfWork}</span>
        <select className={selectClass} value={category} onChange={(e) => setParams({ category: e.target.value })}>
          <option value="">{t.allTypes}</option>
          {PROJECT_CATEGORIES.filter((c) => c !== 'All').map((c) => (
            <option key={c} value={c}>
              {categoryLabel(terms_, c)}
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-1.5">
        <span className="text-sm font-semibold text-ink">{t.status}</span>
        <select className={selectClass} value={status} onChange={(e) => setParams({ status: e.target.value })}>
          <option value="">{t.anyStatus}</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {statusLabel(terms_, s)}
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-1.5">
        <span className="text-sm font-semibold text-ink">{t.warning}</span>
        <select className={selectClass} value={flag} onChange={(e) => setParams({ flag: e.target.value })}>
          <option value="">{t.anyWarning}</option>
          {FLAGS.map((f) => (
            <option key={f} value={f}>
              {terms_.flags[f]}
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-1.5">
        <span className="text-sm font-semibold text-ink">{t.sortBy}</span>
        <select className={selectClass} value={sort} onChange={(e) => setParams({ sort: e.target.value })}>
          {SORTS.map((s) => (
            <option key={s} value={s}>
              {t.sorts[s]}
            </option>
          ))}
        </select>
      </label>
    </>
  );

  const pager = (current: number, pages: number) =>
    pages > 1 && (
      <nav aria-label={t.pages} className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 sm:px-5">
        <Button variant="secondary" size="sm" disabled={current <= 1} onClick={() => setParams({ page: String(current - 1) }, 'push')}>
          {t.previous}
        </Button>
        <p className="tabular text-sm text-ink-muted">{t.pageOf(current, pages.toLocaleString('en-PH'))}</p>
        <Button variant="secondary" size="sm" disabled={current >= pages} onClick={() => setParams({ page: String(current + 1) }, 'push')}>
          {t.next}
        </Button>
      </nav>
    );

  const showProjects = tab !== 'contractors';
  const showContractors = tab !== 'projects';

  return (
    <div className="bg-canvas">
      <header className="border-b border-navy-100 bg-navy-50">
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-8 sm:py-8">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl text-heading">{t.title}</h1>
          <form role="search" onSubmit={submit} className="mt-4 flex gap-2">
            <div className="relative min-w-0 flex-1">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-ink-subtle" aria-hidden="true" />
              <input
                type="text"
                inputMode="search"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                aria-label={t.inputLabel}
                placeholder={t.placeholder}
                enterKeyHint="search"
                className="min-h-12 w-full rounded-lg border border-line-strong bg-surface pl-10 pr-10 text-base text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
              />
              {draft && (
                <button
                  type="button"
                  onClick={() => {
                    setDraft('');
                    router.push('/search');
                  }}
                  aria-label={t.clear}
                  className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-ink-subtle hover:text-ink"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>
            <Button type="submit" size="lg">
              {t.button}
            </Button>
          </form>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 text-sm text-ink-muted">
            <span>{t.try}</span>
            {t.examples.map((ex) => (
              <Link key={ex} href={`/search?q=${encodeURIComponent(ex)}`} className="inline-flex min-h-10 items-center font-medium text-accent hover:underline">
                {ex}
              </Link>
            ))}
          </p>
        </div>
      </header>

      <div className="mx-auto max-w-5xl space-y-4 px-4 py-6 sm:px-8">
        {!hasQuery && (
          <EmptyState icon={SearchIcon} title={t.emptyTitle}>
            {t.emptyBody}
          </EmptyState>
        )}

        {hasQuery && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="min-w-0 flex-1 text-sm text-ink-muted" aria-live="polite">
                {loading ? (
                  t.searching
                ) : (
                  t.matches(totalProjects.toLocaleString('en-PH'), totalContractors.toLocaleString('en-PH'), query).map((part, i) =>
                    i % 2 === 0 ? (
                      <strong key={i} className="tabular text-ink">
                        {part}
                      </strong>
                    ) : (
                      <span key={i}>{part}</span>
                    )
                  )
                )}
              </p>
              {showProjects && !isDesktop && (
                <Button variant="secondary" onClick={() => setFiltersOpen(true)} className="shrink-0">
                  <SlidersHorizontal className="size-4" aria-hidden="true" /> {t.filters}
                  {activeFilters > 0 && (
                    <span className="grid size-5 place-items-center rounded-full bg-accent text-[11px] font-bold text-on-fill">{activeFilters}</span>
                  )}
                </Button>
              )}
              <SegmentedControl
                label={t.show}
                value={tab}
                onChange={(v) => setParams({ tab: v === 'all' ? null : v })}
                options={[
                  { value: 'all', label: t.tabs.all },
                  { value: 'projects', label: t.tabs.projects },
                  { value: 'contractors', label: t.tabs.contractors },
                ]}
                className="w-full md:w-auto"
              />
            </div>

            {(terms.length > 0 || (understood?.notices.length ?? 0) > 0) && (
              <div className="space-y-2">
                {terms.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm text-ink-muted">{t.showing}</span>
                    {terms.map((term) => (
                      <button
                        key={`${term.kind}-${term.label}`}
                        type="button"
                        onClick={() => removeTerm(term.without)}
                        aria-label={t.remove(chipLabel(terms_, term))}
                        className="press inline-flex min-h-10 items-center gap-1.5 rounded-full border border-accent bg-accent-50 pl-3.5 pr-2.5 text-sm font-medium text-accent transition-colors duration-150 hover:bg-accent-100"
                      >
                        {chipLabel(terms_, term)}
                        <X className="size-4" aria-hidden="true" />
                      </button>
                    ))}
                    {(understood?.text.length ?? 0) > 0 && (
                      <span className="text-sm text-ink-muted">
                        {t.withText(understood?.text.join(' ') ?? '')}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setParams({ q: asTyped }, 'push')}
                      className="inline-flex min-h-10 items-center text-sm font-semibold text-accent hover:underline"
                    >
                      {t.asTyped}
                    </button>
                  </div>
                )}
                {understood?.notices.map((n) => (
                  <p key={n} role="note" className="rounded-lg border border-line bg-sunken px-4 py-3 text-sm leading-relaxed text-ink">
                    {noticeText(terms_, n)}
                  </p>
                ))}
              </div>
            )}

            {showProjects && isDesktop && (
              <div className="grid grid-cols-4 gap-3 rounded-xl border border-line bg-surface p-4">{filterControls}</div>
            )}

            {failed && (
              <ErrorState title={dict.common.somethingWrong} actions={<Button onClick={() => { void projects.refetch(); void contractors.refetch(); }}>{t.tryAgain}</Button>}>
                {t.failed}
              </ErrorState>
            )}

            {!failed && !loading && totalProjects + totalContractors === 0 && (
              <EmptyState
                icon={SearchX}
                title={t.nothing(query)}
                actions={
                  terms.length > 0 || activeFilters > 0 ? (
                    <div className="flex flex-wrap justify-center gap-2">
                      {terms.map((term) => (
                        <Button key={`${term.kind}-${term.label}`} variant="secondary" onClick={() => removeTerm(term.without)}>
                          {t.without(chipLabel(terms_, term))}
                        </Button>
                      ))}
                      {activeFilters > 0 && (
                        <Button variant="secondary" onClick={() => setParams({ category: null, status: null, flag: null })}>
                          {t.clearFilters}
                        </Button>
                      )}
                    </div>
                  ) : (
                    <Link href="/map" className="font-semibold text-accent hover:underline">
                      {t.browseMap}
                    </Link>
                  )
                }
              >
                {terms.length > 0
                  ? t.nothingWithTerms
                  : t.nothingPlain}
              </EmptyState>
            )}

            {showProjects && (projects.isLoading || totalProjects > 0) && (
              <section aria-labelledby="project-results" className="overflow-hidden rounded-xl border border-line bg-surface">
                <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
                  <h2 id="project-results" className="text-base font-semibold text-ink">
                    {t.projects}
                  </h2>
                  {tab === 'all' && totalProjects > projectLimit && (
                    <button type="button" onClick={() => setParams({ tab: 'projects' })} className="min-h-10 text-sm font-semibold text-accent hover:underline">
                      {t.seeAll(totalProjects.toLocaleString('en-PH'))}
                    </button>
                  )}
                </div>
                {projects.isLoading ? (
                  <RowSkeleton />
                ) : (
                  <ul className="divide-y divide-line">
                    {projects.data?.projects.map((p) => <ProjectRow key={p.id} project={p} />)}
                  </ul>
                )}
                {tab === 'projects' && pager(page, projects.data?.pagination?.totalPages ?? 1)}
              </section>
            )}
            {showContractors && (contractors.isLoading || totalContractors > 0) && (
              <section aria-labelledby="contractor-results" className="overflow-hidden rounded-xl border border-line bg-surface">
                <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
                  <h2 id="contractor-results" className="text-base font-semibold text-ink">
                    {t.contractors}
                  </h2>
                  {tab === 'all' && totalContractors > 4 && (
                    <button type="button" onClick={() => setParams({ tab: 'contractors' })} className="min-h-10 text-sm font-semibold text-accent hover:underline">
                      {t.seeAll(totalContractors.toLocaleString('en-PH'))}
                    </button>
                  )}
                </div>
                {contractors.isLoading ? (
                  <RowSkeleton rows={2} />
                ) : (
                  <ul className="divide-y divide-line">
                    {contractors.data?.contractors.map((c) => <ContractorRow key={c.id} contractor={c} />)}
                  </ul>
                )}
                {tab === 'contractors' && pager(page, contractors.data?.pagination?.totalPages ?? 1)}
              </section>
            )}

          </>
        )}
      </div>

      <Sheet
        open={filtersOpen && !isDesktop}
        onClose={() => setFiltersOpen(false)}
        title={t.filterTitle}
        footer={
          <div className="flex gap-2">
            {activeFilters > 0 && (
              <Button variant="secondary" className="flex-1" onClick={() => setParams({ category: null, status: null, flag: null })}>
                {t.clear2}
              </Button>
            )}
            <Button className="flex-1" onClick={() => setFiltersOpen(false)}>
              {t.showN(projects.isFetching ? '…' : totalProjects.toLocaleString('en-PH'))}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">{filterControls}</div>
      </Sheet>

      <SiteFooter className="mt-10" />
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-canvas" />}>
      <SearchContent />
    </Suspense>
  );
}
