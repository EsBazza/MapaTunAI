'use client';

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowRight, CircleHelp, X } from 'lucide-react';
import { Button } from '@/components/ui';
import { useDict } from '@/i18n/client';

/**
 * A short guided tour: it dims the page, rings one control at a time and says
 * what it does, with Back / Next and a way out on every step. First-time
 * visitors get a small invitation (never an automatic takeover); the
 * "How to use this page" button replays it. Nothing on the page is blocked.
 */

export interface GuideStep {
  /** CSS selector list; the first visible match is ringed. None: the card sits mid-screen. */
  target?: string;
  title: string;
  body: string;
  /** Different words on phones, where the control is a different one. */
  bodyPhone?: string;
}

const storageKey = (id: string) => `mapatunai:guide:${id}:v1`;
const SEEN_EVENT = 'mapatunai:guide-seen';
const GAP = 12;
const PAD = 6;

function subscribeSeen(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(SEEN_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(SEEN_EVENT, onChange);
  };
}

function readSeen(id: string) {
  try {
    return localStorage.getItem(storageKey(id)) === '1';
  } catch {
    return true; // Storage blocked: never nag.
  }
}

function markSeen(id: string) {
  try {
    localStorage.setItem(storageKey(id), '1');
  } catch {
    // Private mode: the invitation may come back next visit; that's fine.
  }
  window.dispatchEvent(new Event(SEEN_EVENT));
}

function visibleTarget(selector?: string): HTMLElement | null {
  if (!selector) return null;
  for (const el of document.querySelectorAll<HTMLElement>(selector)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden') return el;
  }
  return null;
}

type Box = { top: number; left: number; width: number; height: number };
const sameBox = (a: Box | null, b: Box | null) =>
  a === b ||
  (!!a && !!b && Math.abs(a.top - b.top) < 0.5 && Math.abs(a.left - b.left) < 0.5 && Math.abs(a.width - b.width) < 0.5 && Math.abs(a.height - b.height) < 0.5);

