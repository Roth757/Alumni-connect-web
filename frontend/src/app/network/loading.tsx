import { SkeletonLoader } from '@/components/ui/skeleton-loader';

export default function NetworkLoading() {
  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4">
      <div className="h-8 w-48 animate-pulse rounded bg-muted" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <SkeletonLoader rows={2} />
        <SkeletonLoader rows={2} />
        <SkeletonLoader rows={2} />
        <SkeletonLoader rows={2} />
        <SkeletonLoader rows={2} />
        <SkeletonLoader rows={2} />
      </div>
    </div>
  );
}
