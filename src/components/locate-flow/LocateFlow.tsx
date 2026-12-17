'use client';

import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Loader2, MapPin, MapPinned, X } from 'lucide-react';
import type { SummaryLang } from '@/lib/ai-summary';
import { MAX_ACCURACY_M, type ProposalRefusal } from '@/lib/location/crowd';
import { reporterStatusKey, useReporterStatus } from '@/hooks/use-reports';
import LangToggle from '@/app/[lang]/projects/[id]/components/LangToggle';
import { postJson, useDialog, useGeolocation } from '@/components/report-flow/hooks';
import { REPORT_FLOW_STRINGS } from '@/components/report-flow/strings';
import VerifyStep from '@/components/report-flow/VerifyStep';
import PhotosStep, { useFreePhotoPreviews, type PhotoItem } from '@/components/report-flow/PhotosStep';
import { locationHistoryKey } from './use-location-history';
import { LOCATE_FLOW_STRINGS } from './strings';

type Step = 'spot' | 'verify' | 'photo' | 'done';
const STEPS: Step[] = ['spot', 'verify', 'photo'];

interface LocateFlowProps {
  projectId: string;
  projectName: string;
  /** The pin was placed by visitors before: this asks to move it. */
  moving: boolean;
  lang: SummaryLang;
  onLangChange: (lang: SummaryLang) => void;
  onClose: () => void;
  /** Called after the spot is saved; fixed is true when the pin moved. */
  onDone?: (result: { fixed: boolean }) => void;
}

interface SubmitResult {
  status?: 'fixed' | 'saved';
  people?: number | null;
  reason?: string | null;
}

/**
 * "Help find this project": a verified visitor at the site sends a precise GPS
 * spot and one photo (src/app/api/projects/[id]/location). Two visitors who
 * agree within 150 m move the pin.
 */
