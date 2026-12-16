'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from '@/i18n/link';
import { ArrowRight, Construction, Hammer } from 'lucide-react';
import { buttonClass } from '@/components/ui';
import { BridgeStage, type BridgePhase } from './bridge-stage';
import { useDict } from '@/i18n/client';

const ENTER_DELAY = 80; // ms; ignores the pointer merely passing through
const REPAIR_MS = 2000;
const BREAK_MS = 900;

/**
 * Closing call to action over a night photo of a bridge with a broken span.
 * Hovering (or the toggle, for touch and keyboard) rebuilds it: the fallen
 * segments glide back into place and the lights come up. On touch screens it
 * rebuilds once by itself when it scrolls into view.
 */
export function BridgeBand() {
  const t = useDict().landing.bridge;
  const sectionRef = useRef<HTMLElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const phaseRef = useRef<BridgePhase>('broken');
  const [phase, setPhaseState] = useState<BridgePhase>('broken');

  const setPhase = useCallback((next: BridgePhase) => {
    phaseRef.current = next;
    setPhaseState(next);
  }, []);
  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const repair = useCallback(() => {
    clearTimers();
    if (phaseRef.current === 'repairing' || phaseRef.current === 'repaired') return;
    setPhase('repairing');
    timers.current.push(setTimeout(() => setPhase('repaired'), REPAIR_MS));
  }, [setPhase]);

  const breakBridge = useCallback(() => {
    clearTimers();
    if (phaseRef.current === 'broken' || phaseRef.current === 'breaking') return;
    setPhase('breaking');
    timers.current.push(setTimeout(() => setPhase('broken'), BREAK_MS));
  }, [setPhase]);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const onEnter = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      timers.current.push(setTimeout(repair, ENTER_DELAY));
    };
    const onLeave = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') breakBridge();
    };
    section.addEventListener('pointerenter', onEnter);
    section.addEventListener('pointerleave', onLeave);
    return () => {
      clearTimers();
      section.removeEventListener('pointerenter', onEnter);
      section.removeEventListener('pointerleave', onLeave);
    };
  }, [repair, breakBridge]);

  // Touch screens have no hover: rebuild once by itself when most of the band is in
  // view. The toggle still breaks and rebuilds it after that.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section || window.matchMedia('(hover: hover)').matches) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio >= 0.6) {
          repair();
          io.disconnect();
        }
      },
      { threshold: 0.6 },
    );
    io.observe(section);
    return () => io.disconnect();
  }, [repair]);

  const built = phase === 'repairing' || phase === 'repaired';

  return (
    <section
      ref={sectionRef}
      aria-labelledby="cta-title"
      className="on-navy relative isolate flex min-h-[32rem] items-end overflow-hidden bg-navy-950 text-white sm:min-h-[36rem] sm:items-center"
    >
      <BridgeStage phase={phase} />
      {/* One scrim, for legible text over the photo. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-gradient-to-t from-navy-950/95 via-navy-950/60 to-navy-950/20 sm:bg-gradient-to-l sm:from-navy-950/95 sm:via-navy-950/70 sm:to-transparent"
      />

      <div className="mx-auto w-full max-w-6xl px-5 pb-20 pt-40 sm:px-8 sm:py-24">
        <div className="max-w-md sm:ml-auto">
          <h2 id="cta-title" className="text-3xl font-bold tracking-tight sm:text-4xl">
            {t.title}
          </h2>
          <p className="mt-4 text-base leading-relaxed text-white/85 sm:text-lg">{t.body}</p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Link href="/map" className={buttonClass('amber', 'lg')}>
              {t.map} <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              href="/search"
              className={buttonClass('ghost', 'lg', 'border border-white/40 text-white hover:bg-white/10 hover:text-white')}
            >
              {t.search}
            </Link>
          </div>
        </div>
      </div>

      <button
        type="button"
        aria-pressed={built}
        onClick={() => (built ? breakBridge() : repair())}
        className="absolute bottom-4 left-4 inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/25 bg-navy-950/70 px-3.5 text-sm font-medium text-white/90 transition-colors duration-200 hover:border-white/50"
      >
        {built ? (
          <>
            <Hammer className="size-4 text-amber" aria-hidden="true" /> {t.built}
          </>
        ) : (
          <>
            <Construction className="size-4" aria-hidden="true" /> {t.rebuild}
          </>
        )}
      </button>
    </section>
  );
}
