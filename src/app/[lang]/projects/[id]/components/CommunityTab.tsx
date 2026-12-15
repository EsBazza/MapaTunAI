'use client';

import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  ClipboardCheck,
  Eye,
  Loader2,
  MapPin,
  MapPinOff,
  MessageSquare,
  ShieldCheck,
  Star,
  Users,
} from 'lucide-react';
import type { SummaryLang } from '@/lib/ai-summary';
import { formatDate } from '@/lib/format';
import { ISSUE_LABELS, type DistanceBand, type IssueType } from '@/lib/reports/constants';
import type { PublicReport } from '@/lib/reports/public';
import type { ProjectDetailData } from '@/hooks/use-projects';
import { useProjectReports, useSummaryLang } from '@/hooks/use-reports';
import ReportFlow, { type ReportFlowMode } from '@/components/report-flow/ReportFlow';
import { Stagger, StaggerItem } from '@/components/motion';
import LangToggle from './LangToggle';
import LocateCard from '@/components/locate-flow/LocateCard';

const T = {
  en: {
    ctaTitle: 'Have you seen this project in person?',
    ctaBody: 'Send photos and tell your community what you saw. Only people who verify their phone number and are within 15 km can post.',
    ctaButton: 'Send a report',
    ctaFirst: 'Send the first report',
    locationOff: "Reports are off because we don't have this project's exact location yet.",
    problems: 'Problems reported',
    checks: 'Project checks',
    noRating: 'No ratings yet',
    ratingOf: (n: number, count: number) => `${n.toFixed(1)} average from ${count} ${count === 1 ? 'check' : 'checks'}`,
    seenVsReported: 'What people saw vs. what DPWH reports',
    dpwhSays: 'DPWH says done',
    citizensSay: 'Citizens say done',
    noData: 'No estimates yet',
    gapWarning: 'People who visited say much less work is done than DPWH reports.',
    feed: (n: number) => `Citizen reports (${n})`,
    emptyTitle: 'No citizen reports yet',
    emptyBody: 'If you live or work near this project, take a photo of the site and tell people what you see.',
    loadError: 'Reports could not be loaded.',
    retry: 'Try again',
    showMore: 'Show more reports',
    problem: 'Problem',
    check: 'Project check',
    followUp: 'Follow-up',
    verified: 'Verified reporter',
    legacy: 'Earlier report',
    workersYes: 'Workers seen',
    workersNo: 'No workers seen',
    looksDone: (n: number) => `Looks ${n}% done`,
    sawToo: 'I saw this too',
    youSaw: 'You saw this too',
    witnesses: (n: number) => (n === 1 ? '1 person saw this too' : `${n} people saw this too`),
    photoAlt: (i: number) => `Photo ${i} from the project site`,
    severity: { low: 'Minor', medium: 'Moderate', high: 'Serious', critical: 'Urgent' } as Record<string, string>,
    distance: { under_1km: 'Within 1 km', '1_to_5km': '1–5 km away', '5_to_15km': '5–15 km away' } as Record<DistanceBand, string>,
  },
  fil: {
    ctaTitle: 'Nakita mo na ba ang proyektong ito?',
    ctaBody: 'Magpadala ng litrato at sabihin sa komunidad ang nakita mo. Ang mga nag-verify ng numero at nasa loob ng 15 km lang ang puwedeng mag-post.',
    ctaButton: 'Magpadala ng report',
    ctaFirst: 'Ipadala ang unang report',
    locationOff: 'Naka-off ang mga report dahil wala pa kaming eksaktong lokasyon ng proyektong ito.',
    problems: 'Mga naiulat na problema',
    checks: 'Mga pagsusuri',
    noRating: 'Wala pang rating',
    ratingOf: (n: number, count: number) => `${n.toFixed(1)} na average mula sa ${count} pagsusuri`,
    seenVsReported: 'Ang nakita ng tao kumpara sa ulat ng DPWH',
    dpwhSays: 'Ayon sa DPWH, tapos na',
    citizensSay: 'Ayon sa mamamayan, tapos na',
    noData: 'Wala pang tantiya',
    gapWarning: 'Sabi ng mga bumisita, mas kaunti ang natapos kaysa sa ulat ng DPWH.',
    feed: (n: number) => `Mga report ng mamamayan (${n})`,
    emptyTitle: 'Wala pang report',
    emptyBody: 'Kung nakatira o nagtatrabaho ka malapit sa proyektong ito, kunan ng litrato ang site at sabihin ang nakikita mo.',
    loadError: 'Hindi ma-load ang mga report.',
    retry: 'Subukan ulit',
    showMore: 'Ipakita ang iba pa',
    problem: 'Problema',
    check: 'Pagsusuri',
    followUp: 'Follow-up',
    verified: 'Verified na nag-report',
    legacy: 'Lumang report',
    workersYes: 'May trabahador',
    workersNo: 'Walang trabahador',
    looksDone: (n: number) => `Mukhang ${n}% na tapos`,
    sawToo: 'Nakita ko rin ito',
    youSaw: 'Nakita mo rin ito',
    witnesses: (n: number) => `${n} ang nakakita rin nito`,
    photoAlt: (i: number) => `Litrato ${i} mula sa site ng proyekto`,
    severity: { low: 'Maliit', medium: 'Katamtaman', high: 'Seryoso', critical: 'Kagyat' } as Record<string, string>,
    distance: { under_1km: 'Sa loob ng 1 km', '1_to_5km': '1–5 km ang layo', '5_to_15km': '5–15 km ang layo' } as Record<DistanceBand, string>,
  },
} as const;

