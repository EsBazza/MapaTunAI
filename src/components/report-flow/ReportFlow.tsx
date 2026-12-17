'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Loader2, MapPin, MapPinOff, X } from 'lucide-react';
import type { SummaryLang } from '@/lib/ai-summary';
import { calculateHaversineDistance, MAX_REVIEW_RADIUS_KM } from '@/lib/geo';
import { reporterStatusKey, reportsKey, useReporterStatus } from '@/hooks/use-reports';
import LangToggle from '@/app/[lang]/projects/[id]/components/LangToggle';
import { REPORT_FLOW_STRINGS } from './strings';
import { postJson, useDialog, useGeolocation } from './hooks';
import VerifyStep from './VerifyStep';
import DetailsStep, { detailsComplete, type ReportDetails } from './DetailsStep';
import PhotosStep, { useFreePhotoPreviews, type PhotoItem } from './PhotosStep';

type Step = 'location' | 'verify' | 'details' | 'photos' | 'done';

export type ReportFlowMode = { type: 'report' } | { type: 'corroborate'; reportId: string };

interface ReportFlowProps {
  projectId: string;
  projectName: string;
  projectLat: number;
  projectLng: number;
  /** The coordinates are a real pin (project.location.exactPin); otherwise reports are off. */
  exactPin: boolean;
  mode: ReportFlowMode;
  lang: SummaryLang;
  onLangChange: (lang: SummaryLang) => void;
  onClose: () => void;
  /** Called after a successful report or confirmation. */
  onDone?: (result: { witnesses?: number }) => void;
}

const EMPTY_DETAILS: ReportDetails = {
  kind: 'PROBLEM',
  issueTypes: [],
  rating: null,
  progressEstimate: null,
  workersSeen: null,
  comment: '',
};

// A report someone started and closed comes back when they open the form again
// (their choices and words; photos can't be kept on the device).
const draftKey = (projectId: string) => `mapatunai:report-draft:${projectId}`;
function readDraft(projectId: string): ReportDetails | null {
  try {
    const raw = localStorage.getItem(draftKey(projectId));
    if (!raw) return null;
    const d = JSON.parse(raw) as Partial<ReportDetails>;
    if (d.kind !== 'PROBLEM' && d.kind !== 'CHECK') return null;
    return { ...EMPTY_DETAILS, ...d };
  } catch {
    return null;
  }
}
function writeDraft(projectId: string, d: ReportDetails | null) {
  try {
    if (d) localStorage.setItem(draftKey(projectId), JSON.stringify(d));
    else localStorage.removeItem(draftKey(projectId));
  } catch {
    // Private mode or storage full: no draft, nothing else breaks.
  }
}
const isEmpty = (d: ReportDetails) =>
  d.issueTypes.length === 0 && d.rating === null && d.progressEstimate === null && d.workersSeen === null && d.comment.trim() === '';

