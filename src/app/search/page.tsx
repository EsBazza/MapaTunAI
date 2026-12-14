'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { SearchX, Search as SearchIcon, SlidersHorizontal, X } from 'lucide-react';
import { useProjects, useContractors } from '@/hooks/use-projects';
import { useIsDesktop } from '@/hooks/use-media-query';
import { PROJECT_CATEGORIES } from '@/lib/constants';
import { Button, EmptyState, ErrorState, SegmentedControl, Sheet, selectClass } from '@/components/ui';
import { ContractorRow, ProjectRow, RowSkeleton } from '@/components/project-card';
import { SiteFooter } from '@/components/site-footer';

// Each shows a different thing the search understands (src/lib/search/parse.ts).
const EXAMPLES = ['Tulay Cebu', 'Flood control Bulacan', 'Hindi nasimulan', 'School building Davao', 'Malolos 2024'];

const STATUSES = ['On-Going', 'Completed', 'For Procurement', 'Not Yet Started', 'Terminated'];
// Only signs the current data can show. "Paid but little work done" and "Payment
// not yet released" need payment amounts, "Past deadline" needs target dates and
// "No progress for 6+ months" needs activity dates; DPWH's public data has none of
// these yet (see src/lib/anomaly-flags.ts). Add them back when the sync brings them in.
const FLAGS: Array<{ value: string; label: string }> = [{ value: 'neverStarted', label: 'Hasn’t started' }];
const SORTS: Array<{ value: string; label: string }> = [
  { value: 'budgetPHP-desc', label: 'Biggest contract' },
  { value: 'budgetPHP-asc', label: 'Smallest contract' },
  { value: 'progress-asc', label: 'Least work done' },
  { value: 'progress-desc', label: 'Most work done' },
  { value: 'startDate-desc', label: 'Newest' },
  { value: 'startDate-asc', label: 'Oldest' },
];

type Tab = 'all' | 'projects' | 'contractors';
const FILTER_KEYS = ['category', 'status', 'flag'] as const;

