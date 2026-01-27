import { cn } from '@/lib/utils';

export type SkeletonLoaderProps = {
  rows?: number;
  className?: string;
};

export function SkeletonLoader({ rows = 3, className }: SkeletonLoaderProps) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-border bg-card p-6 shadow-sm',
        className
      )}
      aria-busy="true"
      aria-live="polite"
    >
      <div className="space-y-3">
        <div className="h-4 w-32 rounded-full bg-muted animate-pulse" />
        {Array.from({ length: rows }).map((_, index) => (
          <div
            key={`skeleton-row-${index}`}
            className="h-3 w-full rounded-full bg-muted animate-pulse"
          />
        ))}
      </div>
    </div>
  );
}
