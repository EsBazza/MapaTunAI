'use client';

import Image from 'next/image';
import { useEffect, useRef, type CSSProperties } from 'react';
import data from './hero-hotspots.json';

/**
 * The hero's backdrop: the Philippines drawn from the map's own pins
 * (scripts/generate-hero-dots.ts), with a few places that have many warning
 * signs glowing slowly. Decorative only: the figures are in the totals beside it.
 * The glow uses opacity and transform (compositor only), stops while the hero is
 * off screen, and doesn't run at all with reduced motion.
 */
export function HeroDots({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => el.toggleAttribute('data-paused', !entry.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} aria-hidden="true" className={`hero-dots select-none ${className}`}>
      <Image src="/hero/dots.svg" alt="" width={data.width} height={data.height} unoptimized draggable={false} className="h-auto w-full" />
      {data.hotspots.map((h, i) => (
        <span
          key={`${h.x}-${h.y}`}
          className="hero-hot"
          style={{ left: `${h.x}%`, top: `${h.y}%`, '--hot-delay': `${((i * 7) % 25) / 5}s` } as CSSProperties}
        />
      ))}
    </div>
  );
}
