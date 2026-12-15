'use client';

import { useRef } from 'react';
import { X } from 'lucide-react';
import { ButtonLink } from '@/components/ui';
import { formatCurrency } from '@/lib/format';
import { riskLabel } from '../lib/map-types';
import { categoryInfo } from '../lib/pin-icons';
import type { PinPopupData } from '../lib/popups';
import { usePublishHeight } from '@/hooks/use-publish-height';
import { useDict } from '@/i18n/client';

/**
 * Touch devices: tapping a pin shows this card at the bottom of the screen
 * (like a maps app) instead of a popup that can run off the edge.
 */
export default function PinPreview({ pin, onClose }: { pin: PinPopupData; onClose: () => void }) {
  const t = useDict().map;
  const status = riskLabel(pin.risk, pin.done, t.risk);
  const ref = useRef<HTMLElement>(null);
  // bottom-2 (8px) below the card, so the map controls clear it by the same gap.
  usePublishHeight(ref, '--card-h', 16);
  return (
    <section
      ref={ref}
      aria-label={t.pin.selected}
      className="absolute inset-x-2 bottom-2 z-40 rounded-xl border border-line bg-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[var(--shadow-sheet)]"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
            <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
              <span className="size-2 rounded-full" style={{ backgroundColor: status.color }} aria-hidden="true" />
              {status.text}
            </span>
            <span>{t.category[categoryInfo(pin.category).key]}</span>
          </p>
          <h2 className="mt-1 line-clamp-3 text-base font-semibold leading-snug text-ink">{pin.name || t.project(pin.id)}</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.pin.close}
          className="-mr-2 -mt-2 inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-sunken"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>
      <dl className="mt-3 flex gap-6 text-sm">
        <div>
          <dt className="text-ink-subtle">{t.amount}</dt>
          <dd className="tabular font-semibold text-ink">{formatCurrency(pin.budget)}</dd>
        </div>
        <div>
          <dt className="text-ink-subtle">{t.workDone}</dt>
          <dd className="tabular font-semibold text-ink">{Math.round(pin.progress)}%</dd>
        </div>
      </dl>
      <ButtonLink href={`/projects/${encodeURIComponent(pin.id)}`} className="mt-4 w-full">
        {t.openProject}
      </ButtonLink>
    </section>
  );
}
