'use client';

import Link from 'next/link';
import { useInfiniteQuery } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import { Button, ErrorState, Sheet, StatList } from '@/components/ui';
import { formatCurrency } from '@/lib/format';
import { type Contractor, type ContractorProject, RISK_LABELS, getContractorRisk } from './types';

const PAGE_SIZE = 20;

interface ProjectsPage {
  projects: ContractorProject[];
  pagination: { page: number; total: number; totalPages: number };
}

/** One contractor's record and every project they won. Bottom sheet on phones, side panel on desktop. */
export default function ContractorSheet({ contractor, onClose }: { contractor: Contractor | null; onClose: () => void }) {
  const name = contractor?.name ?? '';
  const { data, isLoading, isError, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ['contractor-projects', name],
    initialPageParam: 1,
    enabled: !!contractor,
    queryFn: async ({ pageParam }): Promise<ProjectsPage> => {
      const params = new URLSearchParams({ contractorExact: name, page: String(pageParam), limit: String(PAGE_SIZE) });
      const res = await fetch(`/api/projects?${params.toString()}`);
      if (!res.ok) throw new Error('Failed to load projects');
      return res.json();
    },
    getNextPageParam: (last) => (last.pagination.page < last.pagination.totalPages ? last.pagination.page + 1 : undefined),
  });

  const projects = data?.pages.flatMap((p) => p.projects) ?? [];
  const total = data?.pages[0]?.pagination.total ?? contractor?.totalContracts ?? 0;

  return (
    <Sheet
      open={!!contractor}
      onClose={onClose}
      desktop="side"
      title={<span className="line-clamp-3 break-words">{name}</span>}
      description={contractor ? RISK_LABELS[getContractorRisk(contractor)] : undefined}
    >
      {contractor && (
        <div className="space-y-5">
          <StatList
            stats={[
              { label: 'Won in total', value: formatCurrency(contractor.totalValuePHP) },
              { label: 'Average work done', value: `${Math.round(contractor.avgProgress || 0)}%` },
              {
                label: 'Past deadline',
                value: contractor.overdueCount.toLocaleString('en-PH'),
                tone: contractor.overdueCount > 0 ? 'warning' : 'default',
              },
            ]}
          />
          {contractor.terminatedCount > 0 && (
            <p className="text-sm text-signal">
              {contractor.terminatedCount.toLocaleString('en-PH')} of their contracts{' '}
              {contractor.terminatedCount === 1 ? 'was' : 'were'} cancelled.
            </p>
          )}

          <section aria-labelledby="contractor-projects">
            <h3 id="contractor-projects" className="text-sm font-semibold text-ink">
              Their projects <span className="tabular font-normal text-ink-muted">({total.toLocaleString('en-PH')})</span>
            </h3>
            {isLoading ? (
              <ul className="mt-2 space-y-3" aria-hidden="true">
                {Array.from({ length: 4 }, (_, i) => (
                  <li key={i} className="shimmer h-14 rounded-lg" />
                ))}
              </ul>
            ) : isError ? (
              <ErrorState className="mt-3" actions={<Button variant="secondary" onClick={() => refetch()}>Try again</Button>}>
                We couldn&rsquo;t load their projects.
              </ErrorState>
            ) : (
              <ul className="-mx-2 mt-1 divide-y divide-line">
                {projects.map((p) => (
                  <li key={p.id}>
                    <Link
                      href={`/projects/${encodeURIComponent(p.id)}`}
                      className="group flex items-center gap-3 rounded-lg px-2 py-3 hover:bg-canvas"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 text-sm font-medium leading-snug text-ink group-hover:text-accent">{p.name}</span>
                        <span className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-ink-muted">
                          <span className="tabular font-semibold text-ink">{formatCurrency(p.budgetPHP)}</span>
                          <span className="tabular">{Math.round(p.progress || 0)}% done</span>
                          <span>{p.status}</span>
                          {p.province?.name && <span>{p.province.name}</span>}
                        </span>
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-ink-subtle" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {hasNextPage && (
              <Button variant="secondary" className="mt-3 w-full" onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
                {isFetchingNextPage ? 'Loading…' : 'Show more'}
              </Button>
            )}
          </section>

          <p className="border-t border-line pt-4 text-xs text-ink-subtle">Based on DPWH records. Not a finding of wrongdoing.</p>
        </div>
      )}
    </Sheet>
  );
}
