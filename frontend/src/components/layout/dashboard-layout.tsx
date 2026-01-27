import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { ApprovalBanner } from '@/components/layout/approval-banner';
import { LeftSidebar } from '@/components/layout/left-sidebar';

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
  return (
    <section className={cn('w-full px-4 pb-12 md:px-6 xl:px-8', className)}>
      <div className="grid gap-6 md:grid-cols-[260px_minmax(0,1fr)] lg:grid-cols-[260px_minmax(0,1fr)_320px] xl:grid-cols-[280px_minmax(0,1fr)_360px]">
        <div className="hidden md:block">
          {leftSidebar || <LeftSidebar />}
        </div>
        <div className="min-w-0 space-y-6">
          <ApprovalBanner />
          {children}
        </div>
        <div className="hidden lg:block">
          {rightSidebar ? rightSidebar : null}
        </div>
      </div>
      {rightSidebar ? (
        <div className="mt-6 lg:hidden">{rightSidebar}</div>
      ) : null}
    </section>
  );
}
