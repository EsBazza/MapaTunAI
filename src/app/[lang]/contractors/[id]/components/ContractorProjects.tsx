'use client';

import { useState } from 'react';
import Link from '@/i18n/link';
import { useInfiniteQuery } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import { Button, ErrorState, SegmentedControl } from '@/components/ui';
import { formatCurrency } from '@/lib/format';
import { useDict } from '@/i18n/client';
import { statusLabel } from '@/i18n/terms';

const PAGE_SIZE = 20;

type View = 'all' | 'cancelled' | 'neverStarted';

interface ProjectItem {
  id: string;
  name: string;
  budgetPHP: number;
  progress: number;
  status: string;
  infraYear?: string | null;
  location?: { province?: string | null } | null;
}

interface ProjectsPage {
  projects: ProjectItem[];
  pagination: { page: number; total: number; totalPages: number };
}

/** Every project the company won, biggest first, through the same links as its totals. */
export function ContractorProjects({
  contractorId,
  total,
  cancelled,
  neverStarted,
}: {
  contractorId: string;
  total: number;
  cancelled: number;
  neverStarted: number;
}) {
  const dict = useDict();
  const t = dict.contractors.detail;
  const [view, setView] = useState<View>('all');
  const { data, isLoading, isError, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ['contractor-projects', contractorId, view],
    initialPageParam: 1,
    queryFn: async ({ pageParam }): Promise<ProjectsPage> => {
      const params = new URLSearchParams({
        contractorId,
        page: String(pageParam),
        limit: String(PAGE_SIZE),
        sort: 'budgetPHP',
        order: 'desc',
      });
      if (view === 'cancelled') params.set('status', 'Terminated');
      if (view === 'neverStarted') params.set('flag', 'neverStarted');
      const res = await fetch(`/api/projects?${params.toString()}`);
      if (!res.ok) throw new Error('Failed to load projects');
      return res.json();
    },
    getNextPageParam: (last) => (last.pagination.page < last.pagination.totalPages ? last.pagination.page + 1 : undefined),
  });

  const projects = data?.pages.flatMap((p) => p.projects) ?? [];
  // No counts in the control: they are in the figures above it, and three fit a small phone only without them.
  const options: Array<{ value: View; label: string }> = [
    { value: 'all', label: t.views.all },
    ...(cancelled > 0 ? [{ value: 'cancelled' as const, label: t.views.cancelled }] : []),
    ...(neverStarted > 0 ? [{ value: 'neverStarted' as const, label: t.views.neverStarted }] : []),
  ];

  return (
    <section aria-labelledby="their-projects" className="overflow-hidden rounded-xl border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
        <h2 id="their-projects" className="text-base font-semibold text-ink">
          {t.theirProjects} <span className="tabular font-normal text-ink-muted">({total.toLocaleString('en-PH')})</span>
        </h2>
        {options.length > 1 && (
          <SegmentedControl label={t.showProjects} value={view} onChange={setView} options={options} className="w-full sm:w-auto" />
        )}
      </div>
      {isLoading ? (
        <ul className="space-y-3 p-4" aria-hidden="true">
          {Array.from({ length: 4 }, (_, i) => (
            <li key={i} className="shimmer h-14 rounded-lg" />
          ))}
        </ul>
      ) : isError ? (
        <ErrorState title={dict.common.somethingWrong} className="m-4" actions={<Button variant="secondary" onClick={() => refetch()}>{dict.common.tryAgain}</Button>}>
          {t.failed}
        </ErrorState>
      ) : (
        <ul className="divide-y divide-line">
          {projects.map((p) => (
            <li key={p.id}>
              <Link
                href={`/projects/${encodeURIComponent(p.id)}`}
                className="group flex items-center gap-3 px-4 py-3 hover:bg-canvas sm:px-5"
              >
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-sm font-medium leading-snug text-ink group-hover:text-accent">{p.name}</span>
                  <span className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-ink-muted">
                    <span className="tabular font-semibold text-ink">{formatCurrency(p.budgetPHP)}</span>
                    <span className="tabular">{t.done(Math.round(p.progress || 0))}</span>
                    <span>{statusLabel(dict.terms, p.status)}</span>
                    {p.location?.province && <span>{p.location.province}</span>}
                    {p.infraYear && <span className="tabular">{p.infraYear}</span>}
                  </span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-ink-subtle" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {hasNextPage && (
        <div className="border-t border-line p-4">
          <Button variant="secondary" className="w-full" onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
            {isFetchingNextPage ? dict.common.loading : dict.common.showMore}
          </Button>
        </div>
      )}
    </section>
  );
}
