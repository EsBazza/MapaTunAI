import type { ComponentProps, ReactNode } from 'react';

/** A toggleable filter pill. Pressed state is announced via aria-pressed. */
export function FilterChip({
  pressed,
  className = '',
  children,
  count,
  ...rest
}: { pressed: boolean; count?: number; children: ReactNode } & Omit<ComponentProps<'button'>, 'children'>) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={`press inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors duration-150 ${
        pressed
          ? 'border-accent bg-accent-50 text-accent'
          : 'border-line-strong bg-surface text-ink-muted hover:border-ink-subtle hover:text-ink'
      } ${className}`}
      {...rest}
    >
      {children}
      {count !== undefined && <span className="tabular text-xs opacity-80">{count.toLocaleString('en-PH')}</span>}
    </button>
  );
}

const TONES = {
  neutral: 'bg-sunken text-ink-muted',
  warning: 'bg-signal-50 text-signal',
  caution: 'bg-amber/15 text-amber-ink',
  ok: 'bg-ok-50 text-ok',
  info: 'bg-accent-50 text-accent',
} as const;

/** A static status label. Always carries words; the dot is optional decoration. */
export function Badge({
  tone = 'neutral',
  dot,
  className = '',
  children,
}: {
  tone?: keyof typeof TONES;
  /** CSS colour for a leading dot. */
  dot?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONES[tone]} ${className}`}>
      {dot && <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: dot }} aria-hidden="true" />}
      {children}
    </span>
  );
}