export default function ReportFlow({
  projectId,
  projectName,
  projectLat,
  projectLng,
  exactPin,
  mode,
  lang,
  onLangChange,
  onClose,
  onDone,
}: ReportFlowProps) {
  const t = REPORT_FLOW_STRINGS[lang];
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialog(dialogRef, onClose);

  const qc = useQueryClient();
  const status = useReporterStatus();
  const [verifiedId, setVerifiedId] = useState<string | null>(null);
  const reporterId = verifiedId ?? (status.data?.verified ? status.data.reporterId ?? null : null);

  const geo = useGeolocation();
  const [step, setStep] = useState<Step>('location');
  const isReport = mode.type === 'report';
  const [restored, setRestored] = useState(() => (isReport ? readDraft(projectId) : null));
  const [details, setDetails] = useState<ReportDetails>(() => restored ?? EMPTY_DETAILS);
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  useFreePhotoPreviews(photos);
  // Verified on the last step: send the report as soon as the photos are up.
  const [sendWhenReady, setSendWhenReady] = useState(false);

  useEffect(() => {
    if (isReport && step !== 'done') writeDraft(projectId, isEmpty(details) ? null : details);
  }, [isReport, projectId, details, step]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const placeholder = !exactPin;
  const distanceKm = geo.state.status === 'ok' ? calculateHaversineDistance(geo.state.lat, geo.state.lng, projectLat, projectLng) : null;
  const near = distanceKm !== null && distanceKm <= MAX_REVIEW_RADIUS_KM;

  // A report: where you are, what you saw, photos, and the phone check last (once verified, it's skipped).
  // A confirmation: where you are, then the phone check.
  const [verifiedAtStart, setVerifiedAtStart] = useState<boolean | null>(null);
  if (verifiedAtStart === null && !status.isLoading) setVerifiedAtStart(!!reporterId);
  const steps: Step[] = useMemo(
    () =>
      isReport
        ? verifiedAtStart
          ? ['location', 'details', 'photos']
          : ['location', 'details', 'photos', 'verify']
        : ['location', 'verify'],
    [isReport, verifiedAtStart]
  );
  const stepIndex = Math.max(0, steps.indexOf(step));

  const photosReady = photos.length > 0 && photos.every((p) => p.status === 'done');

  const go = (next: Step) => {
    setError(null);
    setStep(next);
    dialogRef.current?.querySelector('[data-scroll]')?.scrollTo({ top: 0 });
  };

  const afterVerified = (id?: string) => {
    if (id) setVerifiedId(id);
    if (isReport) {
      // The report is ready: back to the photos while they upload, then it sends itself.
      setSendWhenReady(true);
      return go('photos');
    }
    // A confirmation has no more steps: send it from the location step, where its errors show.
    go('location');
    void confirmSighting();
  };

  const submitReport = async () => {
    setSendWhenReady(false);
    if (geo.state.status !== 'ok') return go('location');
    setBusy(true);
    setError(null);
    const res = await postJson<{ id?: string }>('/api/reports', {
      projectId,
      ...details,
      comment: details.comment.trim(),
      userLat: geo.state.lat,
      userLng: geo.state.lng,
      photos: photos.map((p) => p.pathname),
    });
    setBusy(false);
    if (res.ok) {
      writeDraft(projectId, null);
      qc.invalidateQueries({ queryKey: reportsKey(projectId) });
      onDone?.({});
      return go('done');
    }
    if (res.status === 401) {
      setVerifiedId(null);
      qc.invalidateQueries({ queryKey: reporterStatusKey });
      go('verify');
    }
    if (res.data.reason === 'too_far') go('location');
    setError(res.data.error ?? (res.status === 0 ? t.networkError : t.genericError));
  };

  const confirmSighting = async () => {
    if (mode.type !== 'corroborate' || geo.state.status !== 'ok') return;
    setBusy(true);
    setError(null);
    const res = await postJson<{ witnesses?: number }>(`/api/reports/${encodeURIComponent(mode.reportId)}/corroborate`, {
      userLat: geo.state.lat,
      userLng: geo.state.lng,
    });
    setBusy(false);
    if (res.ok) {
      qc.invalidateQueries({ queryKey: reportsKey(projectId) });
      onDone?.({ witnesses: res.data.witnesses });
      return go('done');
    }
    if (res.status === 401) {
      setVerifiedId(null);
      qc.invalidateQueries({ queryKey: reporterStatusKey });
      go('verify');
    }
    setError(res.data.error ?? (res.status === 0 ? t.networkError : t.genericError));
  };

  const nextFromLocation = () => {
    if (isReport) return go('details');
    if (reporterId) afterVerified();
    else go('verify');
  };

  useEffect(() => {
    if (!(sendWhenReady && step === 'photos' && photosReady && reporterId && !busy)) return;
    const id = setTimeout(() => void submitReport(), 0);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- submitReport reads the latest state
  }, [sendWhenReady, step, photosReady, reporterId, busy]);

  // On the photo step: verified people send from here; everyone else goes on to the phone check.
  const sendsFromPhotos = !!reporterId;
  const primaryLabel =
    step === 'location'
      ? isReport
        ? t.next
        : t.confirmSubmit
      : step === 'details'
        ? t.next
        : busy || sendWhenReady
          ? t.submitting
          : sendsFromPhotos
            ? t.submit
            : t.next;
  const primaryDisabled =
    step === 'location'
      ? !near || status.isLoading || busy
      : step === 'details'
        ? !detailsComplete(details)
        : busy || sendWhenReady || (sendsFromPhotos ? !photosReady : photos.length === 0);
  const hasPrimary = step === 'location' || step === 'details' || step === 'photos';
  const onPrimary = () => {
    if (step === 'location') nextFromLocation();
    else if (step === 'details') go('photos');
    else if (step === 'photos') {
      if (sendsFromPhotos) void submitReport();
      else go('verify');
    }
  };

  const back =
    step === 'details' ? 'location' : step === 'photos' && !sendWhenReady ? 'details' : step === 'verify' ? (isReport ? 'photos' : 'location') : null;

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-scrim/40 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="rf-title"
        tabIndex={-1}
        // Phones: the whole screen, so the keyboard never hides the action bar. Larger screens: a dialog.
        className="flex h-dvh w-full max-w-lg flex-col overflow-hidden bg-surface pt-[env(safe-area-inset-top)] sm:h-auto sm:max-h-[90dvh] sm:rounded-xl sm:pt-0 sm:shadow-[var(--shadow-float)]"
      >
        {/* Header */}
        <div className="border-b border-line px-5 pb-3 pt-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id="rf-title" className="text-sm font-semibold text-ink-muted">
                {isReport ? t.title : t.confirmTitle}
              </h2>
              <p className="line-clamp-1 text-base font-bold text-ink">{projectName}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.close}
              className="press -mr-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-ink-subtle hover:bg-sunken hover:text-ink"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          {step !== 'done' && (
            <div className="mt-3 flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                {/* Said in words too: a bar of segments alone doesn't tell everyone where they are. */}
                <p className="tabular text-xs font-semibold text-ink-muted">{t.stepOf(stepIndex + 1, steps.length)}</p>
                <div className="mt-1 flex items-center gap-1.5" aria-hidden="true">
                  {steps.map((s, i) => (
                    <span key={s} className={`h-1.5 flex-1 rounded-full ${i <= stepIndex ? 'bg-accent' : 'bg-sunken'}`} />
                  ))}
                </div>
              </div>
              <LangToggle lang={lang} onChange={onLangChange} />
            </div>
          )}
        </div>

        {/* Body */}
        <div data-scroll className="flex-1 overflow-y-auto overscroll-contain px-5 py-5">
          {step === 'location' &&
            (placeholder ? (
              <div className="space-y-2 rounded-xl border border-amber/40 bg-amber-50 p-4">
                <MapPinOff className="h-6 w-6 text-amber-ink" aria-hidden="true" />
                <h3 className="font-bold text-ink">{t.locUnconfirmedTitle}</h3>
                <p className="text-sm text-ink-muted">{t.locUnconfirmedBody}</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-bold text-ink">{t.locTitle}</h3>
                  <p className="mt-1 text-sm text-ink-muted">{t.locBody}</p>
                </div>
                {geo.state.status === 'idle' && (
                  <button
                    type="button"
                    onClick={geo.request}
                    className="press inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent px-5 text-sm font-semibold text-on-fill hover:bg-accent-hover"
                  >
                    <MapPin className="h-4 w-4" aria-hidden="true" /> {t.locButton}
                  </button>
                )}
                {geo.state.status === 'locating' && (
                  <p className="flex items-center gap-2 rounded-xl bg-sunken p-3 text-sm text-ink-muted" role="status">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> {t.locChecking}
                  </p>
                )}
                {distanceKm !== null && (
                  <div
                    role="status"
                    className={`rounded-xl border p-3 text-sm font-medium ${
                      near ? 'border-ok/30 bg-ok-50 text-ok' : 'border-signal/30 bg-signal-50 text-signal'
                    }`}
                  >
                    {near ? t.locNear(distanceKm.toFixed(1)) : t.locFar(distanceKm.toFixed(1))}
                  </div>
                )}
                {(geo.state.status === 'denied' || geo.state.status === 'unavailable') && (
                  <p role="alert" className="rounded-xl border border-amber/40 bg-amber-50 p-3 text-sm text-ink">
                    {geo.state.status === 'denied' ? t.locDenied : t.locUnavailable}
                  </p>
                )}
                {(geo.state.status === 'denied' || geo.state.status === 'unavailable' || (distanceKm !== null && !near)) && (
                  <button type="button" onClick={geo.request} className="min-h-11 text-sm font-semibold text-accent underline-offset-2 hover:underline">
                    {t.locTryAgain}
                  </button>
                )}
              </div>
            ))}

          {step === 'verify' && <VerifyStep t={t} lang={lang} last={isReport} onVerified={(id) => {
            qc.invalidateQueries({ queryKey: reporterStatusKey });
            afterVerified(id);
          }} />}

          {step === 'details' && restored && (
            <p className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-people-50 px-3 py-2 text-sm text-ink">
              {t.draftRestored}
              <button
                type="button"
                onClick={() => {
                  setRestored(null);
                  setDetails(EMPTY_DETAILS);
                }}
                className="min-h-11 font-semibold text-accent underline-offset-2 hover:underline"
              >
                {t.startOver}
              </button>
            </p>
          )}
          {step === 'details' && <DetailsStep t={t} lang={lang} value={details} onChange={setDetails} />}

          {step === 'photos' && (
            <PhotosStep t={t} projectId={projectId} reporterId={reporterId} photos={photos} setPhotos={setPhotos} onError={setError} />
          )}

          {step === 'done' && (
            <div className="space-y-3 py-6 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-risk-low" aria-hidden="true" />
              <h3 className="text-lg font-bold text-ink">{isReport ? t.doneTitle : t.doneConfirm}</h3>
              {isReport && <p className="mx-auto max-w-sm text-sm text-ink-muted">{t.doneBody}</p>}
            </div>
          )}

          {busy && !isReport && (
            <p className="mt-4 flex items-center gap-2 text-sm text-ink-muted" role="status">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> {t.sending}
            </p>
          )}

          {error && step !== 'verify' && (
            <p role="alert" className="mt-4 rounded-lg border border-signal/20 bg-signal-50 px-3 py-2 text-sm font-medium text-signal">
              {error}
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-line px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {step === 'done' ? (
            <button
              type="button"
              onClick={onClose}
              className="press ml-auto inline-flex min-h-11 items-center rounded-lg bg-accent px-5 text-sm font-semibold text-on-fill hover:bg-accent-hover"
            >
              {t.doneButton}
            </button>
          ) : (
            <>
              {back ? (
                <button type="button" onClick={() => go(back)} className="min-h-11 rounded-lg px-4 text-sm font-semibold text-ink-muted hover:bg-sunken">
                  {t.back}
                </button>
              ) : (
                <span />
              )}
              {hasPrimary && (
                <button
                  type="button"
                  onClick={onPrimary}
                  disabled={primaryDisabled}
                  className="press inline-flex min-h-11 items-center gap-2 rounded-lg bg-accent px-5 text-sm font-semibold text-on-fill transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  {primaryLabel}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
