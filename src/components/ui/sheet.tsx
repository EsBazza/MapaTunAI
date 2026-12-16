'use client';

import { AnimatePresence, motion, useDragControls, useReducedMotion } from 'motion/react';
import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useIsDesktop } from '@/hooks/use-media-query';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function noopSubscribe() {
  return () => {};
}

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  /** Sticky action bar at the bottom (stays above the home indicator). */
  footer?: ReactNode;
  /** How it appears from `md` up. Phones always get a bottom sheet. */
  desktop?: 'dialog' | 'side';
  /** Phones: take the full screen (forms with a keyboard). */
  fullScreenOnPhone?: boolean;
}

/**
 * Modal sheet: slides up from the bottom on phones (swipe down to close),
 * a centred dialog or right-hand panel on larger screens. Esc closes it, focus
 * is trapped inside while open and returned to the opener afterwards.
 */
export function Sheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  desktop = 'dialog',
  fullScreenOnPhone = false,
}: SheetProps) {
  const isClient = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const isDesktop = useIsDesktop();
  const reduce = useReducedMotion();
  const drag = useDragControls();
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descId = useId();
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  // Scroll lock, focus in, Esc and Tab trap while open; focus back on close.
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    const raf = requestAnimationFrame(() => {
      const panel = panelRef.current;
      const first = panel?.querySelector<HTMLElement>('[data-autofocus]') ?? panel;
      first?.focus({ preventScroll: true });
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab' || !panelRef.current) return;
      const items = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      opener?.focus?.({ preventScroll: true });
    };
  }, [open]);

  if (typeof document === 'undefined') return null;

  const phone = !isDesktop;
  const side = !phone && desktop === 'side';
  const hidden = reduce
    ? { opacity: 0 }
    : phone
      ? { transform: 'translateY(100%)' }
      : side
        ? { transform: 'translateX(100%)' }
        : { opacity: 0, transform: 'translateY(8px) scale(0.98)' };
  const shown = reduce
    ? { opacity: 1 }
    : phone
      ? { transform: 'translateY(0%)' }
      : side
        ? { transform: 'translateX(0%)' }
        : { opacity: 1, transform: 'translateY(0px) scale(1)' };

  const panelClass = phone
    ? `fixed inset-x-0 bottom-0 flex flex-col rounded-t-2xl bg-surface shadow-[var(--shadow-sheet)] ${
        fullScreenOnPhone ? 'top-[env(safe-area-inset-top)]' : 'max-h-[92dvh]'
      }`
    : side
      ? 'fixed inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-line bg-surface shadow-[var(--shadow-float)]'
      : 'fixed left-1/2 top-1/2 flex max-h-[85dvh] w-[min(36rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 flex-col rounded-xl bg-surface shadow-[var(--shadow-float)]';

  // The portal needs document.body, which only exists in the browser.
  if (!isClient) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70]">
          <motion.div
            className="absolute inset-0 bg-scrim/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            aria-hidden="true"
          />
          {/* Centred dialogs are positioned by a wrapper so motion's transform doesn't fight the centring. */}
          <div className={side || phone ? '' : 'pointer-events-none fixed inset-0 grid place-items-center p-4'}>
            <motion.div
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
              aria-describedby={description ? descId : undefined}
              tabIndex={-1}
              className={
                side || phone
                  ? panelClass
                  : 'pointer-events-auto flex max-h-[85dvh] w-[min(36rem,calc(100vw-2rem))] flex-col rounded-xl bg-surface shadow-[var(--shadow-float)] outline-none'
              }
              style={{ outline: 'none' }}
              initial={hidden}
              animate={shown}
              exit={hidden}
              transition={{ duration: reduce ? 0.12 : 0.28, ease: [0.16, 1, 0.3, 1] }}
              drag={phone && !reduce ? 'y' : false}
              dragListener={false}
              dragControls={drag}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.7 }}
              onDragEnd={(_, info) => {
                if (info.offset.y > 90 || info.velocity.y > 500) onClose();
              }}
            >
              <div
                className={`shrink-0 border-b border-line ${phone ? 'touch-none' : ''}`}
                onPointerDown={(e) => phone && drag.start(e)}
              >
                {phone && <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-line-strong" aria-hidden="true" />}
                <div className="flex items-start gap-3 px-5 pb-3 pt-3 md:pt-4">
                  <div className="min-w-0 flex-1">
                    <h2 id={titleId} className="text-lg font-semibold leading-snug text-ink">
                      {title}
                    </h2>
                    {description && (
                      <p id={descId} className="mt-0.5 text-sm text-ink-muted">
                        {description}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    className="-mr-2 -mt-1 inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-sunken hover:text-ink"
                    aria-label="Close"
                  >
                    <X className="size-5" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
              {footer && <div className="shrink-0 border-t border-line bg-surface px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</div>}
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
