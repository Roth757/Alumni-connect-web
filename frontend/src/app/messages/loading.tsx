import { SkeletonLoader } from '@/components/ui/skeleton-loader';

export default function MessagesLoading() {
  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4">
      <div className="h-8 w-48 animate-pulse rounded bg-muted" />
      <SkeletonLoader rows={2} />
      <SkeletonLoader rows={2} />
      <SkeletonLoader rows={2} />
    </div>
  );
}
