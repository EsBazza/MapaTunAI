import { formatCurrency } from '@/lib/format';

export type CountFormat = 'number' | 'currency' | 'percent' | 'compact';

const PRESETS: Record<CountFormat, (n: number) => string> = {
  number: (n) => Math.round(n).toLocaleString('en-PH'),
  currency: (n) => formatCurrency(n),
  percent: (n) => `${Math.round(n)}%`,
  compact: (n) =>
    n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1_000 ? `${(n / 1_000).toFixed(1)}k` : `${Math.round(n)}`,
};

interface CountUpProps {
  value: number;
  format?: CountFormat;
  formatter?: (n: number) => string;
  /** Kept for API compatibility; the number no longer counts up. */
  duration?: number;
  className?: string;
}

/** A formatted, tabular number. (Formerly animated; record figures now show as-is.) */
export function CountUp({ value, format = 'number', formatter, className }: CountUpProps) {
  const fmt = formatter ?? PRESETS[format];
  const safe = Number.isFinite(value) ? value : 0;
  return <span className={`tabular ${className ?? ''}`}>{fmt(safe)}</span>;
}
