import { createElement, type ReactNode } from 'react';

/** Strong ease-out (same curve as --ease-out-expo in globals.css). */
export const EASE_OUT = [0.16, 1, 0.3, 1] as const;

interface FadeInProps {
  children: ReactNode;
  className?: string;
  /** Kept for API compatibility; content no longer animates in. */
  delay?: number;
  y?: number;
  immediate?: boolean;
  as?: 'div' | 'section' | 'li' | 'article' | 'header';
}

/**
 * Formerly faded content in on scroll. Content now renders immediately:
 * identical section fades were decoration, and they left blank areas on slow
 * phones and in full-page captures. Motion is reserved for state changes.
 */
export function FadeIn({ children, className, as = 'div' }: FadeInProps) {
  return createElement(as, { className }, children);
}
