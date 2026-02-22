import { SkeletonLoader } from '@/components/ui/skeleton-loader';

export default function JobsLoading() {
  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4">
      <div className="h-8 w-48 animate-pulse rounded bg-muted" />
      <SkeletonLoader rows={4} />
      <SkeletonLoader rows={4} />
      <SkeletonLoader rows={4} />
    </div>
  );
}
