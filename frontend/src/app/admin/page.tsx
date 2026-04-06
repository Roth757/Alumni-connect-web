'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { AdminPageShell } from '@/components/admin/admin-page-shell';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { SectionCard } from '@/components/ui/section-card';
import { getAdminDashboardOverview } from '@/lib/admin-api';

export default function AdminDashboardPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'dashboard', 'overview'],
    queryFn: getAdminDashboardOverview,
    staleTime: 30_000,
  });

  return (
    <AdminPageShell
      title="Admin Dashboard"
      subtitle="Monitor operations, moderation queues, and platform safety from one place."
      sideContent={
        <SectionCard title="Operational Focus" description="High-priority queues">
          <div className="space-y-2 text-sm">
            <p>Pending registrations: {data?.queues.pending_registrations ?? '-'}</p>
            <p>Flagged content: {(data?.queues.flagged_post_reports || 0) + (data?.queues.flagged_message_reports || 0)}</p>
            <p>Job approvals: {data?.queues.job_approval_queue ?? '-'}</p>
          </div>
        </SectionCard>
      }
    >
      {isLoading ? (
        <SectionCard>
          <p className="text-sm text-muted-foreground">Loading dashboard metrics...</p>
        </SectionCard>
      ) : error ? (
        <AlertBanner variant="error" title="Unable to load dashboard">
          Please refresh the page or try again shortly.
        </AlertBanner>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <MetricCard label="Total users" value={data?.user_statistics.total ?? 0} />
            <MetricCard label="Approved users" value={data?.user_statistics.approved ?? 0} />
            <MetricCard label="Active connections" value={data?.active_connections ?? 0} />
            <MetricCard
              label="CSR participation"
              value={data?.csr_participation.total ?? 0}
            />
          </div>

          <SectionCard title="Queue Summary" description="Items requiring attention">
            <div className="grid gap-3 md:grid-cols-3">
              <QueueTile
                label="Registration approvals"
                value={data?.queues.pending_registrations ?? 0}
                href="/admin/users/approvals"
              />
              <QueueTile
                label="Flagged post reports"
                value={data?.queues.flagged_post_reports ?? 0}
                href="/admin/moderation/flagged"
              />
              <QueueTile
                label="Flagged message reports"
                value={data?.queues.flagged_message_reports ?? 0}
                href="/admin/moderation/flagged"
              />
              <QueueTile
                label="Job approval queue"
                value={data?.queues.job_approval_queue ?? 0}
                href="/admin/jobs/approvals"
              />
              <QueueTile
                label="Suspended accounts"
                value={data?.user_statistics.suspended ?? 0}
                href="/admin/users/suspended"
              />
            </div>
          </SectionCard>

          <SectionCard
            title="Operational Sections"
            description="Open a specific panel to continue administrative workflows."
          >
            <div className="flex flex-wrap gap-2">
              <Link href="/admin/users">
                <Button variant="outline">User Management</Button>
              </Link>
              <Link href="/admin/moderation">
                <Button variant="outline">Moderation Dashboard</Button>
              </Link>
              <Link href="/admin/reports">
                <Button variant="outline">Reports Dashboard</Button>
              </Link>
              <Link href="/admin/settings">
                <Button variant="outline">System Settings</Button>
              </Link>
              <Link href="/admin/audit-log">
                <Button variant="outline">Audit Log</Button>
              </Link>
            </div>
          </SectionCard>
        </div>
      )}
    </AdminPageShell>
  );
}

function MetricCard({ label, value }: { label: string; value: number }) {
  return (
    <SectionCard>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-foreground">{value}</p>
    </SectionCard>
  );
}

function QueueTile({
  label,
  value,
  href,
}: {
  label: string;
  value: number;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="rounded-xl border border-slate-200 bg-white px-4 py-3 transition-colors hover:bg-slate-50"
    >
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-semibold text-slate-900">{value}</p>
    </Link>
  );
}
