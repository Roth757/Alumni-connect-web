import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type ListItemRowProps = {
  title: ReactNode;
  subtitle?: ReactNode;
  leading?: ReactNode;
  action?: ReactNode;
  className?: string;
  contentClassName?: string;
};

export function ListItemRow({
  title,
  subtitle,
  leading,
  action,
  className,
  contentClassName,
}: ListItemRowProps) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] p-3',
        className
      )}
    >
      <div className={cn('flex min-w-0 items-center gap-3', contentClassName)}>
        {leading ? <div className="shrink-0">{leading}</div> : null}
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-slate-900">
            {title}
          </div>
          {subtitle ? (
            <div className="truncate text-xs text-slate-500">{subtitle}</div>
          ) : null}
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
