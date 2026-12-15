import * as React from 'react';
import { cn } from '@/lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'nocturne' | 'outline' | 'ghost' | 'danger' | 'brass';
  size?: 'sm' | 'md' | 'lg';
}

const VARIANT_CLASSES: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary:
    'bg-brand text-surface hover:bg-brand-hover border border-transparent shadow-xs',
  nocturne:
    'bg-nocturne text-surface hover:bg-nocturne-soft border border-transparent shadow-xs',
  outline:
    'border border-brand-border bg-surface text-foreground hover:border-foreground hover:bg-surface-subtle',
  ghost:
    'border border-transparent bg-transparent text-ink-secondary hover:bg-surface-subtle hover:text-foreground',
  danger:
    'bg-danger text-surface hover:bg-danger/90 border border-transparent shadow-xs',
  brass:
    'bg-brass text-nocturne hover:bg-brass-hover border border-transparent font-semibold shadow-xs',
};

const SIZE_CLASSES: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'h-10 px-3 text-xs',
  md: 'h-11 px-4 text-xs sm:text-[13px]',
  lg: 'h-11 px-6 text-sm',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant = 'primary', size = 'md', type = 'button', ...props },
    ref,
  ) => (
    <button
      ref={ref}
      type={type}
      className={cn(
        'rounded-xl inline-flex cursor-pointer items-center justify-center gap-2 font-semibold tracking-tight transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      )}
      {...props}
    />
  ),
);
Button.displayName = 'Button';
