'use client';

import { AppShell } from '@/components/layout/app-shell';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { SectionCard } from '@/components/ui/section-card';

export default function NotificationsPage() {
  return (
    <AppShell title="Notifications">
      <DashboardLayout>
        <PageHeader
          title="Notifications"
          subtitle="Stay on top of new messages, approvals, and alumni updates."
        />
        <SectionCard
          title="Coming soon"
          description="We are building a richer notification center for you."
        >
          <EmptyState
            title="No notifications yet"
            description="Check back soon for updates from the alumni community."
          />
        </SectionCard>
      </DashboardLayout>
    </AppShell>
  );
}
