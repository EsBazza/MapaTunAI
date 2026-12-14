'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { StatList } from '@/components/ui';
import { formatCurrency, formatDate } from '@/lib/format';
import type { NationalStats } from '@/lib/stats';

type StatsResponse = NationalStats;

export function useHomeStats() {
  return useQuery<StatsResponse>({
    queryKey: ['home-stats'],
    queryFn: async () => {
      const res = await fetch('/api/stats');
      if (!res.ok) throw new Error('Failed to fetch stats');
      return res.json();
    },
    staleTime: 5 * 60_000,
  });
}

const Skeleton = () => <span className="shimmer inline-block h-8 w-28 rounded-md align-middle" aria-hidden="true" />;

/** The three national figures, each with its source. */
export function LiveTotals() {
  const { data, isError } = useHomeStats();
  if (isError) return null;
  const flagged = data?.totalFlagged ?? 0;
  const share = data && data.totalContracts > 0 ? (flagged / data.totalContracts) * 100 : 0;

  return (
    <div>
      <StatList
        stats={[
          {
            label: 'public works contracts',
            value: data ? data.totalContracts.toLocaleString('en-PH') : <Skeleton />,
          },
          { label: 'in contract amounts', value: data ? formatCurrency(data.totalBudget) : <Skeleton /> },
          {
            label: 'with a warning sign in the record',
            value: data ? `${share.toFixed(1)}%` : <Skeleton />,
            tone: 'warning',
          },
        ]}
      />
      <p className="mt-2 text-xs text-ink-subtle">
        Source: DPWH public records{data?.lastSync ? `, last updated ${formatDate(data.lastSync)}` : ''}.{' '}
        <Link href="/data" className="text-accent underline underline-offset-2">
          About the data
        </Link>
      </p>
    </div>
  );
}
