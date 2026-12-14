'use client';

import { Info } from 'lucide-react';
import { getWarningLevel, WARNING_LABELS, type SummaryLang, type WarningLevel } from '@/lib/ai-summary';

/** Risk tokens from globals.css; the dot is always paired with the text label. */
const STYLES: Record<WarningLevel, { dot: string; pill: string }> = {
  low: { dot: 'bg-risk-low', pill: 'border-line text-ink' },
  some: { dot: 'bg-risk-elevated', pill: 'border-line text-ink' },
  high: { dot: 'bg-risk-high', pill: 'border-line text-ink' },
  very_high: { dot: 'bg-risk-critical', pill: 'border-line text-ink' },
};

export const WARNING_EXPLAINER =
  'A score from 0 to 100 made from the official records: money paid vs work done, delays, missed deadlines, and verified citizen reports. A high score means "worth checking", not proof of wrongdoing.';

export function WarningInfo({ className = '' }: { className?: string }) {
  return (
    <span className={`group relative inline-flex ${className}`}>
      <button
        type="button"
        aria-label="What does the warning level mean?"
        className="-m-3 inline-flex size-11 items-center justify-center rounded-full text-ink-subtle hover:text-ink focus-visible:text-ink"
      >
        <Info className="size-4" aria-hidden="true" />
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute right-0 top-7 z-40 w-64 rounded-lg border border-line bg-surface p-3 text-sm leading-relaxed text-ink shadow-[var(--shadow-float)] opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
      >
        {WARNING_EXPLAINER}
      </span>
    </span>
  );
}

export default function RiskBadge({ score, lang = 'en' }: { score: number; lang?: SummaryLang }) {
  const level = getWarningLevel(score);
  const s = STYLES[level];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${s.pill}`}>
      <span className={`h-2 w-2 rounded-full ${s.dot}`} />
      {lang === 'fil' ? 'Antas ng babala' : 'Warning level'}: {WARNING_LABELS[lang][level]}
    </span>
  );
}
