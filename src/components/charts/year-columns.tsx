'use client';

import { useState } from 'react';
import { useDict } from '@/i18n/client';
import { formatCurrency } from '@/lib/format';

export interface YearPoint {
  year: string;
  projects: number;
  budgetPHP: number;
}

const HEIGHT = 160;

/** A round top for the axis: 1, 2, 5 × 10^n at or above the peak. */
function niceMax(n: number): number {
  if (n <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(n));
  for (const m of [1, 2, 5, 10]) if (m * p >= n) return m * p;
  return 10 * p;
}

/**
 * Projects per year, as columns: one hue, the peak year labelled, the rest in
 * the tooltip (hover or focus) and in the table under it.
 */
export function YearColumns({ data, label }: { data: YearPoint[]; label: string }) {
  const projectsWord = useDict().common.projectsWord;
  const [active, setActive] = useState<number | null>(null);
  if (data.length === 0) return null;

  const max = niceMax(Math.max(...data.map((d) => d.projects)));
  const peak = data.reduce((best, d, i) => (d.projects > data[best].projects ? i : best), 0);
  const ticks = [0, max / 2, max];
  const shown = active ?? null;

  return (
    <figure className="space-y-3">
      <div className="relative">
        {/* Gridlines and their numbers sit behind the columns. */}
        <div className="pointer-events-none absolute inset-x-0 top-0" style={{ height: HEIGHT }} aria-hidden="true">
          {ticks.map((t) => (
            <div
              key={t}
              className="absolute inset-x-0 flex items-end border-t border-line"
              style={{ top: HEIGHT - (t / max) * HEIGHT }}
            >
              <span className="tabular -translate-y-full pb-0.5 text-[11px] text-ink-subtle">{t.toLocaleString('en-PH')}</span>
            </div>
          ))}
        </div>

        <ul className="relative flex items-end gap-0.5 pl-8" style={{ height: HEIGHT }} aria-label={label}>
          {data.map((d, i) => {
            const h = Math.max(2, (d.projects / max) * HEIGHT);
            const on = shown === i;
            return (
              <li key={d.year} className="relative flex h-full min-w-0 flex-1 justify-center">
                <button
                  type="button"
                  className="group flex h-full w-full items-end justify-center rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  aria-label={`${d.year}: ${d.projects.toLocaleString('en-PH')} ${projectsWord}, ${formatCurrency(d.budgetPHP)}`}
                  onPointerEnter={() => setActive(i)}
                  onPointerLeave={() => setActive((a) => (a === i ? null : a))}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive((a) => (a === i ? null : a))}
                >
                  <span
                    className={`relative block w-full max-w-6 rounded-t-[4px] transition-colors duration-150 ${
                      on ? 'bg-accent-hover' : 'bg-accent'
                    }`}
                    style={{ height: h }}
                  >
                    {i === peak && (
                      <span className="tabular absolute inset-x-0 -top-5 text-center text-xs font-semibold text-ink" aria-hidden="true">
                        {d.projects.toLocaleString('en-PH')}
                      </span>
                    )}
                  </span>
                </button>
                {on && (
                  <span
                    role="tooltip"
                    className={`pointer-events-none absolute bottom-full z-10 mb-2 w-max max-w-[12rem] rounded-md bg-ink px-2.5 py-1.5 text-xs leading-snug text-surface shadow-lg ${
                      i < data.length / 2 ? 'left-0' : 'right-0'
                    }`}
                  >
                    <span className="block font-semibold">{d.year}</span>
                    <span className="tabular block">{d.projects.toLocaleString('en-PH')} {projectsWord}</span>
                    <span className="tabular block">{formatCurrency(d.budgetPHP)}</span>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        <div className="flex gap-0.5 pl-8 pt-1.5" aria-hidden="true">
          {data.map((d) => (
            <span key={d.year} className="tabular min-w-0 flex-1 text-center text-[11px] text-ink-muted">
              <span className="sm:hidden">&rsquo;{d.year.slice(2)}</span>
              <span className="hidden sm:inline">{d.year}</span>
            </span>
          ))}
        </div>
      </div>

      <details className="text-sm">
        <summary className="inline-flex min-h-10 cursor-pointer items-center font-semibold text-accent">Show as a table</summary>
        <table className="mt-2 w-full text-left text-sm">
          <thead className="text-ink-muted">
            <tr>
              <th scope="col" className="py-1.5 font-medium">Year</th>
              <th scope="col" className="py-1.5 text-right font-medium">Projects</th>
              <th scope="col" className="py-1.5 text-right font-medium">Contract amounts</th>
            </tr>
          </thead>
          <tbody className="tabular divide-y divide-line">
            {data.map((d) => (
              <tr key={d.year}>
                <th scope="row" className="py-1.5 font-normal">{d.year}</th>
                <td className="py-1.5 text-right">{d.projects.toLocaleString('en-PH')}</td>
                <td className="py-1.5 text-right">{formatCurrency(d.budgetPHP)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
