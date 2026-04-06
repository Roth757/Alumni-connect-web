import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { ApprovalBanner } from '@/components/layout/approval-banner';

export type DashboardLayoutProps = {
  children: ReactNode;
  rightSidebar?: ReactNode;
  leftSidebar?: ReactNode;
  className?: string;
};

export function DashboardLayout({
  children,
  rightSidebar,
  leftSidebar,
  className,
}: DashboardLayoutProps) {
  const hasLeftSidebar = Boolean(leftSidebar);
  const hasRightSidebar = Boolean(rightSidebar);

  return (
    <section className={cn('w-full px-4 pb-12 md:px-6 xl:px-8', className)}>
      <div
        className={cn(
          'grid gap-2',
          hasLeftSidebar &&
            hasRightSidebar &&
            'md:grid-cols-[260px_minmax(0,1fr)] lg:grid-cols-[260px_minmax(0,1fr)_320px] xl:grid-cols-[280px_minmax(0,1fr)_360px]',
          hasLeftSidebar &&
            !hasRightSidebar &&
            'md:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[280px_minmax(0,1fr)]',
          !hasLeftSidebar &&
            hasRightSidebar &&
            'lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_360px]'
        )}
      >
        {hasLeftSidebar ? <div className="hidden md:block">{leftSidebar}</div> : null}
        <div className="min-w-0 space-y-6">
          <ApprovalBanner />
          {children}
        </div>
        {hasRightSidebar ? <div className="hidden lg:block">{rightSidebar}</div> : null}
      </div>
      {hasRightSidebar ? (
        <div className="mt-6 lg:hidden">{rightSidebar}</div>
      ) : null}
    </section>
  );
}
