'use client';

import { animate, motion, useDragControls, useMotionValue, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

export type Snap = 'peek' | 'half' | 'full';

interface SnapSheetProps {
  snap: Snap;
  onSnapChange: (snap: Snap) => void;
  /** Always-visible top part (drag handle area). Keep it about 72–96px tall. */
  header: ReactNode;
  children: ReactNode;
  /** Visible height in the peek position, px. */
  peekHeight?: number;
  /** Space kept free above the sheet when fully open (e.g. the search bar), px. */
  topInset?: number;
  label: string;
  className?: string;
}

/**
 * A non-modal bottom sheet for map screens, like a maps app: it rests at peek,
 * half or full height, the map stays usable above it, and you drag the header
 * to move between positions. Lives inside a `relative` container.
 */
export function SnapSheet({
  snap,
  onSnapChange,
  header,
  children,
  peekHeight = 96,
  topInset = 72,
  label,
  className = '',
}: SnapSheetProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  const y = useMotionValue(10_000);
  const drag = useDragControls();
  const reduce = useReducedMotion();

  useLayoutEffect(() => {
    const el = rootRef.current?.parentElement;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setHeight(entry.contentRect.height));
    ro.observe(el);
    setHeight(el.getBoundingClientRect().height);
    return () => ro.disconnect();
  }, []);

  const panelHeight = Math.max(height - topInset, peekHeight);
  const offsets: Record<Snap, number> = {
    full: 0,
    half: Math.max(panelHeight - Math.round(height * 0.5), 0),
    peek: Math.max(panelHeight - peekHeight, 0),
  };

  const goTo = useCallback(
    (target: number) => {
      animate(y, target, reduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 42, mass: 0.9 });
    },
    [y, reduce],
  );

  useEffect(() => {
    if (height) goTo(offsets[snap]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap, height]);

  // Tell the map how much of it the sheet covers, so its logo and credits stay
  // visible above the sheet (Mapbox's terms require both). Capped at half height:
  // fully open, the sheet covers the map and the controls go with it.
  useEffect(() => {
    const host = rootRef.current?.parentElement;
    if (!host || !height) return;
    const cap = Math.round(height * 0.5);
    const publish = (v: number) =>
      host.style.setProperty('--sheet-h', `${Math.min(Math.max(panelHeight - v, 0), cap)}px`);
    publish(y.get());
    const stop = y.on('change', publish);
    return () => {
      stop();
      host.style.removeProperty('--sheet-h');
    };
  }, [y, panelHeight, height]);

  const hiddenBelow = offsets[snap];

  return (
    <div ref={rootRef} className={`pointer-events-none absolute inset-x-0 bottom-0 z-30 ${className}`} style={{ height: panelHeight }}>
      <motion.section
        aria-label={label}
        className="pointer-events-auto flex h-full flex-col rounded-t-2xl border-t border-line bg-surface shadow-[var(--shadow-sheet)]"
        style={{ y }}
        drag="y"
        dragListener={false}
        dragControls={drag}
        dragConstraints={{ top: 0, bottom: offsets.peek }}
        dragElastic={0.08}
        dragMomentum={false}
        onDragEnd={(_, info) => {
          const projected = y.get() + info.velocity.y * 0.18;
          const order: Snap[] = ['full', 'half', 'peek'];
          const next = order.reduce((best, s) =>
            Math.abs(offsets[s] - projected) < Math.abs(offsets[best] - projected) ? s : best,
          );
          if (next === snap) goTo(offsets[next]);
          else onSnapChange(next);
        }}
      >
        <div className="shrink-0 touch-none select-none" onPointerDown={(e) => drag.start(e)}>
          <button
            type="button"
            onClick={() => onSnapChange(snap === 'peek' ? 'half' : snap === 'half' ? 'full' : 'peek')}
            className="flex h-6 w-full items-center justify-center"
            aria-label={snap === 'full' ? 'Shrink list' : 'Expand list'}
          >
            <span className="h-1 w-10 rounded-full bg-line-strong" aria-hidden="true" />
          </button>
          {header}
        </div>
        {/* Padding equal to the part hidden below the screen keeps the last rows reachable. */}
        <div
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
          style={{ paddingBottom: `calc(${hiddenBelow}px + env(safe-area-inset-bottom))` }}
          aria-hidden={snap === 'peek' || undefined}
          inert={snap === 'peek' || undefined}
        >
          {children}
        </div>
      </motion.section>
    </div>
  );
}
