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
 * A tour can carry on on another page: a step's action hands it over
 * (handOffGuide), and that page's guide starts by itself, numbered on.
 */

export interface GuideStep {
  /** CSS selector list; the first visible match is ringed. None: the card sits mid-screen. */
  target?: string;
  title: string;
  body: string;
  /** Different words on phones, where the control is a different one. */
  bodyPhone?: string;
  /** Replaces Next / Done on this step: closes the guide, then runs. Gets the step's number in the whole tour. */
  action?: { label: string; run: (stepNumber: number) => void };
}

/** Each tour's id, with its version: a new version of a tour is offered again. */
export const GUIDE_IDS = { home: 'home:v2', map: 'map:v1', project: 'project:v1' } as const;

const storageKey = (id: string) => `mapatunai:guide:${id}`;
const SEEN_EVENT = 'mapatunai:guide-seen';
const RESUME_KEY = 'mapatunai:guide:resume';
/** A hand-over older than this is stale (the visitor wandered off). */
const RESUME_MAX_AGE = 60_000;

/** Carry the open tour on to another page: its guide `to` starts by itself there, numbered after `done` steps. */
export function handOffGuide(to: string, done: number) {
  try {
    sessionStorage.setItem(RESUME_KEY, JSON.stringify({ to, done, at: Date.now() }));
  } catch {
    // Storage blocked: the visitor can still open the map; the tour just stops here.
  }
}

/** The number of steps already shown, if a tour was handed to `id`. Read-only: it is cleared when the tour starts. */
function pendingHandOff(id: string): number | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(RESUME_KEY) ?? 'null') as { to?: string; done?: number; at?: number } | null;
    if (!v || v.to !== id || !v.at || Date.now() - v.at > RESUME_MAX_AGE) return null;
    return Math.max(0, Math.floor(Number(v.done) || 0));
  } catch {
    return null;
  }
}

function clearHandOff() {
  try {
    sessionStorage.removeItem(RESUME_KEY);
  } catch {}
}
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
function GuideOverlay({ steps, offset = 0, onClose }: { steps: GuideStep[]; offset?: number; onClose: () => void }) {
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
            {t.stepOf(index + 1 + offset, steps.length + offset)}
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
          <Button
            ref={primaryRef}
            size="md"
            onClick={() => {
              if (step.action) {
                onClose();
                step.action.run(index + 1 + offset);
              } else if (last) onClose();
              else setIndex(index + 1);
            }}
          >
            {step.action?.label ?? (last ? t.done : t.next)}
            {(step.action || !last) && <ArrowRight className="size-4" aria-hidden="true" />}
          </Button>
        </div>
      </div>
    </div>
  );
}

function noopSubscribe() {
  return () => {};
}

const presentSteps = (steps: GuideStep[]) => steps.filter((s) => !s.target || visibleTarget(s.target));

/**
 * One page's guide. Call start() from any button; render `ui` once on the page.
 * Steps whose control is not on screen (a phone-only or desktop-only control) are left out.
 * `alsoSeen`: other guides this one covers, so they are not offered again after it.
 */
export function useGuide(id: string, steps: GuideStep[], { invite = true, alsoSeen = [] }: { invite?: boolean; alsoSeen?: string[] } = {}) {
  const t = useDict().tour;
  const isClient = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const seen = useSyncExternalStore(subscribeSeen, () => readSeen(id), () => true);
  const [active, setActive] = useState<{ steps: GuideStep[]; offset: number } | null>(null);
  const [inviteReady, setInviteReady] = useState(false);
  // A tour handed over from another page starts by itself: no invitation meanwhile.
  const handedOver = useSyncExternalStore(noopSubscribe, () => pendingHandOff(id) !== null, () => false);
  const opener = useRef<HTMLElement | null>(null);
  const alsoSeenKey = alsoSeen.join('|');

  // Let the page settle before offering the guide.
  useEffect(() => {
    if (seen || !invite) return;
    const timer = window.setTimeout(() => setInviteReady(true), 1500);
    return () => window.clearTimeout(timer);
  }, [seen, invite]);

  const begin = useCallback(
    (offset: number) => {
      markSeen(id);
      for (const other of alsoSeenKey ? alsoSeenKey.split('|') : []) markSeen(other);
      opener.current = document.activeElement as HTMLElement | null;
      const present = presentSteps(steps);
      if (present.length) setActive({ steps: present, offset });
    },
    [id, steps, alsoSeenKey],
  );
  const start = useCallback(() => begin(0), [begin]);

  // A tour handed over from another page: start once this page's controls have appeared
  // (the count of steps on screen holds still for a moment), or after a few seconds anyway.
  useEffect(() => {
    const done = pendingHandOff(id);
    if (done === null) return;
    let last = -1;
    let stable = 0;
    let tries = 0;
    let timer = 0;
    const poll = () => {
      const n = presentSteps(steps).length;
      stable = n === last ? stable + 1 : 0;
      last = n;
      if ((n > 0 && stable >= 3) || ++tries > 40) {
        clearHandOff();
        begin(done);
      } else timer = window.setTimeout(poll, 200);
    };
    timer = window.setTimeout(poll, 400);
    return () => window.clearTimeout(timer);
    // Once per page visit: a later change of steps (a language switch) must not restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const close = useCallback(() => {
    setActive(null);
    opener.current?.focus({ preventScroll: true });
  }, []);

  const showInvite = isClient && invite && inviteReady && !seen && !active && !handedOver;
  const inviteCount = isClient ? presentSteps(steps).length || steps.length : steps.length;

  const ui = isClient
    ? createPortal(
        <>
          {active && <GuideOverlay steps={active.steps} offset={active.offset} onClose={close} />}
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
