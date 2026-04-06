import { SkeletonLoader } from '@/components/ui/skeleton-loader';

export default function NetworkLoading() {
  return (
    <div className="mx-auto max-w-[1408px] space-y-5 p-4 md:p-6">
      <div className="h-40 animate-pulse rounded-[20px] border border-slate-200 bg-white shadow-sm shadow-slate-200/50" />
      <div className="grid gap-5 xl:grid-cols-[280px_minmax(0,1fr)_296px]">
        <div className="hidden xl:block">
          <SkeletonLoader rows={4} />
        </div>
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <SkeletonLoader rows={2} />
            <SkeletonLoader rows={2} />
            <SkeletonLoader rows={2} />
          </div>
          <SkeletonLoader rows={4} />
          <SkeletonLoader rows={4} />
        </div>
        <div className="hidden xl:block">
          <SkeletonLoader rows={4} />
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:hidden">
        <SkeletonLoader rows={2} />
        <SkeletonLoader rows={2} />
      </div>
    </div>
  );
}
