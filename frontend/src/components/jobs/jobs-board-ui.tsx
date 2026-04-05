import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from 'react';
import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { ChevronRight } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { JobBadgeTone } from '@/components/jobs/job-board-helpers';

export const jobsSurfaceClass =
  'rounded-[28px] border border-slate-200/90 bg-white shadow-[0_10px_24px_rgba(15,23,42,0.04)]';

const badgeToneClassNames: Record<JobBadgeTone, string> = {
  neutral: 'border-slate-200 bg-white text-slate-700',
  brand: 'border-sky-200 bg-sky-50 text-sky-700',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  warning: 'border-amber-200 bg-amber-50 text-amber-700',
  danger: 'border-rose-200 bg-rose-50 text-rose-700',
  muted: 'border-slate-200 bg-slate-100 text-slate-600',
};

export const jobsToolbarInputClass =
  'h-11 rounded-xl border-slate-200 bg-white px-4 text-sm text-slate-700 shadow-sm placeholder:text-slate-400 focus-visible:ring-primary';

export const jobsToolbarSelectClass =
  'h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-700 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2';

type JobsPanelProps = {
  title?: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
};

type JobsNavItemProps = {
  href?: string;
  onClick?: () => void;
  icon: LucideIcon;
  label: string;
  meta?: ReactNode;
  active?: boolean;
  disabled?: boolean;
};

type JobsStatTileProps = {
  label: string;
  value: number | string;
  helper?: string;
  tone?: 'neutral' | 'brand';
  className?: string;
};

type JobsBadgeProps = {
  children: ReactNode;
  tone?: JobBadgeTone;
  className?: string;
};

type JobsFilterFieldProps = {
  htmlFor: string;
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
};

type JobsToolbarInputProps = InputHTMLAttributes<HTMLInputElement>;
type JobsToolbarSelectProps = SelectHTMLAttributes<HTMLSelectElement>;

export function JobsPanel({
  title,
  description,
  action,
  children,
  className,
  contentClassName,
}: JobsPanelProps) {
  const hasHeader = Boolean(title || description || action);

  return (
    <Card className={cn(jobsSurfaceClass, className)}>
      {hasHeader ? (
        <CardHeader className="space-y-2 px-5 pb-4 pt-5 sm:px-6 sm:pt-6">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              {title ? (
                <CardTitle className="text-base font-semibold leading-6 text-slate-900">
                  {title}
                </CardTitle>
              ) : null}
              {description ? (
                <p className="text-sm leading-6 text-slate-500">
                  {description}
                </p>
              ) : null}
            </div>
            {action ? <div className="shrink-0">{action}</div> : null}
          </div>
        </CardHeader>
      ) : null}
      <CardContent
        className={cn(
          hasHeader ? 'px-5 pb-5 pt-0 sm:px-6 sm:pb-6' : 'p-5 sm:p-6',
          contentClassName
        )}
      >
        {children}
      </CardContent>
    </Card>
  );
}

export function JobsNavItem({
  href,
  onClick,
  icon: Icon,
  label,
  meta,
  active = false,
  disabled = false,
}: JobsNavItemProps) {
  const className = cn(
    'group flex w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
    active
      ? 'border-primary/10 bg-primary/5 text-primary-950'
      : 'border-transparent bg-transparent text-slate-700 hover:border-slate-200 hover:bg-slate-50',
    disabled &&
      'cursor-not-allowed text-slate-400 hover:border-transparent hover:bg-transparent'
  );

  const inner = (
    <>
      <span className="inline-flex min-w-0 items-center gap-3">
        <span
          className={cn(
            'inline-flex h-8 w-8 items-center justify-center rounded-xl border',
            active
              ? 'border-primary/10 bg-white text-primary-800'
              : 'border-slate-200 bg-slate-50 text-slate-500'
          )}
        >
          <Icon className="h-4 w-4" />
        </span>
        <span className="font-medium">{label}</span>
      </span>
      {meta ? (
        <span className="shrink-0">{meta}</span>
      ) : href ? (
        <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5" />
      ) : null}
    </>
  );

  if (href && !disabled) {
    return (
      <Link href={href} className={className}>
        {inner}
      </Link>
    );
  }

  if (onClick && !disabled) {
    return (
      <button type="button" onClick={onClick} className={className}>
        {inner}
      </button>
    );
  }

  return (
    <div className={className} aria-disabled={disabled}>
      {inner}
    </div>
  );
}

export function JobsStatTile({
  label,
  value,
  helper,
  tone = 'neutral',
  className,
}: JobsStatTileProps) {
  return (
    <div
      className={cn(
        'flex h-full min-h-[96px] flex-col rounded-2xl border px-4 py-4 sm:px-5',
        tone === 'brand'
          ? 'border-primary/10 bg-primary/5'
          : 'border-slate-200 bg-slate-50/80',
        className
      )}
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
        {label}
      </p>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 sm:text-[1.75rem]">
        {value}
      </p>
      {helper ? (
        <p className="mt-1 text-[13px] leading-5 text-slate-500">{helper}</p>
      ) : null}
    </div>
  );
}

export function JobsBadge({
  children,
  tone = 'neutral',
  className,
}: JobsBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-[0.01em]',
        badgeToneClassNames[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function JobsFilterField({
  htmlFor,
  label,
  hint,
  children,
  className,
}: JobsFilterFieldProps) {
  return (
    <label
      htmlFor={htmlFor}
      className={cn('flex min-w-0 flex-col gap-2', className)}
    >
      <span className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
        {label}
      </span>
      {children}
      {hint ? (
        <span className="text-xs leading-5 text-slate-500">{hint}</span>
      ) : null}
    </label>
  );
}

export function JobsToolbarInput({
  className,
  ...props
}: JobsToolbarInputProps) {
  return <input className={cn(jobsToolbarInputClass, className)} {...props} />;
}

export function JobsToolbarSelect({
  className,
  children,
  ...props
}: JobsToolbarSelectProps) {
  return (
    <select className={cn(jobsToolbarSelectClass, className)} {...props}>
      {children}
    </select>
  );
}

export function JobsGhostButton({
  className,
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50',
        className
      )}
      {...props}
    />
  );
}