const SEVERITY_CLASS: Record<string, string> = {
  low: 'bg-sunken text-ink-muted border-line',
  medium: 'bg-amber-50 text-amber-ink border-amber-200',
  high: 'bg-orange-50 text-orange-800 border-orange-200',
  critical: 'bg-signal-50 text-signal border-signal/30',
};

interface CommunityTabProps {
  project: ProjectDetailData;
  /** Goes up by one each time the page's "Report what you see" button is pressed. */
  reportRequest?: number;
}

export default function CommunityTab({ project, reportRequest = 0 }: CommunityTabProps) {
  const [lang, setLang] = useSummaryLang();
  const t = T[lang];
  const { reports, summary, isLoading, isError, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = useProjectReports(project.id);
  const [flow, setFlow] = useState<ReportFlowMode | null>(null);
  const [confirmed, setConfirmed] = useState<Record<string, number>>({});

  const locationConfirmed = project.location?.exactPin ?? false;

  // A new request from the page header opens the report (when the site is placed; otherwise
  // the tab shows how to help place it). Adjusting state during render, not in an effect.
  const [handledRequest, setHandledRequest] = useState(reportRequest);
  if (reportRequest !== handledRequest) {
    setHandledRequest(reportRequest);
    if (locationConfirmed) setFlow({ type: 'report' });
  }
  const total = summary?.total ?? 0;
  const citizenProgress = summary?.avgProgress ?? null;
  const gap = citizenProgress !== null && project.progress - citizenProgress >= 25;

  const reportButton = (label: string) => (
    <button
      type="button"
      onClick={() => setFlow({ type: 'report' })}
      disabled={!locationConfirmed}
      className="press inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-accent px-5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-accent"
    >
      <Camera className="h-4 w-4" aria-hidden="true" />
      {label}
    </button>
  );

  return (
    <div className="space-y-6">
      {/* Call to action */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-amber-soft bg-people-50 p-6 sm:flex-row sm:items-center sm:p-7">
        <div className="flex items-start gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-surface text-people-ink">
            <Camera className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-base font-bold tracking-tight text-people-ink">{t.ctaTitle}</h3>
            <p className="mt-0.5 text-sm text-ink-muted">{t.ctaBody}</p>
            {!locationConfirmed && (
              <>
                <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-amber-ink">
                  <MapPinOff className="h-3.5 w-3.5" aria-hidden="true" /> {t.locationOff}
                </p>
                <div className="mt-3">
                  <LocateCard
                    projectId={project.id}
                    projectName={project.name}
                    quality={project.location?.quality ?? 'UNKNOWN'}
                    variant="inline"
                  />
                </div>
              </>
            )}
          </div>
        </div>
        <div className="flex flex-col items-stretch gap-2 sm:items-end">
          {reportButton(t.ctaButton)}
          <LangToggle lang={lang} onChange={setLang} />
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="space-y-4 rounded-xl border border-line bg-surface p-6 sm:p-7">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-ink">
                <AlertTriangle className="h-4 w-4 text-signal" aria-hidden="true" /> {t.problems}
              </div>
              <p className="tabular mt-2 text-3xl font-bold text-ink">{summary?.problems ?? 0}</p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-ink">
                <ClipboardCheck className="h-4 w-4 text-accent" aria-hidden="true" /> {t.checks}
              </div>
              <p className="tabular mt-2 text-3xl font-bold text-ink">{summary?.checks ?? 0}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 border-t border-line pt-4 text-sm text-ink-muted">
            <div className="flex items-center gap-0.5" aria-hidden="true">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star key={s} className={`h-4 w-4 ${summary?.avgRating && s <= Math.round(summary.avgRating) ? 'fill-amber text-amber' : 'text-line'}`} />
              ))}
            </div>
            <span>{summary?.avgRating != null ? t.ratingOf(summary.avgRating, summary.checks) : t.noRating}</span>
          </div>
        </div>

        <div className="flex flex-col justify-between space-y-4 rounded-xl border border-line bg-surface p-6 sm:p-7">
          <div>
            <div className="mb-4 flex items-center gap-2 text-sm font-bold text-ink">
              <Users className="h-5 w-5 text-accent" aria-hidden="true" /> {t.seenVsReported}
            </div>
            <div className="space-y-4">
              <Bar label={t.dpwhSays} value={project.progress} tone="bg-navy" />
              <Bar label={t.citizensSay} value={citizenProgress} tone="bg-emerald-500" empty={t.noData} />
            </div>
          </div>
          {gap && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs font-medium text-amber-ink">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.gapWarning}</span>
            </div>
          )}
        </div>
      </div>

      {/* Feed */}
      <section className="space-y-4" aria-labelledby="reports-heading">
        <h3 id="reports-heading" className="text-sm font-bold text-people-ink">
          {t.feed(total)}
        </h3>

        {isLoading ? (
          <div className="space-y-4" aria-busy="true">
            {[0, 1].map((i) => (
              <div key={i} className="h-40 animate-pulse rounded-xl border border-line bg-surface" />
            ))}
          </div>
        ) : isError ? (
          <div className="rounded-xl border border-line bg-surface p-6 text-center text-sm text-ink-muted">
            <p>{t.loadError}</p>
            <button type="button" onClick={() => refetch()} className="mt-2 min-h-11 font-semibold text-accent hover:underline">
              {t.retry}
            </button>
          </div>
        ) : reports.length > 0 ? (
          <>
            <Stagger className="space-y-4">
              {reports.map((r) => (
                <StaggerItem key={r.id}>
                  <ReportCard
                    report={r}
                    lang={lang}
                    extraWitnesses={confirmed[r.id]}
                    onSawToo={locationConfirmed ? () => setFlow({ type: 'corroborate', reportId: r.id }) : undefined}
                  />
                </StaggerItem>
              ))}
            </Stagger>
            {hasNextPage && (
              <button
                type="button"
                onClick={() => fetchNextPage()}
                disabled={isFetchingNextPage}
                className="press mx-auto flex min-h-11 items-center gap-2 rounded-lg border border-line-strong bg-surface px-5 text-sm font-semibold text-ink hover:bg-sunken"
              >
                {isFetchingNextPage && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {t.showMore}
              </button>
            )}
          </>
        ) : (
          <div className="space-y-2 rounded-xl border border-dashed border-line bg-surface p-12 text-center">
            <MessageSquare className="mx-auto mb-2 h-10 w-10 text-line" aria-hidden="true" />
            <p className="text-base font-bold text-ink">{t.emptyTitle}</p>
            <p className="mx-auto mb-4 max-w-sm text-sm text-ink-muted">{t.emptyBody}</p>
            <div className="flex justify-center">{reportButton(t.ctaFirst)}</div>
          </div>
        )}
      </section>

      {flow && (
        <ReportFlow
          projectId={project.id}
          projectName={project.name}
          projectLat={project.gpsLat}
          projectLng={project.gpsLng}
          exactPin={locationConfirmed}
          mode={flow}
          lang={lang}
          onLangChange={setLang}
          onClose={() => setFlow(null)}
          onDone={({ witnesses }) => {
            if (flow.type === 'corroborate' && typeof witnesses === 'number') {
              setConfirmed((prev) => ({ ...prev, [flow.reportId]: witnesses }));
            }
          }}
        />
      )}
    </div>
  );
}

