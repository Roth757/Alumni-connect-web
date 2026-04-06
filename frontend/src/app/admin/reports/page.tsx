'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { AdminPageShell } from '@/components/admin/admin-page-shell';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { SectionCard } from '@/components/ui/section-card';
import { getReportsOverview } from '@/lib/admin-api';

export default function ReportsDashboardPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'reports', 'overview'],
    queryFn: getReportsOverview,
    staleTime: 60_000,
  });

  return (
    <AdminPageShell
      title="Reports Dashboard"
      subtitle="Track user statistics, active connections, job postings, and CSR participation."
      sideContent={
        <SectionCard title="Generated At">
          <p className="text-sm text-muted-foreground">
            {data?.generated_at ? new Date(data.generated_at).toLocaleString() : 'N/A'}
          </p>
        </SectionCard>
      }
      actions={
        <Link href="/admin/reports/csr">
          <Button variant="outline">Open CSR Participation Report</Button>
        </Link>
      }
    >
      {error ? (
        <AlertBanner variant="error" title="Unable to load reports dashboard">
          Please refresh and try again.
        </AlertBanner>
      ) : isLoading ? (
        <SectionCard>
          <p className="text-sm text-muted-foreground">Loading reports...</p>
        </SectionCard>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <MetricCard label="Total users" value={data?.user_statistics.total_users || 0} />
            <MetricCard label="Approved users" value={data?.user_statistics.approved_users || 0} />
            <MetricCard label="Pending users" value={data?.user_statistics.pending_users || 0} />
            <MetricCard label="Suspended users" value={data?.user_statistics.suspended_users || 0} />
          </div>

          <SectionCard title="Operational Metrics">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-sm text-muted-foreground">Active connections</p>
                <p className="text-2xl font-semibold text-slate-900">
                  {data?.active_connections || 0}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-sm text-muted-foreground">Total CSR participations</p>
                <p className="text-2xl font-semibold text-slate-900">
                  {data?.csr_participation.total_participations || 0}
                </p>
              </div>
            </div>
          </SectionCard>

          <SectionCard title="Job Posting Status Breakdown">
            <div className="grid gap-3 md:grid-cols-3">
              {Object.entries(data?.job_postings || {}).map(([status, total]) => (
                <div key={status} className="rounded-xl border border-slate-200 p-4">
                  <p className="text-sm capitalize text-slate-600">{status.replace('_', ' ')}</p>
                  <p className="text-xl font-semibold text-slate-900">{total}</p>
                </div>
              ))}
            </div>
          </SectionCard>

          <SectionCard title="CSR Participation Breakdown">
            <div className="grid gap-3 md:grid-cols-3">
              {Object.entries(data?.csr_participation.participation_by_type || {}).map(
                ([type, total]) => (
                  <div key={type} className="rounded-xl border border-slate-200 p-4">
                    <p className="text-sm capitalize text-slate-600">{type}</p>
                    <p className="text-xl font-semibold text-slate-900">{total}</p>
                  </div>
                )
              )}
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
      <p className="mt-2 text-2xl font-semibold text-slate-900">{value}</p>
    </SectionCard>
  );
}
