'use client';

import Link from '@/i18n/link';
import { useQuery } from '@tanstack/react-query';
import { StatList } from '@/components/ui';
import { formatCurrency, formatDate } from '@/lib/format';
import type { NationalStats } from '@/lib/stats';
import { useDict, useLang } from '@/i18n/client';
import { CountUp } from './count-up';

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

const Skeleton = () => <span className="shimmer shimmer-dark inline-block h-8 w-28 rounded-md align-middle" aria-hidden="true" />;

/** The three national figures, each with its source. Sits on the navy hero. */
export function LiveTotals() {
  const { data, isError } = useHomeStats();
  const t = useDict().landing.totals;
  const lang = useLang();
  if (isError) return null;
  const flagged = data?.totalFlagged ?? 0;
  const share = data && data.totalContracts > 0 ? (flagged / data.totalContracts) * 100 : 0;

  return (
    <div data-guide="home-totals">
      <StatList
        onNavy
        stats={[
          {
            label: t.contracts,
            value: data ? <CountUp value={data.totalContracts} format={(n) => Math.round(n).toLocaleString('en-PH')} /> : <Skeleton />,
          },
          { label: t.amounts, value: data ? <CountUp value={data.totalBudget} format={formatCurrency} /> : <Skeleton /> },
          {
            label: t.flagged,
            value: data ? <CountUp value={share} format={(n) => `${n.toFixed(1)}%`} /> : <Skeleton />,
            tone: 'warning',
          },
        ]}
      />
      <p className="mt-2 text-xs text-on-navy-subtle">
        {t.source}
        {data?.lastSync ? t.updated(formatDate(data.lastSync, lang)) : ''}.{' '}
        <Link href="/data" className="font-semibold text-amber-soft underline underline-offset-2">
          {t.about}
        </Link>
      </p>
    </div>
  );
}
