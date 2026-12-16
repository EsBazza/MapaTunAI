'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowUp, Loader2, RotateCw, Sparkles } from 'lucide-react';
import type { PlainSummary, SummaryLang } from '@/lib/ai-summary';
import { ASK_PRESETS, PRESET_LABELS, QUESTION_MAX, type AskAnswer, type AskPreset } from '@/lib/ai-ask';
import { buttonClass } from '@/components/ui';
import { Sheet } from '@/components/ui/sheet';
import LangToggle from './LangToggle';

const T = {
  en: {
    title: 'Ask about this project',
    short: 'Ask',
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
    short: 'Magtanong',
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
 * The AI, made useful, as a chat beside the page: a button in the corner opens
 * a side panel (a full-screen sheet on phones). It starts with a two-line
 * summary, then questions people actually have. Tapped questions are answered
 * from the record in code; typed ones go to the AI, which may only use the
 * same record. Nothing is asked of the AI until the chat is opened.
 */
export default function AskProject({ projectId, lang, onLangChange }: AskProjectProps) {
  const t = T[lang];
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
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
    // The summary costs an AI call: only when someone opens the chat.
    enabled: open,
  });

  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState('');
  const nextId = useRef(1);
  const inputRef = useRef<HTMLInputElement>(null);
  const busy = turns.some((x) => x.state === 'pending');
  const endRef = useRef<HTMLDivElement>(null);

  // Keep the newest message in view.
  useEffect(() => {
    if (turns.length) endRef.current?.scrollIntoView({ block: 'end', behavior: reduce ? 'auto' : 'smooth' });
  }, [turns, reduce]);

  // The footer holds the language and theme switches: step out of its way.
  const [footerShown, setFooterShown] = useState(false);
  useEffect(() => {
    const footer = document.querySelector('footer');
    if (!footer) return;
    const io = new IntersectionObserver(([entry]) => setFooterShown(entry.isIntersecting));
    io.observe(footer);
    return () => io.disconnect();
  }, []);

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
    <>
      {/* The launcher: a chat button in the corner, out of the page's way. Hidden while the footer shows. */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        data-guide="project-ask"
        aria-label={t.title}
        className={`press fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-40 inline-flex min-h-12 items-center gap-2 rounded-full bg-accent px-4 text-sm font-semibold text-on-fill shadow-[var(--shadow-float)] transition-[opacity,transform] duration-200 hover:bg-accent-hover sm:right-6 sm:px-5 ${
          footerShown || open ? 'pointer-events-none translate-y-2 opacity-0' : 'opacity-100'
        }`}
      >
        <Sparkles className="size-4 shrink-0" aria-hidden="true" />
        <span className="max-sm:hidden">{t.title}</span>
        <span className="sm:hidden">{t.short}</span>
      </button>

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        desktop="side"
        fullScreenOnPhone
        title={
          <span className="flex items-center gap-2">
            <Sparkles className="size-5 shrink-0 text-accent" aria-hidden="true" />
            {t.title}
          </span>
        }
        description={t.intro}
        footer={
          <form onSubmit={onSubmit} className="flex gap-2">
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
        }
      >
        <div className="flex justify-end">
          <LangToggle lang={lang} onChange={onLangChange} />
        </div>

        {/* The first message: a two-line summary of the record. */}
        <div className="mt-3 max-w-[92%] rounded-2xl rounded-bl-md border border-line bg-canvas px-4 py-3">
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
              <p className="text-base font-semibold leading-snug text-ink">{s.headline}</p>
              <p className="mt-1.5 text-[15px] leading-relaxed text-ink-muted">{s.whereItStands}</p>
              <p className="mt-2 text-xs text-ink-subtle">{data?.source === 'ai' ? t.summaryAi : t.summaryRecord}</p>
            </motion.div>
          )}
        </div>

        {/* The conversation */}
        {turns.length > 0 && (
          <ol className="mt-4 space-y-4" aria-live="polite">
            {turns.map((turn) => (
              <li key={turn.id} className="space-y-2">
                <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-accent px-4 py-2 text-[15px] text-on-fill">
                  <span className="sr-only">{t.you}: </span>
                  {turn.question}
                </p>
                <div className="max-w-[92%] rounded-2xl rounded-bl-md border border-line bg-canvas px-4 py-3">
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
        <div className="mt-4 flex flex-wrap gap-2">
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
        <div ref={endRef} />
      </Sheet>
    </>
  );
}
