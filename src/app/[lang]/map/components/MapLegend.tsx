'use client';

import { useState, type ReactNode } from 'react';
import { ChevronDown, Info } from 'lucide-react';
import { Sheet } from '@/components/ui';
import { useIsDesktop } from '@/hooks/use-media-query';
import { PIN_COLORS } from '../lib/map-types';
import { useDict } from '@/i18n/client';
import { CATEGORY_GLYPHS, CATEGORY_LEGEND } from '../lib/pin-icons';

// Red ("paid but little work done") is left out until DPWH's data includes payments:
// no pin can be red before then (see paymentRecorded in src/lib/anomaly-flags.ts).
const STATUS_ROWS = [
  { color: PIN_COLORS.amber, key: 'amber' },
  { color: PIN_COLORS.green, key: 'green' },
  { color: PIN_COLORS.done, key: 'done' },
] as const;

/** A real donut drawn the same way as the map's clusters (example mix). */
function DonutExample() {
  const size = 34;
  const stroke = 4;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const mix = [
    { color: PIN_COLORS.amber, share: 0.17 },
    { color: PIN_COLORS.green, share: 0.45 },
    { color: PIN_COLORS.done, share: 0.3 },
  ];
  const arcs: Array<{ color: string; len: number; offset: number }> = [];
  let offset = 0;
  for (const m of mix) {
    arcs.push({ color: m.color, len: m.share * c, offset });
    offset += m.share * c;
  }
  return (
    <span
      className="relative inline-grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full bg-surface shadow-[0_1px_2px_rgb(11_27_51/0.14),0_4px_10px_-4px_rgb(11_27_51/0.4)]"
      aria-hidden="true"
    >
      <svg width={size} height={size} className="absolute inset-0 -rotate-90">
        <circle r={r} cx={size / 2} cy={size / 2} fill="none" strokeWidth={stroke} style={{ stroke: 'var(--color-sunken)' }} />
        {arcs.map((a) => (
          <circle
            key={a.color}
            r={r}
            cx={size / 2}
            cy={size / 2}
            fill="none"
            stroke={a.color}
            strokeWidth={stroke}
            strokeDasharray={`${Math.max(0, a.len - 1.5)} ${c - a.len + 1.5}`}
            strokeDashoffset={-a.offset}
          />
        ))}
      </svg>
      <span className="relative text-[10px] font-bold text-ink">48</span>
    </span>
  );
}

function CategoryGlyph({ paths }: { paths: string[] }) {
  return (
    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-navy text-white" aria-hidden="true">
      <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round">
        {paths.map((d) => (
          <path key={d} d={d} />
        ))}
      </svg>
    </span>
  );
}

function LegendBody({ unlocated }: { unlocated: number }) {
  const t = useDict().map;
  return (
    <div className="space-y-3 text-sm text-ink">
      <section>
        <h3 className="mb-1.5 text-xs font-semibold text-ink-muted">{t.legend.status}</h3>
        <ul className="space-y-1.5">
          {STATUS_ROWS.map((row) => (
            <li key={row.key} className="flex items-center gap-2">
              <span
                className="size-3 shrink-0 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(11_27_51/0.2)]"
                style={{ backgroundColor: row.color }}
                aria-hidden="true"
              />
              <span>{t.risk[row.key]}</span>
            </li>
          ))}
        </ul>
        <p className="mt-1.5 text-xs text-ink-muted">{t.legend.bigger}</p>
      </section>

      <section className="flex items-center gap-2.5 border-t border-line pt-3">
        <span className="rounded-full bg-sunken p-1">
          <DonutExample />
        </span>
        <span className="text-xs text-ink-muted">{t.legend.cluster}</span>
      </section>

      <section className="border-t border-line pt-3">
        <h3 className="mb-1.5 text-xs font-semibold text-ink-muted">{t.legend.type}</h3>
        <ul className="grid grid-cols-2 gap-x-2 gap-y-1.5">
          {CATEGORY_LEGEND.map((c) => (
            <li key={c.key} className="flex items-center gap-1.5 text-xs">
              <CategoryGlyph paths={CATEGORY_GLYPHS[c.key]} />
              <span>{c.key === 'other' ? t.categoryLegendOther : t.category[c.key]}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex items-center gap-2 border-t border-line pt-3 text-xs text-ink-muted">
        <span className="h-3 w-6 shrink-0 rounded-sm bg-gradient-to-r from-navy-50 via-navy-400 to-navy" aria-hidden="true" />
        <span>{t.legend.shaded}</span>
      </section>

      {unlocated > 0 && (
        <p className="border-t border-line pt-3 text-xs text-ink-muted">
          {t.legend.unlocated(unlocated.toLocaleString('en-PH'))}
        </p>
      )}
    </div>
  );
}

/** Plain-language key for the map: a card on desktop, a button and sheet on phones. */
export default function MapLegend({
  unlocated = 0,
  phoneTop = '4.25rem',
  guideButton,
}: {
  unlocated?: number;
  phoneTop?: string;
  /** Phones: the "How to use this map" button, under the legend button. */
  guideButton?: ReactNode;
}) {
  const isDesktop = useIsDesktop();
  const t = useDict().map.legend;
  const [open, setOpen] = useState(false);
  // Open at first: without it the ring colours mean nothing. One click folds it away.
  const [deskOpen, setDeskOpen] = useState(true);

  if (!isDesktop) {
    return (
      <>
        <div className="absolute right-2 z-20 flex flex-col items-end gap-2" style={{ top: phoneTop }}>
          <button
            type="button"
            data-guide="map-legend"
            onClick={() => setOpen(true)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-surface px-3.5 text-sm font-medium text-ink shadow-[var(--shadow-float)]"
          >
            <Info className="size-4 text-accent" aria-hidden="true" /> {t.button}
          </button>
          {guideButton}
        </div>
        <Sheet open={open} onClose={() => setOpen(false)} title={t.title}>
          <LegendBody unlocated={unlocated} />
        </Sheet>
      </>
    );
  }

  return (
    <div data-guide="map-legend" className="absolute bottom-8 left-4 z-20 w-72 rounded-xl border border-line bg-surface shadow-[var(--shadow-float)]">
      <button
        type="button"
        onClick={() => setDeskOpen((v) => !v)}
        aria-expanded={deskOpen}
        className="flex min-h-11 w-full items-center justify-between px-4 text-sm font-semibold text-ink"
      >
        {t.title}
        <ChevronDown
          className={`size-4 text-ink-subtle transition-transform duration-200 ${deskOpen ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>
      {deskOpen && (
        // Focusable and named, so a keyboard can scroll it when the legend is taller than the panel.
        <div
          role="region"
          aria-label={t.title}
          tabIndex={0}
          className="max-h-[45vh] overflow-y-auto border-t border-line px-4 pb-4 pt-3"
        >
          <LegendBody unlocated={unlocated} />
        </div>
      )}
    </div>
  );
}
