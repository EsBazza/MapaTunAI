'use client';

import { useEffect, useRef } from 'react';

const DURATION = 900;
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

/**
 * A figure that counts up once from zero to its value. The final text reserves
 * the width (so nothing around it moves) and is what screen readers get; frames
 * write the visible text directly, without re-rendering. Reduced motion: the
 * value just appears.
 */
export function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const shown = useRef<HTMLSpanElement>(null);
  const final = format(value);

  useEffect(() => {
    const el = shown.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.textContent = final;
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / DURATION);
      el.textContent = t < 1 ? format(value * easeOutCubic(t)) : final;
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // format is a fresh closure each render; the value and its final text are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, final]);

  return (
    <span className="tabular relative inline-block whitespace-nowrap">
      <span className="invisible" aria-hidden="true">
        {final}
      </span>
      <span ref={shown} className="absolute inset-y-0 right-auto left-0" aria-hidden="true">
        {final}
      </span>
      <span className="sr-only">{final}</span>
    </span>
  );
}
