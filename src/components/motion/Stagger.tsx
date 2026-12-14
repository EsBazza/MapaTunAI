import { createElement, type ReactNode } from 'react';

interface StaggerProps {
  children: ReactNode;
  className?: string;
  /** Kept for API compatibility; lists no longer cascade in. */
  gap?: number;
  immediate?: boolean;
  as?: 'div' | 'ul' | 'ol' | 'section';
}

/** A plain list container. Lists render at once; motion is for state changes only. */
export function Stagger({ children, className, as = 'div' }: StaggerProps) {
  return createElement(as, { className }, children);
}

interface StaggerItemProps {
  children: ReactNode;
  className?: string;
  as?: 'div' | 'li' | 'article';
}

export function StaggerItem({ children, className, as = 'div' }: StaggerItemProps) {
  return createElement(as, { className }, children);
}