export default function LocateFlow({ projectId, projectName, moving, lang, onLangChange, onClose, onDone }: LocateFlowProps) {
  const t = LOCATE_FLOW_STRINGS[lang];
  const rt = REPORT_FLOW_STRINGS[lang];
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialog(dialogRef, onClose);

  const qc = useQueryClient();
  const status = useReporterStatus();
  const [verifiedId, setVerifiedId] = useState<string | null>(null);
  const reporterId = verifiedId ?? (status.data?.verified ? status.data.reporterId ?? null : null);

  // A fresh reading: a cached one may be from before the visitor reached the site.
  const geo = useGeolocation({ maxAgeMs: 0 });
  const [step, setStep] = useState<Step>('spot');
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  useFreePhotoPreviews(photos);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);

  const accuracy = geo.state.status === 'ok' ? Math.max(1, Math.round(geo.state.accuracy)) : null;
  const precise = accuracy !== null && accuracy <= MAX_ACCURACY_M;
  const photoReady = photos.length === 1 && photos[0].status === 'done';
  const stepIndex = Math.max(0, STEPS.indexOf(step));

  const go = (next: Step) => {
    setError(null);
    setStep(next);
    dialogRef.current?.querySelector('[data-scroll]')?.scrollTo({ top: 0 });
  };

  const submit = async () => {
    if (geo.state.status !== 'ok' || !photos[0]?.pathname) return go('spot');
    setBusy(true);
    setError(null);
    const res = await postJson<SubmitResult>(`/api/projects/${encodeURIComponent(projectId)}/location`, {
      userLat: geo.state.lat,
      userLng: geo.state.lng,
      accuracyM: geo.state.accuracy,
      photo: photos[0].pathname,
    });
    setBusy(false);
    if (res.ok) {
      setResult(res.data);
      const fixed = res.data.status === 'fixed';
      qc.invalidateQueries({ queryKey: locationHistoryKey(projectId) });
      if (fixed) qc.invalidateQueries({ queryKey: ['project', projectId] });
      onDone?.({ fixed });
      return go('done');
    }
    if (res.status === 401) {
      setVerifiedId(null);
      qc.invalidateQueries({ queryKey: reporterStatusKey });
      return go('verify');
    }
    const reason = res.data.reason as ProposalRefusal | undefined;
    if (reason === 'inaccurate' || reason === 'outside_area') go('spot');
    setError(
      (reason && t.refusals[reason]) ?? res.data.error ?? (res.status === 0 ? t.networkError : t.genericError)
    );
  };

  const onPrimary = () => {
    if (step === 'spot') go(reporterId ? 'photo' : 'verify');
    else if (step === 'photo') void submit();
  };
  const primaryLabel = step === 'spot' ? t.next : busy ? t.submitting : t.submit;
  const primaryDisabled = step === 'spot' ? !precise || status.isLoading : !photoReady || busy;
  const back = step === 'verify' || step === 'photo' ? 'spot' : null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-scrim/40 sm:items-center sm:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="lf-title"
        tabIndex={-1}
        className="flex h-dvh w-full max-w-lg flex-col overflow-hidden bg-surface pt-[env(safe-area-inset-top)] sm:h-auto sm:max-h-[90dvh] sm:rounded-xl sm:pt-0 sm:shadow-[var(--shadow-float)]"
      >
        <div className="border-b border-line px-5 pb-3 pt-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id="lf-title" className="text-sm font-semibold text-ink-muted">
                {moving ? t.titleMove : t.title}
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
              <div className="flex flex-1 items-center gap-1.5" aria-label={t.stepOf(stepIndex + 1, STEPS.length)}>
                {STEPS.map((s, i) => (
                  <span key={s} className={`h-1.5 flex-1 rounded-full ${i <= stepIndex ? 'bg-accent' : 'bg-sunken'}`} />
                ))}
              </div>
              <LangToggle lang={lang} onChange={onLangChange} />
            </div>
          )}
        </div>

        <div data-scroll className="flex-1 overflow-y-auto overscroll-contain px-5 py-5">
          {step === 'spot' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-bold text-ink">{t.spotTitle}</h3>
                <p className="mt-1 text-sm text-ink-muted">{t.spotBody}</p>
              </div>
              {geo.state.status === 'idle' && (
                <button
                  type="button"
                  onClick={geo.request}
                  className="press inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent px-5 text-sm font-semibold text-on-fill hover:bg-accent-hover"
                >
                  <MapPin className="h-4 w-4" aria-hidden="true" /> {t.spotButton}
                </button>
              )}
              {geo.state.status === 'locating' && (
                <p className="flex items-center gap-2 rounded-xl bg-sunken p-3 text-sm text-ink-muted" role="status">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> {t.spotChecking}
                </p>
              )}
              {accuracy !== null && (
                <div
                  role="status"
                  className={`rounded-xl border p-3 text-sm font-medium ${
                    precise ? 'border-ok/30 bg-ok-50 text-ok' : 'border-signal/30 bg-signal-50 text-signal'
                  }`}
                >
                  {precise ? t.spotGood(accuracy) : t.spotRough(accuracy)}
                </div>
              )}
              {(geo.state.status === 'denied' || geo.state.status === 'unavailable') && (
                <p role="alert" className="rounded-xl border border-amber/40 bg-amber-50 p-3 text-sm text-ink">
                  {geo.state.status === 'denied' ? t.spotDenied : t.spotUnavailable}
                </p>
              )}
              {(geo.state.status === 'denied' || geo.state.status === 'unavailable' || geo.state.status === 'ok') && (
                <button
                  type="button"
                  onClick={geo.request}
                  className="min-h-11 text-sm font-semibold text-accent underline-offset-2 hover:underline"
                >
                  {t.spotAgain}
                </button>
              )}
            </div>
          )}

          {step === 'verify' && (
            <VerifyStep
              t={rt}
              lang={lang}
              onVerified={(id) => {
                qc.invalidateQueries({ queryKey: reporterStatusKey });
                if (id) setVerifiedId(id);
                go('photo');
              }}
            />
          )}

          {step === 'photo' && reporterId && (
            <PhotosStep
              t={rt}
              kind="location"
              max={1}
              title={t.photoTitle}
              body={t.photoBody}
              projectId={projectId}
              reporterId={reporterId}
              photos={photos}
              setPhotos={setPhotos}
              onError={setError}
            />
          )}

          {step === 'done' && result && (
            <div className="space-y-3 py-6 text-center">
              {result.status === 'fixed' ? (
                <MapPinned className="mx-auto h-12 w-12 text-risk-low" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="mx-auto h-12 w-12 text-risk-low" aria-hidden="true" />
              )}
              <h3 className="text-lg font-bold text-ink">{result.status === 'fixed' ? t.fixedTitle : t.savedTitle}</h3>
              <p className="mx-auto max-w-sm text-sm text-ink-muted">
                {result.status === 'fixed'
                  ? t.fixedBody(result.people ?? 2)
                  : result.reason === 'outside_area'
                    ? t.savedOutside
                    : t.savedBody}
              </p>
            </div>
          )}

          {error && step !== 'verify' && (
            <p role="alert" className="mt-4 rounded-lg border border-signal/20 bg-signal-50 px-3 py-2 text-sm font-medium text-signal">
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-line px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {step === 'done' ? (
            <button
              type="button"
              onClick={onClose}
              className="press ml-auto inline-flex min-h-11 items-center rounded-lg bg-accent px-5 text-sm font-semibold text-on-fill hover:bg-accent-hover"
            >
              {t.done}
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
              {step !== 'verify' && (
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
