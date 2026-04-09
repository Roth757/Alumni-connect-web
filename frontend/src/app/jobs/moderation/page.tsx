'use client';

import { useMemo, useState } from 'react';
import { isAxiosError } from 'axios';
import type { JSONContent } from '@tiptap/react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/layout/app-shell';
import { RichTextContent } from '@/components/rich-text/rich-text-content';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { useProfileMe } from '@/lib/hooks/use-profile-me';
import {
  approveJob,
  approveCompany,
  COMPANIES_QUERY_KEY,
  deleteJob,
  getCompanyModerationQueue,
  getModerationQueue,
  JOBS_QUERY_KEY,
  rejectCompany,
  rejectJob,
  requestRevision,
  type Company,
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

const reviewerLabel = (
  detail?: {
    user?: { first_name?: string; last_name?: string; username?: string };
  } | null
) => {
  const first = detail?.user?.first_name || '';
  const last = detail?.user?.last_name || '';
  const full = `${first} ${last}`.trim();
  return full || detail?.user?.username || '';
};

export default function JobsModerationPage() {
  const queryClient = useQueryClient();
  const { data: profileMe, isLoading: isProfileLoading } = useProfileMe();
  const role = profileMe?.profile?.role || '';
  const isAdmin = role === 'admin';
  const canModerate = ['admin', 'moderator'].includes(role);

  const [tab, setTab] = useState<QueueTab>('pending');
  const [feedbackById, setFeedbackById] = useState<Record<number, string>>({});
  const [companyFeedbackById, setCompanyFeedbackById] = useState<
    Record<number, string>
  >({});
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [actionJobId, setActionJobId] = useState<number | null>(null);
  const [actionCompanyId, setActionCompanyId] = useState<number | null>(null);

  const { data: queueItems = [], isLoading } = useQuery<JobPost[]>({
    queryKey: ['jobs', 'moderation', tab],
    queryFn: () => getModerationQueue(tab),
    enabled: canModerate,
    staleTime: 30_000,
  });
  const { data: pendingQueue = [] } = useQuery<JobPost[]>({
    queryKey: ['jobs', 'moderation', 'pending'],
    queryFn: () => getModerationQueue('pending'),
    enabled: canModerate,
    staleTime: 30_000,
  });
  const { data: revisionQueue = [] } = useQuery<JobPost[]>({
    queryKey: ['jobs', 'moderation', 'needs_revision'],
    queryFn: () => getModerationQueue('needs_revision'),
    enabled: canModerate,
    staleTime: 30_000,
  });

  const { data: companyQueue = [], isLoading: isCompanyQueueLoading } =
    useQuery<Company[]>({
      queryKey: ['companies', 'moderation', 'queue'],
      queryFn: getCompanyModerationQueue,
      enabled: canModerate,
      staleTime: 30_000,
    });

  const pendingCount = useMemo(() => pendingQueue.length, [pendingQueue]);
  const revisionCount = useMemo(() => revisionQueue.length, [revisionQueue]);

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
      setFeedbackById((previous) => ({ ...previous, [jobId]: '' }));
    } catch (error) {
      const fallback = 'Unable to update moderation status.';
      const message = isAxiosError(error)
        ? error.response?.data?.detail ||
          error.response?.data?.error ||
          fallback
        : fallback;
      setErrorMessage(String(message));
    } finally {
      setActionJobId(null);
    }
  };

  const deleteQueueJob = async (jobId: number) => {
    const shouldDelete = window.confirm(
      'Delete this job posting? This action cannot be undone.'
    );
    if (!shouldDelete) return;

    setErrorMessage('');
    setSuccessMessage('');
    setActionJobId(jobId);

    try {
      await deleteJob(jobId);
      queryClient.invalidateQueries({ queryKey: ['jobs', 'moderation'] });
      queryClient.invalidateQueries({ queryKey: JOBS_QUERY_KEY });
      setSuccessMessage('Job deleted successfully.');
      setFeedbackById((previous) => ({ ...previous, [jobId]: '' }));
    } catch (error) {
      const fallback = 'Unable to delete this job.';
      const message = isAxiosError(error)
        ? error.response?.data?.detail ||
          error.response?.data?.error ||
          fallback
        : fallback;
      setErrorMessage(String(message));
    } finally {
      setActionJobId(null);
    }
  };

  const mutateCompanyQueue = async (
    companyId: number,
    action: 'approve' | 'reject'
  ) => {
    setErrorMessage('');
    setSuccessMessage('');
    setActionCompanyId(companyId);
    try {
      const feedback = companyFeedbackById[companyId]?.trim() || '';
      if (action === 'approve') {
        await approveCompany(companyId, feedback);
        setSuccessMessage('Partner company approved.');
      } else {
        if (!feedback) {
          setErrorMessage('Feedback is required when rejecting a company.');
          return;
        }
        await rejectCompany(companyId, feedback);
        setSuccessMessage('Partner company rejected with feedback.');
      }
      queryClient.invalidateQueries({ queryKey: ['companies', 'moderation'] });
      queryClient.invalidateQueries({ queryKey: COMPANIES_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: JOBS_QUERY_KEY });
      setCompanyFeedbackById((previous) => ({ ...previous, [companyId]: '' }));
    } catch (error) {
      const fallback = 'Unable to update company moderation status.';
      const message = isAxiosError(error)
        ? error.response?.data?.detail ||
          error.response?.data?.error ||
          fallback
        : fallback;
      setErrorMessage(String(message));
    } finally {
      setActionCompanyId(null);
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
            <CardTitle className="text-xl font-semibold text-slate-900">
              Jobs Moderation Queue
            </CardTitle>
            <p className="text-sm text-slate-500">
              Review pending jobs, approve, or request revisions with clear
              feedback.
            </p>
            <p className="text-xs text-slate-500">
              Responsibility: admins/moderators approve or reject jobs and
              partner company requests.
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
              {tab === 'pending'
                ? 'Pending submissions'
                : 'Revision submissions'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 pt-0">
            {isLoading ? (
              <p className="text-sm text-slate-500">
                Loading moderation queue...
              </p>
            ) : queueItems.length === 0 ? (
              <EmptyState
                title="Queue is clear"
                description="No jobs currently require this moderation step."
              />
            ) : (
              queueItems.map((job) => (
                <article
                  key={job.id}
                  className="rounded-xl border border-[#E5E7EB] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900">
                        {job.title}
                      </h2>
                      <p className="text-sm font-medium text-slate-700">
                        {job.company_display}
                      </p>
                      <p className="text-xs text-slate-500">
                        {job.job_type.replace('_', ' ')} | {job.location} |
                        Deadline {formatDate(job.application_deadline)}
                      </p>
                    </div>
                    <span className="rounded-full border border-[#D1D5DB] bg-slate-50 px-2 py-1 text-xs text-slate-600">
                      {job.status.replace('_', ' ')}
                    </span>
                  </div>

                  {job.description_rich ? (
                    <div className="mt-2">
                      <RichTextContent
                        content={job.description_rich as JSONContent}
                        className="border-[#E5E7EB] bg-slate-50"
                      />
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-slate-600">
                      {job.description}
                    </p>
                  )}
                  {job.review_feedback ? (
                    <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                      <p className="font-semibold">Latest review feedback</p>
                      <p>{job.review_feedback}</p>
                      {job.reviewed_at ? (
                        <p className="mt-1 text-[11px] text-amber-700">
                          Reviewed {formatDate(job.reviewed_at)}{' '}
                          {reviewerLabel(job.reviewed_by_detail)
                            ? `by ${reviewerLabel(job.reviewed_by_detail)}`
                            : ''}
                        </p>
                      ) : null}
                    </div>
                  ) : null}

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
                      {isAdmin ? (
                        <Button
                          variant="outline"
                          className="h-9 rounded-full border-rose-300 text-rose-700 hover:bg-rose-50"
                          disabled={actionJobId === job.id}
                          onClick={() => void deleteQueueJob(job.id)}
                        >
                          Delete
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </article>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-slate-900">
              Partner company moderation queue
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 pt-0">
            {isCompanyQueueLoading ? (
              <p className="text-sm text-slate-500">Loading company queue...</p>
            ) : companyQueue.length === 0 ? (
              <EmptyState
                title="No company approvals pending"
                description="New partner company requests will appear here."
              />
            ) : (
              companyQueue.map((company) => (
                <article
                  key={company.id}
                  className="rounded-xl border border-[#E5E7EB] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900">
                        {company.name}
                      </h2>
                      <p className="text-sm text-slate-500">
                        {company.contact_email}
                      </p>
                      {company.website ? (
                        <p className="text-xs text-slate-500">
                          {company.website}
                        </p>
                      ) : null}
                      {company.review_feedback ? (
                        <p className="mt-1 text-xs text-slate-600">
                          Previous feedback: {company.review_feedback}
                        </p>
                      ) : null}
                    </div>
                    <span className="rounded-full border border-[#D1D5DB] bg-slate-50 px-2 py-1 text-xs text-slate-700">
                      {company.status}
                    </span>
                  </div>

                  <div className="mt-3 space-y-2">
                    <Input
                      value={companyFeedbackById[company.id] || ''}
                      onChange={(event) =>
                        setCompanyFeedbackById((previous) => ({
                          ...previous,
                          [company.id]: event.target.value,
                        }))
                      }
                      placeholder="Feedback (required for rejection)"
                      className="h-10 rounded-xl border-[#E5E7EB]"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        className="h-9 rounded-full bg-emerald-700 text-white hover:bg-emerald-800"
                        disabled={actionCompanyId === company.id}
                        onClick={() =>
                          mutateCompanyQueue(company.id, 'approve')
                        }
                      >
                        Approve
                      </Button>
                      <Button
                        variant="outline"
                        className="h-9 rounded-full border-rose-300 text-rose-700 hover:bg-rose-50"
                        disabled={actionCompanyId === company.id}
                        onClick={() => mutateCompanyQueue(company.id, 'reject')}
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