function SearchContent() {
  const params = useSearchParams();
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const query = (params.get('q') ?? params.get('search') ?? '').trim();

  // Every choice lives in the URL, so results can be shared and the back button works.
  const tab = (['projects', 'contractors'].includes(params.get('tab') ?? '') ? params.get('tab') : 'all') as Tab;
  const category = params.get('category') ?? '';
  const status = params.get('status') ?? '';
  // An old link may carry a sign we no longer offer; ignore it rather than filter invisibly.
  const flagParam = params.get('flag') ?? '';
  const flag = FLAGS.some((f) => f.value === flagParam) ? flagParam : '';
  const sort = SORTS.some((s) => s.value === params.get('sort')) ? (params.get('sort') as string) : 'budgetPHP-desc';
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
        <span className="text-sm font-semibold text-ink">Type of work</span>
        <select className={selectClass} value={category} onChange={(e) => setParams({ category: e.target.value })}>
          <option value="">All types</option>
          {PROJECT_CATEGORIES.filter((c) => c !== 'All').map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-1.5">
        <span className="text-sm font-semibold text-ink">Status</span>
        <select className={selectClass} value={status} onChange={(e) => setParams({ status: e.target.value })}>
          <option value="">Any status</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-1.5">
        <span className="text-sm font-semibold text-ink">Warning sign</span>
        <select className={selectClass} value={flag} onChange={(e) => setParams({ flag: e.target.value })}>
          <option value="">Any or none</option>
          {FLAGS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-1.5">
        <span className="text-sm font-semibold text-ink">Sort by</span>
        <select className={selectClass} value={sort} onChange={(e) => setParams({ sort: e.target.value })}>
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
    </>
  );

  const pager = (current: number, pages: number) =>
    pages > 1 && (
      <nav aria-label="Pages" className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 sm:px-5">
        <Button variant="secondary" size="sm" disabled={current <= 1} onClick={() => setParams({ page: String(current - 1) }, 'push')}>
          Previous
        </Button>
        <p className="tabular text-sm text-ink-muted">
          Page {current} of {pages.toLocaleString('en-PH')}
        </p>
        <Button variant="secondary" size="sm" disabled={current >= pages} onClick={() => setParams({ page: String(current + 1) }, 'push')}>
          Next
        </Button>
      </nav>
    );

  const showProjects = tab !== 'contractors';
  const showContractors = tab !== 'projects';

  return (
    <div className="bg-canvas">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-8 sm:py-8">
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">Search projects and contractors</h1>
          <form role="search" onSubmit={submit} className="mt-4 flex gap-2">
            <div className="relative min-w-0 flex-1">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-ink-subtle" aria-hidden="true" />
              <input
                type="text"
                inputMode="search"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                aria-label="Search by project name, contractor, contract ID or place"
                placeholder="Project, contractor, contract ID or place"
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
                  aria-label="Clear search"
                  className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-ink-subtle hover:text-ink"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>
            <Button type="submit" size="lg">
              Search
            </Button>
          </form>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 text-sm text-ink-muted">
            <span>Try</span>
            {EXAMPLES.map((ex) => (
              <Link key={ex} href={`/search?q=${encodeURIComponent(ex)}`} className="inline-flex min-h-10 items-center font-medium text-accent hover:underline">
                {ex}
              </Link>
            ))}
          </p>
        </div>
      </header>

      <div className="mx-auto max-w-5xl space-y-4 px-4 py-6 sm:px-8">
        {!hasQuery && (
          <EmptyState icon={SearchIcon} title="Look up any DPWH project">
            Mix a place, the kind of work, a year or a warning sign, in English or Filipino: &ldquo;tulay Cebu
            2024&rdquo;, &ldquo;flood control Bulacan&rdquo;, &ldquo;hindi nasimulan&rdquo;. Or search by project
            name, contractor or contract ID, or open the map to browse what is near you.
          </EmptyState>
        )}

        {hasQuery && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="min-w-0 flex-1 text-sm text-ink-muted" aria-live="polite">
                {loading ? (
                  'Searching…'
                ) : (
                  <>
                    <strong className="tabular text-ink">{totalProjects.toLocaleString('en-PH')}</strong> projects and{' '}
                    <strong className="tabular text-ink">{totalContractors.toLocaleString('en-PH')}</strong> contractors match &ldquo;
                    {query}&rdquo;
                  </>
                )}
              </p>
              {showProjects && !isDesktop && (
                <Button variant="secondary" onClick={() => setFiltersOpen(true)} className="shrink-0">
                  <SlidersHorizontal className="size-4" aria-hidden="true" /> Filters
                  {activeFilters > 0 && (
                    <span className="grid size-5 place-items-center rounded-full bg-accent text-[11px] font-bold text-white">{activeFilters}</span>
                  )}
                </Button>
              )}
              <SegmentedControl
                label="Show"
                value={tab}
                onChange={(v) => setParams({ tab: v === 'all' ? null : v })}
                options={[
                  { value: 'all', label: 'All' },
                  { value: 'projects', label: 'Projects' },
                  { value: 'contractors', label: 'Contractors' },
                ]}
                className="w-full md:w-auto"
              />
            </div>

            {(terms.length > 0 || (understood?.notices.length ?? 0) > 0) && (
              <div className="space-y-2">
                {terms.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm text-ink-muted">Showing</span>
                    {terms.map((t) => (
                      <button
                        key={`${t.kind}-${t.label}`}
                        type="button"
                        onClick={() => removeTerm(t.without)}
                        aria-label={`Remove ${t.label}`}
                        className="press inline-flex min-h-10 items-center gap-1.5 rounded-full border border-accent bg-accent-50 pl-3.5 pr-2.5 text-sm font-medium text-accent transition-colors duration-150 hover:bg-accent-100"
                      >
                        {t.label}
                        <X className="size-4" aria-hidden="true" />
                      </button>
                    ))}
                    {(understood?.text.length ?? 0) > 0 && (
                      <span className="text-sm text-ink-muted">
                        with &ldquo;{understood?.text.join(' ')}&rdquo; in the name, contractor or ID
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setParams({ q: asTyped }, 'push')}
                      className="inline-flex min-h-10 items-center text-sm font-semibold text-accent hover:underline"
                    >
                      Search the words as typed
                    </button>
                  </div>
                )}
                {understood?.notices.map((n) => (
                  <p key={n} role="note" className="rounded-lg border border-line bg-sunken px-4 py-3 text-sm leading-relaxed text-ink">
                    {n}
                  </p>
                ))}
              </div>
            )}

            {showProjects && isDesktop && (
              <div className="grid grid-cols-4 gap-3 rounded-xl border border-line bg-surface p-4">{filterControls}</div>
            )}

            {failed && (
              <ErrorState actions={<Button onClick={() => { void projects.refetch(); void contractors.refetch(); }}>Try again</Button>}>
                We couldn&rsquo;t reach the records. Check your connection and try again.
              </ErrorState>
            )}

            {!failed && !loading && totalProjects + totalContractors === 0 && (
              <EmptyState
                icon={SearchX}
                title={`Nothing matches “${query}”`}
                actions={
                  terms.length > 0 || activeFilters > 0 ? (
                    <div className="flex flex-wrap justify-center gap-2">
                      {terms.map((t) => (
                        <Button key={`${t.kind}-${t.label}`} variant="secondary" onClick={() => removeTerm(t.without)}>
                          Without {t.label}
                        </Button>
                      ))}
                      {activeFilters > 0 && (
                        <Button variant="secondary" onClick={() => setParams({ category: null, status: null, flag: null })}>
                          Clear filters
                        </Button>
                      )}
                    </div>
                  ) : (
                    <Link href="/map" className="font-semibold text-accent hover:underline">
                      Browse the map instead
                    </Link>
                  )
                }
              >
                {terms.length > 0
                  ? 'Remove one of the parts we read from your search to widen it, or search the words as typed.'
                  : 'Check the spelling, use a shorter word (for example “bridge” or a town name), or search by contract ID.'}
              </EmptyState>
            )}

            {showProjects && (projects.isLoading || totalProjects > 0) && (
              <section aria-labelledby="project-results" className="overflow-hidden rounded-xl border border-line bg-surface">
                <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
                  <h2 id="project-results" className="text-base font-semibold text-ink">
                    Projects
                  </h2>
                  {tab === 'all' && totalProjects > projectLimit && (
                    <button type="button" onClick={() => setParams({ tab: 'projects' })} className="min-h-10 text-sm font-semibold text-accent hover:underline">
                      See all {totalProjects.toLocaleString('en-PH')}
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
                    Contractors
                  </h2>
                  {tab === 'all' && totalContractors > 4 && (
                    <button type="button" onClick={() => setParams({ tab: 'contractors' })} className="min-h-10 text-sm font-semibold text-accent hover:underline">
                      See all {totalContractors.toLocaleString('en-PH')}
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
        title="Filter projects"
        footer={
          <div className="flex gap-2">
            {activeFilters > 0 && (
              <Button variant="secondary" className="flex-1" onClick={() => setParams({ category: null, status: null, flag: null })}>
                Clear
              </Button>
            )}
            <Button className="flex-1" onClick={() => setFiltersOpen(false)}>
              Show {projects.isFetching ? '…' : totalProjects.toLocaleString('en-PH')} projects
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
