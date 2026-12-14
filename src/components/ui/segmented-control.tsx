'use client';

import { useId, type ReactNode } from 'react';

export interface SegmentOption<T extends string> {
  value: T;
  label: ReactNode;
  count?: number;
}

/**
 * One-of-many choice rendered as a row of segments (radio group semantics).
 * Scrolls sideways on narrow screens instead of wrapping.
 */
export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
  className = '',
}: {
  /** Accessible name for the group. */
  label: string;
  value: T;
  options: SegmentOption<T>[];
  onChange: (value: T) => void;
  className?: string;
}) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={label} className={`scrollbar-none -mx-1 overflow-x-auto px-1 ${className}`}>
      <div className="inline-flex min-w-full gap-1 rounded-lg bg-sunken p-1 sm:min-w-0">
        {options.map((opt) => {
          const checked = opt.value === value;
          return (
            <label
              key={opt.value}
              className={`relative inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 text-sm font-medium transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent sm:flex-none ${
                checked ? 'bg-surface text-ink shadow-[0_1px_2px_rgb(11_27_51/0.12)]' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <input
                type="radio"
                name={name}
                value={opt.value}
                checked={checked}
                onChange={() => onChange(opt.value)}
                className="sr-only"
              />
              {opt.label}
              {opt.count !== undefined && (
                <span className="tabular text-xs text-ink-subtle">{opt.count.toLocaleString('en-PH')}</span>
              )}
            </label>
          );
        })}
      </div>
    </div>
  );
}