function Bar({ label, value, tone, empty }: { label: string; value: number | null; tone: string; empty?: string }) {
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-xs font-bold">
        <span className="text-ink-muted">{label}</span>
        <span className="tabular text-ink">{value !== null ? `${Math.round(value)}%` : empty}</span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-sunken">
        <div className={`h-full rounded-full ${tone} transition-all duration-500`} style={{ width: `${Math.min(100, value ?? 0)}%` }} />
      </div>
    </div>
  );
}

function ReportCard({
  report: r,
  lang,
  extraWitnesses,
  onSawToo,
}: {
  report: PublicReport;
  lang: SummaryLang;
  /** Witness count returned after this visitor confirmed the report. */
  extraWitnesses?: number;
  onSawToo?: () => void;
}) {
  const t = T[lang];
  const witnesses = extraWitnesses ?? r.witnesses;
  const youConfirmed = extraWitnesses !== undefined;

  return (
    <article className="space-y-3 rounded-xl border border-line bg-surface p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {r.kind === 'PROBLEM' ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-signal-50 px-2.5 py-0.5 text-xs font-bold text-signal">
              <AlertTriangle className="h-3 w-3" aria-hidden="true" /> {t.problem}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-accent-50 px-2.5 py-0.5 text-xs font-bold text-accent">
              <ClipboardCheck className="h-3 w-3" aria-hidden="true" /> {t.check}
            </span>
          )}
          {r.severity && (
            <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${SEVERITY_CLASS[r.severity] ?? SEVERITY_CLASS.low}`}>
              {t.severity[r.severity] ?? r.severity}
            </span>
          )}
          {r.rating !== null && (
            <span className="inline-flex items-center gap-0.5" aria-label={`${r.rating}/5`}>
              {[1, 2, 3, 4, 5].map((s) => (
                <Star key={s} className={`h-4 w-4 ${s <= r.rating! ? 'fill-amber text-amber' : 'text-line'}`} aria-hidden="true" />
              ))}
            </span>
          )}
          {r.previousReportId && (
            <span className="rounded-full border border-line px-2.5 py-0.5 text-xs font-semibold text-ink-muted">{t.followUp}</span>
          )}
        </div>
        <time dateTime={r.createdAt} className="text-xs text-ink-subtle">
          {formatDate(r.createdAt, lang)}
        </time>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> {r.verified ? t.verified : t.legacy}
        </span>
        {r.distance && (
          <span className="inline-flex items-center gap-1 text-ink-muted">
            <MapPin className="h-3.5 w-3.5 text-accent" aria-hidden="true" /> {t.distance[r.distance]}
          </span>
        )}
        {r.workersSeen !== null && (
          <span className={r.workersSeen ? 'text-emerald-800' : 'text-signal'}>{r.workersSeen ? t.workersYes : t.workersNo}</span>
        )}
        {r.progressEstimate !== null && <span className="tabular text-ink-muted">{t.looksDone(r.progressEstimate)}</span>}
      </div>

      {r.issueTypes.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {r.issueTypes.map((i) => (
            <li key={i} className="rounded-full bg-sunken px-2.5 py-0.5 text-xs font-medium text-ink">
              {ISSUE_LABELS[i as IssueType]?.[lang] ?? i}
            </li>
          ))}
        </ul>
      )}

      {r.comment && <p className="whitespace-pre-line break-words text-sm leading-relaxed text-ink">{r.comment}</p>}

      {r.photos.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {r.photos.map((p, i) => (
            <a
              key={p.url}
              href={p.url}
              target="_blank"
              rel="noopener noreferrer"
              className="block overflow-hidden rounded-xl border border-line transition-colors hover:border-accent"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={p.url}
                alt={t.photoAlt(i + 1)}
                width={p.width}
                height={p.height}
                loading="lazy"
                decoding="async"
                className="aspect-[4/3] h-auto w-full object-cover"
              />
            </a>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs">
        <span className="inline-flex items-center gap-1 text-ink-muted">
          <Eye className="h-3.5 w-3.5" aria-hidden="true" /> {t.witnesses(witnesses)}
        </span>
        {onSawToo && (
          <button
            type="button"
            onClick={onSawToo}
            disabled={youConfirmed}
            className={`press inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors ${
              youConfirmed ? 'cursor-default border-accent-200 bg-accent-50 text-accent' : 'border-line-strong bg-surface text-ink hover:bg-sunken'
            }`}
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            {youConfirmed ? t.youSaw : t.sawToo}
          </button>
        )}
      </div>
    </article>
  );
}
