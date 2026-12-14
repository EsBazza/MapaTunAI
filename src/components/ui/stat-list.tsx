import type { ReactNode } from 'react';

export interface Stat {
  label: ReactNode;
  value: ReactNode;
  /** Where the number comes from, or what it is relative to. */
  note?: ReactNode;
  tone?: 'default' | 'warning' | 'money';
}

const TONE = { default: 'text-ink', warning: 'text-signal', money: 'text-amber-ink' } as const;

/**
 * Key figures as a definition list. One row at every width; numbers shrink on phones.
 * Plain numbers with their source: no icon tiles, no counting animation.
 */
export function StatList({
  stats,
  className = '',
  size = 'md',
}: {
  stats: Stat[];
  className?: string;
  size?: 'md' | 'lg';
}) {
  return (
    <dl
      className={`grid grid-cols-[repeat(auto-fit,minmax(0,1fr))] divide-x divide-line border-y border-line ${className}`}
    >
      {stats.map((s, i) => (
        <div key={i} className="flex min-w-0 flex-col px-3 py-3 first:pl-0 last:pr-0 sm:px-5 sm:py-4">
          <dt className="text-xs text-ink-muted sm:text-sm">{s.label}</dt>
          <dd
            className={`order-first tabular font-bold tracking-tight ${TONE[s.tone ?? 'default']} ${
              size === 'lg' ? 'text-xl sm:text-3xl lg:text-4xl' : 'text-lg sm:text-2xl'
            }`}
          >
            {s.value}
          </dd>
          {s.note && <dd className="mt-1 text-xs text-ink-subtle">{s.note}</dd>}
        </div>
      ))}
    </dl>
  );
}
