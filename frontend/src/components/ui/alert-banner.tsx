import React, { type HTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const alertVariants = cva(
  'rounded-xl border px-4 py-3 text-sm shadow-sm',
  {
    variants: {
      variant: {
        info: 'border-primary-100 bg-primary-50 text-primary-900',
        success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
        warning: 'border-amber-200 bg-amber-50 text-amber-800',
        error: 'border-red-200 bg-red-50 text-red-700',
      },
    },
    defaultVariants: {
      variant: 'info',
    },
  }
);

export type AlertBannerProps = HTMLAttributes<HTMLDivElement> &
  VariantProps<typeof alertVariants> & {
    title?: string;
  };

export function AlertBanner({
  title,
  variant,
  className,
  children,
  ...props
}: AlertBannerProps) {
  return (
    <div className={cn(alertVariants({ variant }), className)} {...props}>
      {title ? <p className="font-semibold">{title}</p> : null}
      {children ? (
        <div className={cn(title ? 'mt-1' : '')}>{children}</div>
      ) : null}
    </div>
  );
}
