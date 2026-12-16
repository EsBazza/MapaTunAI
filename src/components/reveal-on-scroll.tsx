'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Fades .reveal blocks in as they scroll into view, once. Only blocks still
 * below the fold when the page loads are hidden first, so nothing on screen
 * flickers; each one ends fully opaque (a scroll-linked fade could leave text
 * half-transparent wherever the reader stops). Without JS or with reduced
 * motion, nothing is hidden. Styles: [data-reveal] in globals.css.
 */
export function RevealOnScroll() {
  const pathname = usePathname();
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          (e.target as HTMLElement).dataset.reveal = 'shown';
          io.unobserve(e.target);
        }
      },
      { rootMargin: '0px 0px -8% 0px' },
    );
    // Not yet shown: also blocks a previous run hid (React runs effects twice in development).
    for (const el of document.querySelectorAll<HTMLElement>('.reveal:not([data-reveal="shown"])')) {
      if (el.dataset.reveal !== 'hidden' && el.getBoundingClientRect().top < window.innerHeight) continue;
      el.dataset.reveal = 'hidden';
      io.observe(el);
    }
    return () => io.disconnect();
  }, [pathname]);
  return null;
}
