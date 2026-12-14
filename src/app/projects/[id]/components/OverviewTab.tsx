'use client';

import { useState } from 'react';
import { useSummaryLang } from '@/hooks/use-reports';
import type { ProjectDetailData } from '@/hooks/use-projects';
import type { SummaryLang } from '@/lib/ai-summary';
import AiSummaryCard from './AiSummaryCard';
import MoneyVsWork from './MoneyVsWork';
import SatelliteCompare from './SatelliteCompare';
import dynamic from 'next/dynamic';

// Uses mapbox-gl; load it only when someone opens the year-by-year view.
const SatelliteTimeline = dynamic(() => import('./SatelliteTimeline'), {
  ssr: false,
  loading: () => <div className="h-[30rem] rounded-xl border border-line bg-surface sm:h-[36rem]" aria-busy="true" />,
});

interface OverviewTabProps {
  project: ProjectDetailData;
  /** Average "looks N% done" from published citizen reports, or null. */
  citizenProgress: number | null;
}

export default function OverviewTab({ project, citizenProgress }: OverviewTabProps) {
  // One language choice for every written explanation, shared with the Citizen reports tab.
  const [lang, chooseLang] = useSummaryLang();

  const [satView, setSatView] = useState<SatView>('compare');
  const exactPin = project.location?.exactPin ?? false;


  return (
    <div className="space-y-6">
      <AiSummaryCard projectId={project.id} lang={lang} onLangChange={chooseLang} />
      <MoneyVsWork
        budgetPHP={project.budgetPHP}
        amountPaid={project.amountPaid}
        progress={project.progress}
        citizenProgress={citizenProgress}
      />
      <div className="space-y-3">
        {/* Without an exact pin the year-by-year map would show the wrong place; the
            compare card explains why there is no photo. */}
        {exactPin && <SatelliteViewToggle view={satView} onChange={setSatView} lang={lang} />}
        {/* Only one satellite view at a time; the year-by-year map is created only when chosen. */}
        <div id="satellite-view" role={exactPin ? 'tabpanel' : undefined} aria-labelledby={exactPin ? `sat-tab-${satView}` : undefined}>
          {satView === 'compare' || !exactPin ? (
            <SatelliteCompare
              projectId={project.id}
              // Without an exact pin the coordinates are a placeholder: no photos, just the explanation.
              lat={exactPin ? project.gpsLat : 0}
              lng={exactPin ? project.gpsLng : 0}
              startDate={project.startDate}
              lang={lang}
            />
          ) : (
            <SatelliteTimeline lat={project.gpsLat} lng={project.gpsLng} startDate={project.startDate} />
          )}
        </div>
      </div>
    </div>
  );
}

type SatView = 'compare' | 'years';

const SAT_VIEW_LABELS: Record<SummaryLang, Record<SatView, string>> = {
  en: { compare: 'Before & after', years: 'Every year' },
  fil: { compare: 'Bago at pagkatapos', years: 'Bawat taon' },
};

function SatelliteViewToggle({
  view,
  onChange,
  lang,
}: {
  view: SatView;
  onChange: (v: SatView) => void;
  lang: SummaryLang;
}) {
  const views: SatView[] = ['compare', 'years'];
  return (
    <div
      role="tablist"
      aria-label={lang === 'fil' ? 'Paraan ng pagtingin sa satellite' : 'Satellite view'}
      className="inline-flex rounded-full border border-line bg-surface p-1"
      onKeyDown={(e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        const next = view === 'compare' ? 'years' : 'compare';
        onChange(next);
        document.getElementById(`sat-tab-${next}`)?.focus();
      }}
    >
      {views.map((v) => {
        const active = view === v;
        return (
          <button
            key={v}
            id={`sat-tab-${v}`}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls="satellite-view"
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(v)}
            className={`press inline-flex min-h-10 items-center rounded-full px-4 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
              active ? 'bg-ink text-white' : 'text-ink-muted hover:text-ink'
            }`}
          >
            {SAT_VIEW_LABELS[lang][v]}
          </button>
        );
      })}
    </div>
  );
}
