'use client';

import Link from 'next/link';
import { useState } from 'react';
import { isAxiosError } from 'axios';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/layout/app-shell';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import {
  getEmployerJobs,
  JOBS_QUERY_KEY,
  markJobFilled,
  submitJob,
  type JobPost,
} from '@/lib/hooks/use-api';
import { cn } from '@/lib/utils';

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

export default function EmployerJobsPage() {
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [actionJobId, setActionJobId] = useState<number | null>(null);

  const { data: jobs = [], isLoading } = useQuery<JobPost[]>({
    queryKey: ['jobs', 'employer'],
    queryFn: getEmployerJobs,
    staleTime: 30_000,
  });

  const performAction = async (jobId: number, action: 'resubmit' | 'filled') => {
    setErrorMessage('');
    setSuccessMessage('');
    setActionJobId(jobId);

    try {
      if (action === 'resubmit') {
        await submitJob(jobId);
        setSuccessMessage('Job re-submitted for approval.');
      }
      if (action === 'filled') {
        await markJobFilled(jobId);
        setSuccessMessage('Job marked as filled.');
      }
      queryClient.invalidateQueries({ queryKey: ['jobs', 'employer'] });
      queryClient.invalidateQueries({ queryKey: JOBS_QUERY_KEY });
    } catch (error) {
      const fallback = 'Unable to update this job.';
      const message = isAxiosError(error)
        ? error.response?.data?.detail || error.response?.data?.error || fallback
        : fallback;
      setErrorMessage(String(message));
    } finally {
      setActionJobId(null);
    }
  };

  return (
    <AppShell title="Employer dashboard">
      <div className="mx-auto w-full max-w-5xl space-y-4 px-4 pb-10 md:px-6">
        <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="text-xl font-semibold text-slate-900">Employer Dashboard</CardTitle>
                <p className="text-sm text-slate-500">
                  Manage your job posts and review incoming applications.
                </p>
              </div>
              <Link href="/jobs/new">
                <Button className="h-10 rounded-full bg-primary-800 text-white hover:bg-primary-900">
                  Post a Job
                </Button>
              </Link>
            </div>
          </CardHeader>
        </Card>

        {errorMessage ? (
          <AlertBanner variant="error" title="Action failed">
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
            <CardTitle className="text-lg font-semibold text-slate-900">My Job Posts ({jobs.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 pt-0">
            {isLoading ? (
              <p className="text-sm text-slate-500">Loading your jobs...</p>
            ) : jobs.length === 0 ? (
              <EmptyState
                title="No job posts yet"
                description="Create a new post to start collecting applications."
                action={
                  <Link href="/jobs/new">
                    <Button className="rounded-full bg-primary-800 text-white hover:bg-primary-900">
                      Create job
                    </Button>
                  </Link>
                }
              />
            ) : (
              jobs.map((job) => (
                <article key={job.id} className="rounded-xl border border-[#E5E7EB] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900">{job.title}</h2>
                      <p className="text-sm font-medium text-slate-700">{job.company_display}</p>
                      <p className="text-xs text-slate-500">
                        {job.job_type.replace('_', ' ')} | {job.location} | Deadline {formatDate(job.application_deadline)}
                      </p>
                    </div>
                    <span
                      className={cn(
                        'rounded-full border px-2 py-1 text-xs font-medium',
                        job.status === 'pending' && 'border-amber-200 bg-amber-50 text-amber-700',
                        job.status === 'needs_revision' && 'border-orange-200 bg-orange-50 text-orange-700',
                        job.status === 'approved' && 'border-emerald-200 bg-emerald-50 text-emerald-700',
                        job.status === 'rejected' && 'border-rose-200 bg-rose-50 text-rose-700',
                        (job.status === 'filled' || job.status === 'expired') &&
                          'border-slate-200 bg-slate-100 text-slate-700'
                      )}
                    >
                      {job.status.replace('_', ' ')}
                    </span>
                  </div>

                  <p className="mt-2 text-sm text-slate-600">{job.description}</p>

                  {job.status === 'needs_revision' && job.review_feedback ? (
                    <AlertBanner variant="warning" className="mt-3" title="Moderator feedback">
                      {job.review_feedback}
                    </AlertBanner>
                  ) : null}

                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link href={`/jobs/${job.id}/applications`}>
                      <Button variant="outline" className="h-9 rounded-full border-[#D1D5DB]">
                        View applications ({job.application_count})
                      </Button>
                    </Link>

                    <Link href={`/jobs/new?jobId=${job.id}`}>
                      <Button variant="outline" className="h-9 rounded-full border-[#D1D5DB]">
                        Edit
                      </Button>
                    </Link>

                    {(job.status === 'draft' || job.status === 'needs_revision') && (
                      <Button
                        className="h-9 rounded-full bg-primary-800 text-white hover:bg-primary-900"
                        disabled={actionJobId === job.id}
                        onClick={() => performAction(job.id, 'resubmit')}
                      >
                        Resubmit
                      </Button>
                    )}

                    {job.status === 'approved' && (
                      <Button
                        variant="outline"
                        className="h-9 rounded-full border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                        disabled={actionJobId === job.id}
                        onClick={() => performAction(job.id, 'filled')}
                      >
                        Mark filled
                      </Button>
                    )}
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
