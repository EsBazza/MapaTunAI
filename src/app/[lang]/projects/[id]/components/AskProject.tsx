'use client';

import { useRef, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowUp, Loader2, RotateCw, Sparkles } from 'lucide-react';
import type { PlainSummary, SummaryLang } from '@/lib/ai-summary';
import { ASK_PRESETS, PRESET_LABELS, QUESTION_MAX, type AskAnswer, type AskPreset } from '@/lib/ai-ask';
import { buttonClass } from '@/components/ui';
import LangToggle from './LangToggle';

const T = {
  en: {
    title: 'Ask about this project',
    intro: 'Plain answers from the official record. Tap a question or type your own.',
    loading: 'Reading the record…',
    error: 'We couldn’t load the summary.',
    retry: 'Try again',
    placeholder: 'Type a question, e.g. “Who is building this?”',
    label: 'Your question about this project',
    send: 'Ask',
    thinking: 'Thinking…',
    failed: 'Something went wrong. Try again.',
    fromRecord: 'From the record',
    byAi: 'Written by AI from the record. It can make mistakes: check the numbers on this page.',
    summaryAi: 'Summary written by AI from DPWH records. It can make mistakes.',
    summaryRecord: 'Summary made from DPWH records.',
    you: 'You asked',
  },
  fil: {
    title: 'Magtanong tungkol sa proyektong ito',
    intro: 'Malinaw na sagot mula sa opisyal na record. Pumili ng tanong o isulat ang sarili mo.',
    loading: 'Binabasa ang record…',
    error: 'Hindi ma-load ang buod.',
    retry: 'Subukan ulit',
    placeholder: 'Isulat ang tanong, hal. “Sino ang gumagawa nito?”',
    label: 'Ang tanong mo tungkol sa proyektong ito',
    send: 'Itanong',
    thinking: 'Nag-iisip…',
    failed: 'May nangyaring mali. Subukan ulit.',
    fromRecord: 'Mula sa record',
    byAi: 'Isinulat ng AI mula sa record. Puwede itong magkamali: tingnan ang mga numero sa pahinang ito.',
    summaryAi: 'Buod na isinulat ng AI mula sa record ng DPWH. Puwede itong magkamali.',
    summaryRecord: 'Buod mula sa record ng DPWH.',
    you: 'Tinanong mo',
  },
} as const;

interface Turn {
  id: number;
  question: string;
  state: 'pending' | 'done' | 'failed';
  answer?: AskAnswer;
  /** To ask again after a failure. */
  payload: { preset?: AskPreset; question?: string };
}

interface AskProjectProps {
  projectId: string;
  lang: SummaryLang;
  onLangChange: (lang: SummaryLang) => void;
}

/**
 * The AI, made useful: a two-line summary on top, then questions people
 * actually have. Tapped questions are answered from the record in code; typed
 * ones go to the AI, which may only use the same record.
 */
