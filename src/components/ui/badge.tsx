import * as React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?:
    | 'default'
    | 'brand'
    | 'success'
    | 'warning'
    | 'danger'
    | 'nocturne'
    | 'outline';
}

const VARIANT_CLASSES: Record<NonNullable<BadgeProps['variant']>, string> = {
  default: 'border border-brand-border bg-surface-subtle text-foreground',
  brand: 'border border-brand/25 bg-brand-soft text-brand',
  success: 'border border-success-border bg-success-soft text-success',
  warning: 'border border-warning-border bg-warning-soft text-warning',
  danger: 'border border-danger-border bg-danger-soft text-danger',
  nocturne: 'border border-nocturne bg-nocturne text-surface',
  outline: 'border border-foreground/25 bg-transparent text-foreground',
};

export function Badge({
  className,
  variant = 'default',
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 font-mono text-[11px] font-semibold tracking-tight',
        VARIANT_CLASSES[variant],
        className,
      )}
      {...props}
    />
  );
}
