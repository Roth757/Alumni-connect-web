import { SkeletonLoader } from '@/components/ui/skeleton-loader';

export default function HomeLoading() {
  return (
    <div className="mx-auto max-w-2xl space-y-4 p-4">
      <SkeletonLoader rows={4} />
      <SkeletonLoader rows={4} />
      <SkeletonLoader rows={3} />
    </div>
  );
}
