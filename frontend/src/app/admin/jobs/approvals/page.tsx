'use client';

import { useState } from 'react';
import { isAxiosError } from 'axios';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminPageShell } from '@/components/admin/admin-page-shell';
import { formatDate } from '@/components/admin/admin-utils';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SectionCard } from '@/components/ui/section-card';
import {
  approveJobAdmin,
  getJobApprovalQueue,
  rejectJobAdmin,
  requestJobRevisionAdmin,
} from '@/lib/admin-api';

export default function JobApprovalsPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'pending' | 'needs_revision'>('pending');
  const [feedbackById, setFeedbackById] = useState<Record<number, string>>({});
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );

  const { data: jobs = [], isLoading, error } = useQuery({
    queryKey: ['admin', 'jobs', 'approvals', tab],
    queryFn: () => getJobApprovalQueue(tab),
  });

  const actionMutation = useMutation({
    mutationFn: ({
      jobId,
      action,
    }: {
      jobId: number;
      action: 'approve' | 'reject' | 'revision';
    }) => {
      const feedback = (feedbackById[jobId] || '').trim();
      if (action === 'approve') {
        return approveJobAdmin(jobId, feedback);
      }
      if (action === 'reject') {
        return rejectJobAdmin(jobId, feedback);
      }
      return requestJobRevisionAdmin(jobId, feedback);
    },
    onSuccess: (_, variables) => {
      setMessage({
        type: 'success',
        text:
          variables.action === 'approve'
            ? 'Job approved.'
            : variables.action === 'reject'
            ? 'Job rejected.'
            : 'Revision requested.',
      });
      queryClient.invalidateQueries({ queryKey: ['admin', 'jobs'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    },
    onError: (error) => {
      setMessage({ type: 'error', text: extractError(error, 'Unable to update job status.') });
    },
  });

  const handleAction = (jobId: number, action: 'approve' | 'reject' | 'revision') => {
    const feedback = (feedbackById[jobId] || '').trim();
    if ((action === 'reject' || action === 'revision') && !feedback) {
      setMessage({
        type: 'error',
        text: 'Feedback is required for reject and revision actions.',
      });
      return;
    }
    actionMutation.mutate({ jobId, action });
  };

  return (
    <AdminPageShell
      title="Job Posting Approval Queue"
      subtitle="Approve pending job postings, reject inappropriate listings, or request revisions."
      sideContent={
        <SectionCard title="Queue Overview">
          <p className="text-sm text-muted-foreground">Current tab count: {jobs.length}</p>
        </SectionCard>
      }
    >
      <div className="space-y-4">
        {message ? (
          <AlertBanner variant={message.type === 'error' ? 'error' : 'success'}>
            {message.text}
          </AlertBanner>
        ) : null}

        {error ? (
          <AlertBanner variant="error" title="Unable to load job queue">
            {extractError(error, 'Unable to fetch job approvals.')}
          </AlertBanner>
        ) : null}

        <SectionCard title="Queue Filter">
          <div className="flex flex-wrap gap-2">
            <Button
              variant={tab === 'pending' ? 'default' : 'outline'}
              onClick={() => setTab('pending')}
            >
              Pending
            </Button>
            <Button
              variant={tab === 'needs_revision' ? 'default' : 'outline'}
              onClick={() => setTab('needs_revision')}
            >
              Needs Revision
            </Button>
          </div>
        </SectionCard>

        <SectionCard title="Jobs Awaiting Review">
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading job approval queue...</p>
          ) : jobs.length === 0 ? (
            <p className="text-sm text-muted-foreground">No jobs currently require review.</p>
          ) : (
            <div className="space-y-3">
              {jobs.map((job) => (
                <article key={job.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="space-y-1">
                    <p className="font-semibold text-slate-900">{job.title}</p>
                    <p className="text-sm text-slate-600">{job.company_display}</p>
                    <p className="text-xs text-slate-500">
                      {job.location} | {job.job_type.replace('_', ' ')} | Deadline: {formatDate(job.application_deadline)}
                    </p>
                    <p className="mt-2 text-sm text-slate-700">{job.description}</p>
                  </div>
                  <div className="mt-3 space-y-2">
                    <Input
                      value={feedbackById[job.id] || ''}
                      onChange={(event) =>
                        setFeedbackById((prev) => ({ ...prev, [job.id]: event.target.value }))
                      }
                      placeholder="Review feedback"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        onClick={() => handleAction(job.id, 'approve')}
                        disabled={actionMutation.isPending}
                      >
                        Approve
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => handleAction(job.id, 'revision')}
                        disabled={actionMutation.isPending}
                      >
                        Request Revision
                      </Button>
                      <Button
                        variant="destructive"
                        onClick={() => handleAction(job.id, 'reject')}
                        disabled={actionMutation.isPending}
                      >
                        Reject
                      </Button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </AdminPageShell>
  );
}

function extractError(error: unknown, fallback: string) {
  if (isAxiosError(error)) {
    return error.response?.data?.detail || error.response?.data?.error || fallback;
  }
  return fallback;
}
