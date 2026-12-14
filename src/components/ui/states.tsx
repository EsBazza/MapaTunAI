import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/** An empty result that tells the reader what to try next. */
export function EmptyState({
  icon: Icon,
  title,
  children,
  actions,
  className = '',
}: {
  icon?: LucideIcon;
  title: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-xl border border-dashed border-line-strong bg-surface px-6 py-10 text-center ${className}`}>
      {Icon && <Icon className="mx-auto size-6 text-ink-subtle" strokeWidth={1.75} aria-hidden="true" />}
      <h2 className="mt-3 text-base font-semibold text-ink">{title}</h2>
      {children && <div className="mx-auto mt-1.5 max-w-md text-sm text-ink-muted">{children}</div>}
      {actions && <div className="mt-5 flex flex-wrap justify-center gap-2">{actions}</div>}
    </div>
  );
}

/** A failure the reader can recover from. */
export function ErrorState({
  title = 'Something went wrong',
  children,
  actions,
  className = '',
}: {
  title?: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div role="alert" className={`rounded-xl border border-signal/25 bg-signal-50 px-5 py-5 ${className}`}>
      <h2 className="text-base font-semibold text-signal">{title}</h2>
      {children && <div className="mt-1 text-sm text-ink-muted">{children}</div>}
      {actions && <div className="mt-4 flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
