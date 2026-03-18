'use client';

import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { AdminQuickLinksCard } from '@/components/admin/admin-quick-links';
import { AlertBanner } from '@/components/ui/alert-banner';
import { PageHeader } from '@/components/ui/page-header';
import { SkeletonLoader } from '@/components/ui/skeleton-loader';
import { useProfileMe } from '@/lib/hooks/use-profile-me';

export type AdminPageShellProps = {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  sideContent?: ReactNode;
  requireAdmin?: boolean;
};

const canAccessAdminPanel = (role?: string | null) =>
  role === 'admin' || role === 'moderator';

export function AdminPageShell({
  title,
  subtitle,
  actions,
  children,
  sideContent,
  requireAdmin = false,
}: AdminPageShellProps) {
  const { data: profileMe, isLoading } = useProfileMe();
  const role = profileMe?.profile?.role || '';
  const canAccess = canAccessAdminPanel(role);
  const canAccessThisPage = canAccess && (!requireAdmin || role === 'admin');

  return (
    <AppShell title={title}>
      <DashboardLayout
        rightSidebar={
          <div className="space-y-4">
            {sideContent}
            <AdminQuickLinksCard />
          </div>
        }
      >
        <PageHeader title={title} subtitle={subtitle} actions={actions} />

        {isLoading ? (
          <SkeletonLoader rows={5} />
        ) : !canAccessThisPage ? (
          <AlertBanner variant="warning" title="Access denied">
            {requireAdmin
              ? 'Only admin accounts can access this section.'
              : 'Admin or content moderator access is required.'}
          </AlertBanner>
        ) : (
          children
        )}
      </DashboardLayout>
    </AppShell>
  );
}
