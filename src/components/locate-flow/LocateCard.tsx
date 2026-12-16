'use client';

import { useState } from 'react';
import { MapPinned, ShieldCheck } from 'lucide-react';
import { Sheet } from '@/components/ui';
import { useSummaryLang } from '@/hooks/use-reports';
import { formatDate } from '@/lib/format';
import { acceptsLocationProposals, type LocationQualityName } from '@/lib/location';
import LocateFlow from './LocateFlow';
import { LOCATE_FLOW_STRINGS } from './strings';
import { useLocationHistory } from './use-location-history';

interface LocateCardProps {
  projectId: string;
  projectName: string;
  quality: LocationQualityName;
  crowdFix?: { people: number; createdAt: string } | null;
  /** "card": the full invitation; "inline": one line (used where space is short). */
  variant?: 'card' | 'inline';
}

/**
 * On a project with no exact pin: an invitation to stand at the site and help
 * place it. On a pin that visitors placed: who confirmed it, their photos, and
 * a way to say it is wrong.
 */
export default function LocateCard({ projectId, projectName, quality, crowdFix, variant = 'card' }: LocateCardProps) {
  const [lang, setLang] = useSummaryLang();
  const t = LOCATE_FLOW_STRINGS[lang];
  const [open, setOpen] = useState(false);
  const [photosOpen, setPhotosOpen] = useState(false);
  const crowd = quality === 'CROWD';
  const history = useLocationHistory(projectId, crowd || variant === 'card');

  if (!acceptsLocationProposals(quality)) return null;

  const flow = open && (
    <LocateFlow
      projectId={projectId}
      projectName={projectName}
      moving={crowd}
      lang={lang}
      onLangChange={setLang}
      onClose={() => setOpen(false)}
    />
  );

  if (crowd) {
    const fixes = history.data?.fixes ?? [];
    const photos = fixes.find((f) => !f.supersededAt)?.photos ?? [];
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="size-4 shrink-0 text-ok" aria-hidden="true" />
          {crowdFix ? t.confirmedBy(crowdFix.people, formatDate(crowdFix.createdAt, lang)) : t.placedByVisitors}
        </span>
        <button type="button" onClick={() => setPhotosOpen(true)} className="min-h-10 font-semibold text-accent hover:underline">
          {t.seePhotos}
        </button>
        <button type="button" onClick={() => setOpen(true)} className="min-h-10 font-semibold text-accent hover:underline">
          {t.wrongPin}
        </button>
        <Sheet open={photosOpen} onClose={() => setPhotosOpen(false)} title={t.photosSheetTitle} description={projectName}>
          {photos.length === 0 ? (
            <p className="text-sm text-ink-muted">{t.photosSheetEmpty}</p>
          ) : (
            <ul className="grid grid-cols-2 gap-3">
              {photos.map((src, i) => (
                <li key={src} className="overflow-hidden rounded-lg border border-line bg-sunken">
                  {/* eslint-disable-next-line @next/next/no-img-element -- same-origin API image, EXIF-free */}
                  <img src={src} alt={t.photoAlt(i + 1)} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                </li>
              ))}
            </ul>
          )}
          {fixes
            .filter((f) => f.supersededAt)
            .map((f) => (
              <p key={f.id} className="mt-3 text-xs text-ink-muted">
                {t.earlierFix(f.people, formatDate(f.createdAt, lang))}
              </p>
            ))}
        </Sheet>
        {flow}
      </div>
    );
  }

  if (variant === 'inline') {
    return (
      <>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="press inline-flex min-h-11 items-center gap-2 rounded-lg border border-line-strong bg-surface px-4 text-sm font-semibold text-ink hover:bg-sunken"
        >
          <MapPinned className="size-4 text-accent" aria-hidden="true" /> {t.cardTitle}
        </button>
        {flow}
      </>
    );
  }

  const visitors = history.data?.visitors ?? 0;
  return (
    <section aria-labelledby="locate-card-title" className="rounded-xl border border-accent/25 bg-accent-50 p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <MapPinned className="mt-0.5 size-6 shrink-0 text-accent" aria-hidden="true" />
          <div>
            <h2 id="locate-card-title" className="text-base font-bold text-ink">
              {t.cardTitle}
            </h2>
            <p className="mt-1 text-sm text-ink-muted">{t.cardBody}</p>
            {visitors > 0 && <p className="mt-1.5 text-sm font-semibold text-ink">{t.cardVisitors(visitors)}</p>}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="press inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-accent px-5 text-sm font-semibold text-on-fill hover:bg-accent-hover"
        >
          {t.cardButton}
        </button>
      </div>
      {flow}
    </section>
  );
}
