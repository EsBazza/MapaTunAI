'use client';

import { useState } from 'react';
import { Loader2, ShieldCheck } from 'lucide-react';
import { normalizeEmail } from '@/lib/reporter/email';
import type { SummaryLang } from '@/lib/ai-summary';
import type { ReportFlowStrings } from './strings';
import { postJson, useCountdown } from './hooks';

interface VerifyStepProps {
  t: ReportFlowStrings;
  /** The language of the code email. */
  lang: SummaryLang;
  onVerified: (reporterId: string) => void;
  /** The last step of a report: the report is ready and is sent once the email is verified. */
  last?: boolean;
}

const RESEND_SECONDS = 60;

/** Email address, then the 6-digit code. Sets the 30-day cookie on success. */
export default function VerifyStep({ t, lang, onVerified, last = false }: VerifyStepProps) {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [stage, setStage] = useState<'email' | 'code'>('email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [masked, setMasked] = useState('');
  const [ttl, setTtl] = useState(5);
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [resendIn, setResendIn] = useCountdown();

  const validEmail = normalizeEmail(email) !== null;

  const sendCode = async () => {
    setError(null);
    setBusy(true);
    const res = await postJson<{ maskedEmail?: string; ttlMinutes?: number; code?: string }>('/api/verify/start', { email, lang });
    setBusy(false);
    if (!res.ok) {
      setError(res.data.error ?? (res.status === 0 ? t.networkError : t.genericError));
      return;
    }
    setMasked(res.data.maskedEmail ?? email);
    setTtl(res.data.ttlMinutes ?? 5);
    setDemoCode(res.data.code ?? null);
    setCode('');
    setStage('code');
    setResendIn(RESEND_SECONDS);
  };

  const confirm = async () => {
    setError(null);
    setBusy(true);
    const res = await postJson<{ reporterId?: string; attemptsLeft?: number }>('/api/verify/confirm', { email, code });
    setBusy(false);
    if (res.ok && res.data.reporterId) {
      onVerified(res.data.reporterId);
      return;
    }
    if (res.data.reason === 'invalid' && typeof res.data.attemptsLeft === 'number') {
      setError(t.attemptsLeft(res.data.attemptsLeft));
    } else {
      setError(res.data.error ?? (res.status === 0 ? t.networkError : t.genericError));
    }
    if (res.data.reason === 'locked' || res.data.reason === 'expired') setCode('');
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-bold text-ink">{last ? t.verifyLastTitle : t.verifyTitle}</h3>
        <p className="mt-1 text-sm text-ink-muted">{last ? t.verifyLastBody : t.verifyBody}</p>
      </div>

      {stage === 'email' ? (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (validEmail && !busy) void sendCode();
          }}
        >
          <label className="block text-sm font-semibold text-ink" htmlFor="rf-email">
            {t.emailLabel}
          </label>
          <input
            id="rf-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t.emailPlaceholder}
            className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-base text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
          />
          <button
            type="submit"
            disabled={!validEmail || busy}
            className="press inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent px-5 text-sm font-semibold text-on-fill transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {busy ? t.sending : t.sendCode}
          </button>
        </form>
      ) : (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.length === 6 && !busy) void confirm();
          }}
        >
          <label className="block text-sm font-semibold text-ink" htmlFor="rf-code">
            {t.codeLabel(masked)}
          </label>
          <input
            id="rf-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            className="tabular w-full rounded-xl border border-line bg-surface px-4 py-3 text-center text-2xl font-bold tracking-[0.4em] text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
            autoFocus
          />
          <p className="text-xs text-ink-subtle">
            {t.codeExpires(ttl)} {t.codeSpamHint}
          </p>
          {demoCode && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-ink">{t.demoCode(demoCode)}</p>
          )}
          <button
            type="submit"
            disabled={code.length !== 6 || busy}
            className="press inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent px-5 text-sm font-semibold text-on-fill transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {busy ? t.confirming : t.confirmCode}
          </button>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <button
              type="button"
              onClick={() => {
                setStage('email');
                setError(null);
              }}
              className="min-h-11 font-medium text-accent underline-offset-2 hover:underline"
            >
              {t.changeEmail}
            </button>
            <button
              type="button"
              disabled={resendIn > 0 || busy}
              onClick={() => void sendCode()}
              className="min-h-11 font-medium text-accent underline-offset-2 hover:underline disabled:text-ink-subtle disabled:no-underline"
            >
              {resendIn > 0 ? t.resendIn(resendIn) : t.resend}
            </button>
          </div>
        </form>
      )}

      {error && (
        <p role="alert" className="rounded-lg border border-signal/20 bg-signal-50 px-3 py-2 text-sm font-medium text-signal">
          {error}
        </p>
      )}

      <p className="flex gap-2 rounded-xl bg-sunken px-3 py-2.5 text-xs leading-relaxed text-ink-muted">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
        <span>{t.verifyPrivacy}</span>
      </p>
    </div>
  );
}
