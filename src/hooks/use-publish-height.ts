import { useLayoutEffect, type RefObject } from 'react';

/**
 * Writes an element's height (plus `gap`) to a CSS variable on its parent and
 * clears it on unmount. The map uses this so its logo and credits sit above
 * whatever card covers the bottom of the screen.
 */
export function usePublishHeight(ref: RefObject<HTMLElement | null>, name: `--${string}`, gap = 0) {
  useLayoutEffect(() => {
    const el = ref.current;
    const host = el?.parentElement;
    if (!el || !host) return;
    const publish = () => host.style.setProperty(name, `${el.offsetHeight + gap}px`);
    const ro = new ResizeObserver(publish);
    ro.observe(el);
    publish();
    return () => {
      ro.disconnect();
      host.style.removeProperty(name);
    };
  }, [ref, name, gap]);
}