/** The ring and the card for one open tour. */
function GuideOverlay({ steps, onClose }: { steps: GuideStep[]; onClose: () => void }) {
  const t = useDict().tour;
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [card, setCard] = useState<{ width: number; height: number }>({ width: 352, height: 180 });
  const cardRef = useRef<HTMLDivElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const bodyId = useId();
  const step = steps[index];
  const last = index === steps.length - 1;

  // Bring the step's control into view, then follow it (smooth scroll, resizes, sheets moving).
  useEffect(() => {
    const el = visibleTarget(step.target);
    el?.scrollIntoView({ block: 'center', inline: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
    let frame = 0;
    let current: Box | null | undefined; // undefined: nothing set yet for this step
    const follow = () => {
      const r = el?.getBoundingClientRect();
      const next = r ? { top: r.top, left: r.left, width: r.width, height: r.height } : null;
      if (current === undefined || !sameBox(current, next)) {
        current = next;
        setBox(next);
      }
      frame = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [step, reduce]);

  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const measure = () => setCard({ width: el.offsetWidth, height: el.offsetHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    primaryRef.current?.focus({ preventScroll: true });
  }, [index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Card placement: under the control, else above it, else docked at the bottom.
  const vw = typeof window === 'undefined' ? 1024 : window.innerWidth;
  const vh = typeof window === 'undefined' ? 768 : window.innerHeight;
  let cardStyle: React.CSSProperties;
  if (!box) {
    cardStyle = { left: Math.max(GAP, (vw - card.width) / 2), top: Math.max(GAP, (vh - card.height) / 2) };
  } else {
    const left = Math.min(Math.max(GAP, box.left + box.width / 2 - card.width / 2), vw - card.width - GAP);
    const below = box.top + box.height + PAD + GAP;
    const above = box.top - PAD - GAP - card.height;
    if (below + card.height <= vh - GAP) cardStyle = { left, top: below };
    else if (above >= GAP) cardStyle = { left, top: above };
    else cardStyle = { left: Math.max(GAP, (vw - card.width) / 2), bottom: `calc(${GAP}px + env(safe-area-inset-bottom))` };
  }
  const motionCls = reduce ? '' : 'transition-[top,left,width,height] duration-300 ease-[var(--ease-out-quart)]';

  return (
    <div className="fixed inset-0 z-[70]" style={{ pointerEvents: 'none' }}>
      {box ? (
        <div
          aria-hidden="true"
          className={`fixed rounded-xl outline outline-3 outline-amber ${motionCls}`}
          style={{
            top: box.top - PAD,
            left: box.left - PAD,
            width: box.width + PAD * 2,
            height: box.height + PAD * 2,
            boxShadow: '0 0 0 9999px rgb(1 20 56 / 0.55)',
          }}
        />
      ) : (
        <div aria-hidden="true" className="fixed inset-0 bg-[rgb(1_20_56/0.55)]" />
      )}

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        className="fixed w-[min(22rem,calc(100vw-1.5rem))] rounded-xl bg-surface p-5 text-ink shadow-[var(--shadow-float)]"
        style={{ ...cardStyle, pointerEvents: 'auto' }}
      >
        <div className="flex items-start justify-between gap-3">
          <p className="tabular text-xs font-semibold text-ink-muted" aria-live="polite">
            {t.stepOf(index + 1, steps.length)}
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="-mr-2 -mt-2 inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-sunken hover:text-ink"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        <h2 id={titleId} className="-mt-1 text-lg font-bold text-heading">
          {step.title}
        </h2>
        <p id={bodyId} className="mt-1.5 text-base leading-relaxed text-ink-muted">
          {(vw < 768 && step.bodyPhone) || step.body}
        </p>
        <div className="mt-4 flex items-center justify-between gap-2">
          {index > 0 ? (
            <Button variant="ghost" size="sm" onClick={() => setIndex(index - 1)}>
              <ArrowLeft className="size-4" aria-hidden="true" /> {t.back}
            </Button>
          ) : (
            <span />
          )}
          <Button ref={primaryRef} size="md" onClick={() => (last ? onClose() : setIndex(index + 1))}>
            {last ? t.done : t.next}
            {!last && <ArrowRight className="size-4" aria-hidden="true" />}
          </Button>
        </div>
      </div>
    </div>
  );
}

function noopSubscribe() {
  return () => {};
}

/**
 * One page's guide. Call start() from any button; render `ui` once on the page.
 * Steps whose control is not on screen (a phone-only or desktop-only control) are left out.
 */
export function useGuide(id: string, steps: GuideStep[], { invite = true }: { invite?: boolean } = {}) {
  const t = useDict().tour;
  const isClient = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const seen = useSyncExternalStore(subscribeSeen, () => readSeen(id), () => true);
  const [active, setActive] = useState<GuideStep[] | null>(null);
  const [inviteReady, setInviteReady] = useState(false);
  const opener = useRef<HTMLElement | null>(null);

  // Let the page settle before offering the guide.
  useEffect(() => {
    if (seen || !invite) return;
    const timer = window.setTimeout(() => setInviteReady(true), 1500);
    return () => window.clearTimeout(timer);
  }, [seen, invite]);

  const start = useCallback(() => {
    markSeen(id);
    opener.current = document.activeElement as HTMLElement | null;
    const present = steps.filter((s) => !s.target || visibleTarget(s.target));
    if (present.length) setActive(present);
  }, [id, steps]);

  const close = useCallback(() => {
    setActive(null);
    opener.current?.focus({ preventScroll: true });
  }, []);

  const showInvite = isClient && invite && inviteReady && !seen && !active;
  const inviteCount = isClient ? steps.filter((s) => !s.target || visibleTarget(s.target)).length || steps.length : steps.length;

  const ui = isClient
    ? createPortal(
        <>
          {active && <GuideOverlay steps={active} onClose={close} />}
          {showInvite && (
            <GuideInvite
              title={t.invite.title}
              body={t.invite.body(inviteCount)}
              startLabel={t.invite.start}
              laterLabel={t.invite.later}
              onStart={start}
              onLater={() => markSeen(id)}
            />
          )}
        </>,
        document.body,
      )
    : null;

  return { start, ui };
}

function GuideInvite({
  title,
  body,
  startLabel,
  laterLabel,
  onStart,
  onLater,
}: {
  title: string;
  body: string;
  startLabel: string;
  laterLabel: string;
  onStart: () => void;
  onLater: () => void;
}) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="animate-rise fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-[60] rounded-xl border border-line bg-surface p-4 shadow-[var(--shadow-float)] sm:inset-x-auto sm:left-4 sm:w-[22rem]"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-amber-50 text-people-ink" aria-hidden="true">
          <CircleHelp className="size-5" />
        </span>
        <div className="min-w-0">
          <h2 id={titleId} className="text-base font-bold text-heading">
            {title}
          </h2>
          <p className="mt-0.5 text-sm leading-relaxed text-ink-muted">{body}</p>
        </div>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onLater}>
          {laterLabel}
        </Button>
        <Button size="sm" onClick={onStart}>
          {startLabel}
        </Button>
      </div>
    </section>
  );
}

/** The replay button. `tone` matches where it sits. */
export function GuideButton({
  onClick,
  label,
  tone = 'default',
  className = '',
  children,
}: {
  onClick: () => void;
  label: string;
  tone?: 'default' | 'onNavy' | 'floating';
  className?: string;
  children?: ReactNode;
}) {
  const toneCls = {
    default: 'border border-line-strong bg-surface text-ink hover:bg-sunken',
    onNavy: 'border border-white/45 text-white hover:border-white/70 hover:bg-white/10',
    floating: 'bg-surface text-ink shadow-[var(--shadow-float)]',
  }[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      className={`press inline-flex min-h-11 items-center gap-2 px-3.5 text-sm font-semibold transition-colors duration-150 ${
        tone === 'floating' ? 'rounded-full' : 'rounded-lg'
      } ${toneCls} ${className}`}
    >
      <CircleHelp className={`size-4 shrink-0 ${tone === 'onNavy' ? 'text-amber' : 'text-accent'}`} aria-hidden="true" />
      {children ?? label}
    </button>
  );
}
