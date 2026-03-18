'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { AdminPageShell } from '@/components/admin/admin-page-shell';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { SectionCard } from '@/components/ui/section-card';
import { getFlaggedContentQueue, getJobApprovalQueue } from '@/lib/admin-api';

export default function ModerationDashboardPage() {
  const {
    data: flagged = [],
    isLoading: flaggedLoading,
    error: flaggedError,
  } = useQuery({
    queryKey: ['admin', 'moderation', 'flagged'],
    queryFn: () => getFlaggedContentQueue(),
  });

  const { data: jobs = [], isLoading: jobsLoading } = useQuery({
    queryKey: ['admin', 'jobs', 'approvals'],
    queryFn: () => getJobApprovalQueue(),
  });

  const postReports = flagged.filter((item) => item.source === 'post_report').length;
  const messageReports = flagged.filter((item) => item.source === 'message_report').length;

  return (
    <AdminPageShell
      title="Content Moderation Dashboard"
      subtitle="Review flagged content, monitor open moderation queues, and enforce platform safety actions."
      sideContent={
        <SectionCard title="Queue Status">
          <p className="text-sm text-muted-foreground">Flagged reports: {flagged.length}</p>
          <p className="text-sm text-muted-foreground">Job approvals: {jobs.length}</p>
        </SectionCard>
      }
    >
      <div className="space-y-4">
        {flaggedError ? (
          <AlertBanner variant="error" title="Unable to load moderation dashboard">
            Please refresh and try again.
          </AlertBanner>
        ) : null}

        <div className="grid gap-4 md:grid-cols-3">
          <SectionCard title="Flagged Content" description="Open items requiring review.">
            <p className="text-3xl font-semibold text-slate-900">
              {flaggedLoading ? '...' : flagged.length}
            </p>
            <div className="mt-3 text-xs text-slate-500">
              <p>Post reports: {postReports}</p>
              <p>Message reports: {messageReports}</p>
            </div>
            <div className="mt-3">
              <Link href="/admin/moderation/flagged">
                <Button size="sm">Open flagged queue</Button>
              </Link>
            </div>
          </SectionCard>

          <SectionCard title="Job Approval Queue" description="Pending moderation for job posts.">
            <p className="text-3xl font-semibold text-slate-900">
              {jobsLoading ? '...' : jobs.length}
            </p>
            <div className="mt-3">
              <Link href="/admin/jobs/approvals">
                <Button size="sm" variant="outline">
                  Open job queue
                </Button>
              </Link>
            </div>
          </SectionCard>

          <SectionCard title="Escalation Workflow" description="Use audit trail for sensitive decisions.">
            <p className="text-sm text-muted-foreground">
              Every moderation action is logged. Use clear reasons when deleting content or dismissing high-risk flags.
            </p>
            <div className="mt-3">
              <Link href="/admin/audit-log">
                <Button size="sm" variant="outline">
                  View audit log
                </Button>
              </Link>
            </div>
          </SectionCard>
        </div>
      </div>
    </AdminPageShell>
  );
}
