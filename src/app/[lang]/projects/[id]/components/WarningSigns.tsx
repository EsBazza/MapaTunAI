'use client';

import { CircleCheck, Info, TriangleAlert } from 'lucide-react';
import { useDict } from '@/i18n/client';
import type { Dictionary } from '@/i18n/dictionaries';

export interface WarningSignsProject {
  flagOverpaid: boolean;
  flagStalled: boolean;
  flagOverdue: boolean;
  flagNeverStarted: boolean;
  flagPaymentPending: boolean;
}

type FlagKey = keyof Dictionary['project']['signs']['why'];

const ORDER: Array<{ key: FlagKey; field: keyof WarningSignsProject; dot: string }> = [
  { key: 'overpaid', field: 'flagOverpaid', dot: 'bg-risk-critical' },
  { key: 'stalled', field: 'flagStalled', dot: 'bg-risk-high' },
  { key: 'overdue', field: 'flagOverdue', dot: 'bg-risk-elevated' },
  { key: 'neverStarted', field: 'flagNeverStarted', dot: 'bg-risk-elevated' },
];

/**
 * The warning signs in the record, each said in plain words with why it shows.
 * A list rather than a score: a number reads like a verdict ("12 = fine"); the
 * signs say what to look at.
 */
export default function WarningSigns({ project }: { project: WarningSignsProject }) {
  const dict = useDict();
  const t = dict.project.signs;
  const labels = dict.terms.flags;
  const found = ORDER.filter((f) => project[f.field]);

  return (
    <section aria-labelledby="signs-title" className="rounded-xl border border-line bg-surface p-5 sm:p-6">
      <h3 id="signs-title" className="text-sm font-semibold text-ink">
        {t.title}
      </h3>

      {found.length > 0 ? (
        <>
          <p className="mt-1 flex items-center gap-2 text-base font-bold text-ink">
            <TriangleAlert className="size-5 shrink-0 text-risk-high" aria-hidden="true" />
            {t.count(found.length)}
          </p>
          <ul className="mt-3 space-y-3">
            {found.map((f) => (
              <li key={f.key} className="flex gap-2.5">
                <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${f.dot}`} aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-ink">{labels[f.key]}</p>
                  <p className="text-sm leading-relaxed text-ink-muted">{t.why[f.key]}</p>
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-1 flex items-center gap-2 text-base font-bold text-ink">
          <CircleCheck className="size-5 shrink-0 text-risk-low" aria-hidden="true" />
          {t.none}
        </p>
      )}

      {project.flagPaymentPending && (
        <p className="mt-3 flex gap-2 rounded-lg bg-sunken p-3 text-sm leading-relaxed text-ink-muted">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            <strong className="font-semibold text-ink">{labels.paymentPending}.</strong> {t.why.paymentPending}
          </span>
        </p>
      )}

      <p className="mt-4 border-t border-line pt-3 text-xs leading-relaxed text-ink-subtle">
        {found.length > 0 ? t.notProof : t.noneMeans}
      </p>
    </section>
  );
}
