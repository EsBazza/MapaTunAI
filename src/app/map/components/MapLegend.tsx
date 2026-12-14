'use client';

import { useState } from 'react';
import { ChevronDown, Info } from 'lucide-react';
import { Sheet } from '@/components/ui';
import { useIsDesktop } from '@/hooks/use-media-query';
import { PIN_COLORS, RISK_LABELS } from '../lib/map-types';
import { CATEGORY_GLYPHS, CATEGORY_LEGEND } from '../lib/pin-icons';

// Red ("paid but little work done") is left out until DPWH's data includes payments:
// no pin can be red before then (see paymentRecorded in src/lib/anomaly-flags.ts).
const STATUS_ROWS = [
  { color: PIN_COLORS.amber, label: RISK_LABELS.amber },
  { color: PIN_COLORS.green, label: RISK_LABELS.green },
  { color: PIN_COLORS.done, label: RISK_LABELS.done },
];

/** A real donut drawn the same way as the map's clusters (example mix). */
function DonutExample() {
  const size = 34;
  const stroke = 5;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const mix = [
    { color: PIN_COLORS.red, share: 0.08 },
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
    <span className="relative inline-grid h-[34px] w-[34px] shrink-0 place-items-center" aria-hidden="true">
      <svg width={size} height={size} className="absolute inset-0 -rotate-90">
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
      <span className="relative grid h-[22px] w-[22px] place-items-center rounded-full bg-white text-[9px] font-semibold text-ink">
        48
      </span>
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
  return (
    <div className="space-y-3 text-sm text-ink">
      <section>
        <h3 className="mb-1.5 text-xs font-semibold text-ink-muted">Project status</h3>
        <ul className="space-y-1.5">
          {STATUS_ROWS.map((row) => (
            <li key={row.label} className="flex items-center gap-2">
              <span
                className="size-3 shrink-0 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(11_27_51/0.2)]"
                style={{ backgroundColor: row.color }}
                aria-hidden="true"
              />
              <span>{row.label}</span>
            </li>
          ))}
        </ul>
        <p className="mt-1.5 text-xs text-ink-muted">Bigger dot means a bigger contract.</p>
      </section>

      <section className="flex items-center gap-2.5 border-t border-line pt-3">
        <span className="rounded-full bg-sunken p-1">
          <DonutExample />
        </span>
        <span className="text-xs text-ink-muted">A group of nearby projects. The ring shows their mix of statuses. Tap it to zoom in.</span>
      </section>

      <section className="border-t border-line pt-3">
        <h3 className="mb-1.5 text-xs font-semibold text-ink-muted">Project type (when zoomed in)</h3>
        <ul className="grid grid-cols-2 gap-x-2 gap-y-1.5">
          {CATEGORY_LEGEND.map((c) => (
            <li key={c.key} className="flex items-center gap-1.5 text-xs">
              <CategoryGlyph paths={CATEGORY_GLYPHS[c.key]} />
              <span>{c.label}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex items-center gap-2 border-t border-line pt-3 text-xs text-ink-muted">
        <span className="h-3 w-6 shrink-0 rounded-sm bg-gradient-to-r from-navy-50 via-navy-400 to-navy" aria-hidden="true" />
        <span>Shaded provinces: darker means more projects.</span>
      </section>

      {unlocated > 0 && (
        <p className="border-t border-line pt-3 text-xs text-ink-muted">
          {unlocated.toLocaleString('en-PH')} projects have no exact pin yet, so they are not on the map. Pick a region
          or province to see the ones placed there.
        </p>
      )}
    </div>
  );
}

/** Plain-language key for the map: a card on desktop, a button and sheet on phones. */
export default function MapLegend({ unlocated = 0, phoneTop = '4.25rem' }: { unlocated?: number; phoneTop?: string }) {
  const isDesktop = useIsDesktop();
  const [open, setOpen] = useState(false);
  const [deskOpen, setDeskOpen] = useState(false);

  if (!isDesktop) {
    return (
      <>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="absolute right-2 z-20 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-surface px-3.5 text-sm font-medium text-ink shadow-[var(--shadow-float)]"
          style={{ top: phoneTop }}
        >
          <Info className="size-4 text-accent" aria-hidden="true" /> Legend
        </button>
        <Sheet open={open} onClose={() => setOpen(false)} title="How to read the map">
          <LegendBody unlocated={unlocated} />
        </Sheet>
      </>
    );
  }

  return (
    <div className="absolute bottom-8 left-4 z-20 w-72 rounded-xl border border-line bg-surface shadow-[var(--shadow-float)]">
      <button
        type="button"
        onClick={() => setDeskOpen((v) => !v)}
        aria-expanded={deskOpen}
        className="flex min-h-11 w-full items-center justify-between px-4 text-sm font-semibold text-ink"
      >
        How to read the map
        <ChevronDown
          className={`size-4 text-ink-subtle transition-transform duration-200 ${deskOpen ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>
      {deskOpen && (
        <div className="max-h-[45vh] overflow-y-auto border-t border-line px-4 pb-4 pt-3">
          <LegendBody unlocated={unlocated} />
        </div>
      )}
    </div>
  );
}
