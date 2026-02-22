import { SkeletonLoader } from '@/components/ui/skeleton-loader';

export default function MentorshipLoading() {
  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4">
      <div className="h-8 w-48 animate-pulse rounded bg-muted" />
      <div className="grid gap-4 md:grid-cols-2">
        <SkeletonLoader rows={3} />
        <SkeletonLoader rows={3} />
        <SkeletonLoader rows={3} />
        <SkeletonLoader rows={3} />
      </div>
    </div>
  );
}
