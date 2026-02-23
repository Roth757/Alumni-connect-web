import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type EmptyStateProps = {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
  className?: string;
  variant?: 'default' | 'panel';
};

export function EmptyState({
  title,
  description,
  action,
  icon,
  className,
  variant = 'default',
}: EmptyStateProps) {
  if (variant === 'panel') {
    return (
      <div
        className={cn(
          'rounded-lg border border-[#E5E7EB] bg-white p-4',
          className
        )}
      >
        <div className="flex items-start gap-3">
          {icon ? (
            <span className="mt-0.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500">
              {icon}
            </span>
          ) : null}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-900">{title}</p>
            {description ? (
              <p className="mt-1 text-sm text-slate-500">{description}</p>
            ) : null}
            {action ? <div className="mt-3">{action}</div> : null}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card/60 px-6 py-8 text-center',
        className
      )}
    >
      {icon ? <div className="text-muted-foreground">{icon}</div> : null}
      <div>
        <p className="text-sm font-semibold text-foreground">{title}</p>
        {description ? (
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
