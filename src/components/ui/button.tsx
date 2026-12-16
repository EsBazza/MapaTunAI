import Link from '@/i18n/link';
import type { ComponentProps, ReactNode } from 'react';

/**
 * primary: blue, the main action on white. amber: the main action on a navy band.
 * outline-inverse: the second action on a navy band.
 */
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'inverse' | 'amber' | 'outline-inverse';
export type ButtonSize = 'md' | 'sm' | 'lg';

const BASE =
  'press inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg font-semibold transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-on-fill hover:bg-accent-hover',
  secondary: 'border border-line-strong bg-surface text-ink hover:bg-sunken',
  ghost: 'text-ink-muted hover:bg-sunken hover:text-ink',
  danger: 'bg-signal text-on-fill hover:bg-signal/90',
  inverse: 'bg-white text-navy-950 hover:bg-white/90',
  amber: 'bg-amber text-navy-950 hover:bg-amber-hover',
  'outline-inverse': 'border border-white/45 text-white hover:border-white/70 hover:bg-white/10',
};

const SIZES: Record<ButtonSize, string> = {
  sm: 'min-h-10 px-3 text-sm',
  md: 'min-h-11 px-4 text-sm',
  lg: 'min-h-12 px-5 text-base',
};

export function buttonClass(variant: ButtonVariant = 'primary', size: ButtonSize = 'md', className = '') {
  return `${BASE} ${VARIANTS[variant]} ${SIZES[size]} ${className}`;
}

type CommonProps = { variant?: ButtonVariant; size?: ButtonSize; className?: string; children: ReactNode };

export function Button({
  variant,
  size,
  className,
  type = 'button',
  ...rest
}: CommonProps & Omit<ComponentProps<'button'>, 'className'>) {
  return <button type={type} className={buttonClass(variant, size, className)} {...rest} />;
}

/** A link that looks like a button. External links open in a new tab. */
export function ButtonLink({
  variant,
  size,
  className,
  href,
  external,
  ...rest
}: CommonProps & { href: string; external?: boolean } & Omit<ComponentProps<'a'>, 'className' | 'href'>) {
  const cls = buttonClass(variant, size, className);
  if (external) return <a href={href} target="_blank" rel="noopener noreferrer" className={cls} {...rest} />;
  return <Link href={href} className={cls} {...rest} />;
}