export default function AskProject({ projectId, lang, onLangChange }: AskProjectProps) {
  const t = T[lang];
  const reduce = useReducedMotion();
  const { data, isLoading, isError, refetch } = useQuery<{ summary: PlainSummary; source: 'ai' | 'fallback' }>({
    queryKey: ['project-summary', projectId, lang],
    queryFn: async () => {
      const res = await fetch('/api/ai/summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, lang }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    },
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });

  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState('');
  const nextId = useRef(1);
  const inputRef = useRef<HTMLInputElement>(null);
  const busy = turns.some((x) => x.state === 'pending');

  const ask = async (question: string, payload: Turn['payload'], replaceId?: number) => {
    const id = replaceId ?? nextId.current++;
    const turn: Turn = { id, question, state: 'pending', payload };
    setTurns((prev) => (replaceId ? prev.map((x) => (x.id === id ? turn : x)) : [...prev, turn].slice(-6)));
    try {
      const res = await fetch('/api/ai/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, lang, ...payload }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const answer = (await res.json()) as AskAnswer;
      setTurns((prev) => prev.map((x) => (x.id === id ? { ...x, state: 'done', answer } : x)));
    } catch {
      setTurns((prev) => prev.map((x) => (x.id === id ? { ...x, state: 'failed' } : x)));
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const q = draft.trim();
    if (q.length < 3 || busy) return;
    setDraft('');
    void ask(q, { question: q });
  };

  const s = data?.summary;

  return (
    <section aria-labelledby="ask-title" className="rounded-xl border border-line bg-surface p-5 sm:p-7">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="ask-title" className="flex items-center gap-2 font-display text-2xl font-semibold tracking-tight text-ink">
            <Sparkles className="size-5 shrink-0 text-accent" aria-hidden="true" />
            {t.title}
          </h2>
          <p className="mt-1 text-sm text-ink-muted">{t.intro}</p>
        </div>
        <LangToggle lang={lang} onChange={onLangChange} />
      </header>

      {/* Summary: the headline and where it stands. The rest is a tap away. */}
      <div className="mt-5 rounded-lg bg-canvas p-4">
        {isLoading ? (
          <div className="space-y-2" aria-busy="true">
            <span className="sr-only">{t.loading}</span>
            <div className="h-5 w-3/4 animate-pulse rounded bg-sunken" />
            <div className="h-4 w-full animate-pulse rounded bg-sunken" />
          </div>
        ) : isError || !s ? (
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-ink-muted">
            <span>{t.error}</span>
            <button type="button" onClick={() => refetch()} className={buttonClass('secondary')}>
              <RotateCw className="size-4" aria-hidden="true" /> {t.retry}
            </button>
          </div>
        ) : (
          <motion.div key={lang} initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}>
            <p className="text-lg font-semibold leading-snug text-ink">{s.headline}</p>
            <p className="mt-1.5 text-[15px] leading-relaxed text-ink-muted">{s.whereItStands}</p>
            <p className="mt-2 text-xs text-ink-subtle">{data?.source === 'ai' ? t.summaryAi : t.summaryRecord}</p>
          </motion.div>
        )}
      </div>

      {/* The conversation */}
      {turns.length > 0 && (
        <ol className="mt-5 space-y-4" aria-live="polite">
          {turns.map((turn) => (
            <li key={turn.id} className="space-y-2">
              <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-accent px-4 py-2 text-[15px] text-white">
                <span className="sr-only">{t.you}: </span>
                {turn.question}
              </p>
              <div className="max-w-[92%] rounded-2xl rounded-bl-md border border-line bg-surface px-4 py-3">
                {turn.state === 'pending' ? (
                  <p className="flex items-center gap-2 text-sm text-ink-muted">
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" /> {t.thinking}
                  </p>
                ) : turn.state === 'failed' ? (
                  <p className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
                    {t.failed}
                    <button type="button" onClick={() => void ask(turn.question, turn.payload, turn.id)} className="min-h-11 font-semibold text-accent hover:underline">
                      {t.retry}
                    </button>
                  </p>
                ) : (
                  <>
                    <p className="text-[15px] leading-relaxed text-ink">{turn.answer!.answer}</p>
                    {turn.answer!.source !== 'off' && (
                      <p className="mt-1.5 text-xs text-ink-subtle">{turn.answer!.source === 'ai' ? t.byAi : t.fromRecord}</p>
                    )}
                    {turn.answer!.followUps.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {turn.answer!.followUps.map((q) => (
                          <button
                            key={q}
                            type="button"
                            disabled={busy}
                            onClick={() => void ask(q, { question: q })}
                            className="min-h-11 rounded-full border border-line-strong px-3.5 text-left text-sm text-ink hover:border-accent hover:text-accent disabled:opacity-50"
                          >
                            {q}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}

      {/* Questions to tap */}
      <div className="mt-5 flex flex-wrap gap-2">
        {ASK_PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            disabled={busy}
            onClick={() => void ask(PRESET_LABELS[lang][p], { preset: p })}
            className="press min-h-11 rounded-full border border-accent/30 bg-accent-50 px-4 text-sm font-semibold text-accent transition-colors hover:border-accent disabled:opacity-50"
          >
            {PRESET_LABELS[lang][p]}
          </button>
        ))}
      </div>

      <form onSubmit={onSubmit} className="mt-3 flex gap-2">
        <label htmlFor="ask-input" className="sr-only">
          {t.label}
        </label>
        <input
          ref={inputRef}
          id="ask-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={QUESTION_MAX}
          placeholder={t.placeholder}
          autoComplete="off"
          className="min-h-12 min-w-0 flex-1 rounded-xl border border-line-strong bg-surface px-4 text-base text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
        />
        <button type="submit" disabled={busy || draft.trim().length < 3} className={`${buttonClass('primary')} min-h-12 shrink-0`}>
          <ArrowUp className="size-4" aria-hidden="true" />
          <span className="max-sm:sr-only">{t.send}</span>
        </button>
      </form>
    </section>
  );
}
