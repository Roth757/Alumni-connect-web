'use client';

import { useMemo, useState } from 'react';
import { isAxiosError } from 'axios';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/layout/app-shell';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { useProfileMe } from '@/lib/hooks/use-profile-me';
import {
  approveJob,
  getModerationQueue,
  JOBS_QUERY_KEY,
  rejectJob,
  requestRevision,
  type JobPost,
} from '@/lib/hooks/use-api';

type QueueTab = 'pending' | 'needs_revision';

const formatDate = (value?: string | null) => {
  if (!value) return 'No deadline';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return 'No deadline';
  return parsed.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

export default function JobsModerationPage() {
  const queryClient = useQueryClient();
  const { data: profileMe, isLoading: isProfileLoading } = useProfileMe();
  const role = profileMe?.profile?.role || '';
  const canModerate = ['admin', 'moderator'].includes(role);

  const [tab, setTab] = useState<QueueTab>('pending');
  const [feedbackById, setFeedbackById] = useState<Record<number, string>>({});
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [actionJobId, setActionJobId] = useState<number | null>(null);

  const { data: queueItems = [], isLoading } = useQuery<JobPost[]>({
    queryKey: ['jobs', 'moderation', tab],
    queryFn: () => getModerationQueue(tab),
    enabled: canModerate,
    staleTime: 30_000,
  });

  const pendingCount = useMemo(
    () => queueItems.filter((job) => job.status === 'pending').length,
    [queueItems]
  );
  const revisionCount = useMemo(
    () => queueItems.filter((job) => job.status === 'needs_revision').length,
    [queueItems]
  );

  const mutateQueue = async (
    jobId: number,
    action: 'approve' | 'revision' | 'reject'
  ) => {
    setErrorMessage('');
    setSuccessMessage('');
    setActionJobId(jobId);

    try {
      if (action === 'approve') {
        await approveJob(jobId);
        setSuccessMessage('Job approved and published.');
      }
      if (action === 'revision') {
        const feedback = feedbackById[jobId]?.trim();
        if (!feedback) {
          setErrorMessage('Feedback is required when requesting a revision.');
          return;
        }
        await requestRevision(jobId, feedback);
        setSuccessMessage('Revision requested with feedback.');
      }
      if (action === 'reject') {
        const feedback = feedbackById[jobId]?.trim();
        if (!feedback) {
          setErrorMessage('Feedback is required when rejecting a job.');
          return;
        }
        await rejectJob(jobId, feedback);
        setSuccessMessage('Job rejected with feedback.');
      }

      queryClient.invalidateQueries({ queryKey: ['jobs', 'moderation'] });
      queryClient.invalidateQueries({ queryKey: JOBS_QUERY_KEY });
    } catch (error) {
      const fallback = 'Unable to update moderation status.';
      const message = isAxiosError(error)
        ? error.response?.data?.detail || error.response?.data?.error || fallback
        : fallback;
      setErrorMessage(String(message));
    } finally {
      setActionJobId(null);
    }
  };

  if (isProfileLoading) {
    return (
      <AppShell title="Moderation queue">
        <div className="mx-auto w-full max-w-3xl px-4 pb-10 md:px-6">
          <p className="text-sm text-slate-500">Loading moderation access...</p>
        </div>
      </AppShell>
    );
  }

  if (!canModerate) {
    return (
      <AppShell title="Moderation queue">
        <div className="mx-auto w-full max-w-3xl px-4 pb-10 md:px-6">
          <AlertBanner variant="warning" title="Access denied">
            Moderator or admin access is required.
          </AlertBanner>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell title="Moderation queue">
      <div className="mx-auto w-full max-w-5xl space-y-4 px-4 pb-10 md:px-6">
        <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
          <CardHeader>
            <CardTitle className="text-xl font-semibold text-slate-900">Jobs Moderation Queue</CardTitle>
            <p className="text-sm text-slate-500">
              Review pending jobs, approve, or request revisions with clear feedback.
            </p>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="flex flex-wrap gap-2">
              <Button
                variant={tab === 'pending' ? 'default' : 'outline'}
                className="h-9 rounded-full"
                onClick={() => setTab('pending')}
              >
                Pending ({pendingCount})
              </Button>
              <Button
                variant={tab === 'needs_revision' ? 'default' : 'outline'}
                className="h-9 rounded-full"
                onClick={() => setTab('needs_revision')}
              >
                Needs revision ({revisionCount})
              </Button>
            </div>
          </CardContent>
        </Card>

        {errorMessage ? (
          <AlertBanner variant="error" title="Unable to process">
            {errorMessage}
          </AlertBanner>
        ) : null}
        {successMessage ? (
          <AlertBanner variant="success" title="Updated">
            {successMessage}
          </AlertBanner>
        ) : null}

        <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-slate-900">
              {tab === 'pending' ? 'Pending submissions' : 'Revision submissions'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 pt-0">
            {isLoading ? (
              <p className="text-sm text-slate-500">Loading moderation queue...</p>
            ) : queueItems.length === 0 ? (
              <EmptyState
                title="Queue is clear"
                description="No jobs currently require this moderation step."
              />
            ) : (
              queueItems.map((job) => (
                <article key={job.id} className="rounded-xl border border-[#E5E7EB] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900">{job.title}</h2>
                      <p className="text-sm font-medium text-slate-700">{job.company_display}</p>
                      <p className="text-xs text-slate-500">
                        {job.job_type.replace('_', ' ')} | {job.location} | Deadline {formatDate(job.application_deadline)}
                      </p>
                    </div>
                    <span className="rounded-full border border-[#D1D5DB] bg-slate-50 px-2 py-1 text-xs text-slate-600">
                      {job.status.replace('_', ' ')}
                    </span>
                  </div>

                  <p className="mt-2 text-sm text-slate-600">{job.description}</p>

                  <div className="mt-3 space-y-2">
                    <Input
                      value={feedbackById[job.id] || ''}
                      onChange={(event) =>
                        setFeedbackById((previous) => ({
                          ...previous,
                          [job.id]: event.target.value,
                        }))
                      }
                      placeholder="Feedback required for revision/rejection"
                      className="h-10 rounded-xl border-[#E5E7EB]"
                    />

                    <div className="flex flex-wrap gap-2">
                      <Button
                        className="h-9 rounded-full bg-emerald-700 text-white hover:bg-emerald-800"
                        disabled={actionJobId === job.id}
                        onClick={() => mutateQueue(job.id, 'approve')}
                      >
                        Approve
                      </Button>
                      <Button
                        variant="outline"
                        className="h-9 rounded-full border-amber-300 text-amber-700 hover:bg-amber-50"
                        disabled={actionJobId === job.id}
                        onClick={() => mutateQueue(job.id, 'revision')}
                      >
                        Request revision
                      </Button>
                      <Button
                        variant="outline"
                        className="h-9 rounded-full border-rose-300 text-rose-700 hover:bg-rose-50"
                        disabled={actionJobId === job.id}
                        onClick={() => mutateQueue(job.id, 'reject')}
                      >
                        Reject
                      </Button>
                    </div>
                  </div>
                </article>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
