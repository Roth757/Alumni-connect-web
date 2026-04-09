'use client';

import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { isAxiosError } from 'axios';
import type { JSONContent } from '@tiptap/react';
import {
  BriefcaseBusiness,
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  MapPin,
  Sparkles,
  Trash2,
  UserRound,
} from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/layout/app-shell';
import { RichTextContent } from '@/components/rich-text/rich-text-content';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  deleteJob,
  getHiringJobs,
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
  const myPostsRef = useRef<HTMLDivElement | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [actionJobId, setActionJobId] = useState<number | null>(null);

  const { data: jobs = [], isLoading } = useQuery<JobPost[]>({
    queryKey: ['jobs', 'hiring'],
    queryFn: getHiringJobs,
    staleTime: 30_000,
  });

  const totalPosts = jobs.length;
  const livePosts = useMemo(
    () => jobs.filter((job) => job.status === 'approved').length,
    [jobs]
  );
  const pendingReview = useMemo(
    () => jobs.filter((job) => job.status === 'pending').length,
    [jobs]
  );
  const needsRevision = useMemo(
    () => jobs.filter((job) => job.status === 'needs_revision').length,
    [jobs]
  );
  const filledPosts = useMemo(
    () => jobs.filter((job) => job.status === 'filled').length,
    [jobs]
  );

  const performAction = async (
    jobId: number,
    action: 'resubmit' | 'filled'
  ) => {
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
      queryClient.invalidateQueries({ queryKey: ['jobs', 'hiring'] });
      queryClient.invalidateQueries({ queryKey: JOBS_QUERY_KEY });
    } catch (error) {
      const fallback = 'Unable to update this job.';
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

  const performDelete = async (jobId: number) => {
    const shouldDelete = window.confirm(
      'Delete this job posting? This action cannot be undone.'
    );
    if (!shouldDelete) return;

    setErrorMessage('');
    setSuccessMessage('');
    setActionJobId(jobId);

    try {
      await deleteJob(jobId);
      setSuccessMessage('Job deleted successfully.');
      queryClient.invalidateQueries({ queryKey: ['jobs', 'hiring'] });
      queryClient.invalidateQueries({ queryKey: JOBS_QUERY_KEY });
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

  const leftRail = (
    <div className="space-y-4">
      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardContent className="p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#E5E7EB] bg-slate-50">
              <UserRound className="h-5 w-5 text-slate-500" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">
                Hiring account
              </p>
              <p className="truncate text-xs text-slate-500">
                {jobs[0]?.company_display || 'Manage your hiring activity'}
              </p>
              <p className="truncate text-xs text-slate-500">Jobs dashboard</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">
            Hiring menu
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pt-0">
          <div className="relative flex w-full items-center justify-between rounded-lg bg-primary-50 px-3 py-2 text-sm font-medium text-primary-900">
            <span className="absolute left-0 top-0 h-full w-1 rounded-r bg-primary-700" />
            <span className="flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-primary-700" />
              Dashboard
            </span>
            <span className="rounded-full bg-white px-2 py-0.5 text-xs text-slate-600">
              Active
            </span>
          </div>

          <Link
            href="/jobs/new"
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm text-slate-700 transition-colors hover:bg-slate-100"
          >
            <span className="inline-flex items-center gap-2">
              <BriefcaseBusiness className="h-4 w-4 text-slate-500" />
              Post a job
            </span>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </Link>

          <button
            type="button"
            onClick={() =>
              myPostsRef.current?.scrollIntoView({
                behavior: 'smooth',
                block: 'start',
              })
            }
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-100"
          >
            <span className="inline-flex items-center gap-2">
              <BriefcaseBusiness className="h-4 w-4 text-slate-500" />
              My job posts
            </span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
              {totalPosts}
            </span>
          </button>

          {jobs[0] ? (
            <Link
              href={`/jobs/${jobs[0].id}/applications`}
              className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm text-slate-700 transition-colors hover:bg-slate-100"
            >
              <span className="inline-flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-slate-500" />
                Applications
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </Link>
          ) : (
            <div className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm text-slate-400">
              <span className="inline-flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4" />
                Applications
              </span>
              <span className="text-xs">No posts yet</span>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">
            Hiring tips
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pt-0 text-sm text-slate-600">
          <p>Keep job descriptions concise and outcome-focused.</p>
          <p>Review applications quickly to improve response rates.</p>
          <p>Mark filled roles promptly to keep listings accurate.</p>
        </CardContent>
      </Card>
    </div>
  );

  const rightRail = (
    <>
      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">
            Dashboard stats
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pt-0 text-sm text-slate-600">
          <div className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2">
            <span>Total posts</span>
            <span className="font-semibold text-slate-900">{totalPosts}</span>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2">
            <span>Live posts</span>
            <span className="font-semibold text-slate-900">{livePosts}</span>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2">
            <span>Pending review</span>
            <span className="font-semibold text-slate-900">
              {pendingReview}
            </span>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">
            Your activity
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pt-0 text-sm text-slate-600">
          <div className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2">
            <span>Needs revision</span>
            <span className="font-semibold text-slate-900">
              {needsRevision}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2">
            <span>Filled</span>
            <span className="font-semibold text-slate-900">{filledPosts}</span>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">
            Guidance
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pt-0 text-sm text-slate-600">
          <p>Use Post a Job for new roles and Edit for updates.</p>
          <p>Use View applications to review candidate submissions.</p>
          <p>Use Mark filled to close hiring once a role is completed.</p>
        </CardContent>
      </Card>
    </>
  );

  return (
    <AppShell title="Hiring dashboard">
      <div className="min-h-full bg-[#F3F4F6] px-4 pb-10 md:px-6 xl:px-8">
        <div className="mx-auto mt-6 w-full max-w-[1408px]">
          <div className="grid gap-6 xl:grid-cols-[300px_minmax(640px,760px)_300px]">
            <aside className="hidden xl:block">
              <div className="sticky top-20">{leftRail}</div>
            </aside>

            <main className="min-w-0 space-y-4">
              <div className="xl:hidden">{leftRail}</div>

              <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardContent className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h1 className="text-[20px] font-semibold text-slate-900">
                        Hiring Dashboard
                      </h1>
                      <p className="mt-1 text-sm text-slate-500">
                        Manage your job posts and review incoming applications.
                      </p>
                    </div>
                    <Link href="/jobs/new">
                      <Button className="h-10 rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900">
                        <BriefcaseBusiness className="mr-2 h-4 w-4" />
                        Post a Job
                      </Button>
                    </Link>
                  </div>
                </CardContent>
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

              <Card
                ref={myPostsRef}
                className="rounded-xl border border-[#E5E7EB] shadow-none"
              >
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-3">
                    <CardTitle className="text-[18px] font-semibold text-slate-900">
                      My Job Posts ({jobs.length})
                    </CardTitle>
                    <span className="text-sm text-slate-500">
                      {isLoading ? 'Loading...' : `${jobs.length} total`}
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 pt-0">
                  {isLoading ? (
                    <>
                      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                        <CardContent className="h-24 animate-pulse rounded-xl bg-slate-100" />
                      </Card>
                      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                        <CardContent className="h-24 animate-pulse rounded-xl bg-slate-100" />
                      </Card>
                    </>
                  ) : jobs.length === 0 ? (
                    <Card className="rounded-xl border border-[#E5E7EB] bg-white shadow-none">
                      <CardContent className="space-y-3 p-6 text-center">
                        <Sparkles className="mx-auto h-5 w-5 text-slate-400" />
                        <div>
                          <p className="text-base font-semibold text-slate-900">
                            No job posts yet
                          </p>
                          <p className="mt-1 text-sm text-slate-500">
                            Create a new post to start collecting applications.
                          </p>
                        </div>
                        <Link href="/jobs/new">
                          <Button className="h-10 rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900">
                            Create job
                          </Button>
                        </Link>
                      </CardContent>
                    </Card>
                  ) : (
                    jobs.map((job) => (
                      <Card
                        key={job.id}
                        className="rounded-xl border border-[#E5E7EB] shadow-none transition-shadow hover:shadow-[0_6px_20px_rgba(15,23,42,0.06)]"
                      >
                        <CardContent className="p-5">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0">
                              <h2 className="truncate text-base font-semibold text-slate-900">
                                {job.title}
                              </h2>
                              <p className="mt-1 text-sm font-medium text-slate-700">
                                {job.company_display}
                              </p>
                              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                                <span className="rounded-full border border-[#D1D5DB] px-2 py-1 text-slate-700">
                                  {job.job_type.replace('_', ' ')}
                                </span>
                                <span className="inline-flex items-center gap-1 text-slate-500">
                                  <MapPin className="h-3.5 w-3.5" />
                                  {job.location}
                                </span>
                                <span className="inline-flex items-center gap-1 text-slate-500">
                                  <CalendarDays className="h-3.5 w-3.5" />
                                  Deadline:{' '}
                                  {formatDate(job.application_deadline)}
                                </span>
                              </div>
                            </div>
                            <span
                              className={cn(
                                'rounded-full border px-2 py-1 text-xs font-medium',
                                job.status === 'pending' &&
                                  'border-amber-200 bg-amber-50 text-amber-700',
                                job.status === 'needs_revision' &&
                                  'border-orange-200 bg-orange-50 text-orange-700',
                                job.status === 'approved' &&
                                  'border-emerald-200 bg-emerald-50 text-emerald-700',
                                job.status === 'rejected' &&
                                  'border-rose-200 bg-rose-50 text-rose-700',
                                (job.status === 'filled' ||
                                  job.status === 'expired') &&
                                  'border-slate-200 bg-slate-100 text-slate-700'
                              )}
                            >
                              {job.status.replace('_', ' ')}
                            </span>
                          </div>

                          {job.description_rich ? (
                            <div className="mt-3">
                              <RichTextContent
                                content={job.description_rich as JSONContent}
                                className="border-[#E5E7EB] bg-slate-50"
                              />
                            </div>
                          ) : (
                            <p className="mt-3 text-sm text-slate-600">
                              {job.description}
                            </p>
                          )}

                          {job.status === 'needs_revision' &&
                          job.review_feedback ? (
                            <AlertBanner
                              variant="warning"
                              className="mt-3"
                              title="Review feedback"
                            >
                              {job.review_feedback}
                            </AlertBanner>
                          ) : null}

                          <div className="mt-4 flex flex-wrap gap-2">
                            <Link href={`/jobs/${job.id}/applications`}>
                              <Button
                                variant="outline"
                                className="h-9 rounded-full border-[#E5E7EB]"
                              >
                                View applications ({job.application_count})
                              </Button>
                            </Link>

                            <Link href={`/jobs/new?jobId=${job.id}`}>
                              <Button
                                variant="outline"
                                className="h-9 rounded-full border-[#E5E7EB]"
                              >
                                Edit
                              </Button>
                            </Link>

                            <Button
                              variant="outline"
                              className="h-9 rounded-full border-rose-300 text-rose-700 hover:bg-rose-50"
                              disabled={actionJobId === job.id}
                              onClick={() => void performDelete(job.id)}
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              Delete
                            </Button>

                            {(job.status === 'draft' ||
                              job.status === 'needs_revision') && (
                              <Button
                                className="h-9 rounded-full bg-primary-800 text-white hover:bg-primary-900"
                                disabled={actionJobId === job.id}
                                onClick={() =>
                                  performAction(job.id, 'resubmit')
                                }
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
                        </CardContent>
                      </Card>
                    ))
                  )}
                </CardContent>
              </Card>

              <div className="space-y-4 xl:hidden">{rightRail}</div>
            </main>

            <aside className="hidden xl:block">
              <div className="sticky top-20 space-y-4">{rightRail}</div>
            </aside>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
