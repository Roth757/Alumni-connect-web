'use client';

import { useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { isAxiosError } from 'axios';
import {
  BriefcaseBusiness,
  CalendarDays,
  ClipboardCheck,
  MapPin,
  Search,
  UserRound,
  X,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/layout/app-shell';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { useProfileMe } from '@/lib/hooks/use-profile-me';
import {
  applyToJob,
  JOB_APPLICATIONS_QUERY_KEY,
  JOBS_QUERY_KEY,
  type JobFilters,
  type JobPost,
  useJobs,
} from '@/lib/hooks/use-api';
import { cn } from '@/lib/utils';

const JOB_TYPE_LABELS: Record<string, string> = {
  full_time: 'Full-time',
  part_time: 'Part-time',
  internship: 'Internship',
};

const ROLE_LABELS: Record<string, string> = {
  admin: 'Admin',
  moderator: 'Moderator',
};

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

const hasDeadlinePassed = (value?: string | null) => {
  if (!value) return false;
  const deadline = new Date(`${value}T23:59:59Z`).getTime();
  if (Number.isNaN(deadline)) return false;
  return Date.now() > deadline;
};

const closedLabel = (job: JobPost) => {
  if (job.status === 'filled') return 'Filled';
  if (job.status === 'expired') return 'Expired';
  if (hasDeadlinePassed(job.application_deadline)) return 'Deadline passed';
  return 'Not accepting applications';
};

export default function JobsPage() {
  const queryClient = useQueryClient();
  const { data: profileMe } = useProfileMe();
  const isLoggedIn = Boolean(profileMe?.profile?.id);
  const viewerRole = profileMe?.profile?.role || '';
  const isModerator = ['admin', 'moderator'].includes(viewerRole);

  const [draftFilters, setDraftFilters] = useState<JobFilters>({});
  const [filters, setFilters] = useState<JobFilters>({});

  const { data: jobs = [], isLoading, error } = useJobs(filters);

  const [activeJob, setActiveJob] = useState<JobPost | null>(null);
  const [resume, setResume] = useState<File | null>(null);
  const [message, setMessage] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const visibleJobs = useMemo(() => jobs as JobPost[], [jobs]);

  const handleFilterSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFilters({
      q: draftFilters.q?.trim() || undefined,
      location: draftFilters.location?.trim() || undefined,
      company: draftFilters.company?.trim() || undefined,
      job_type: draftFilters.job_type || undefined,
    });
  };

  const handleApply = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeJob || !resume) {
      setSubmitError('Please attach your resume/CV.');
      return;
    }

    setSubmitError('');
    setSubmitSuccess('');
    setIsSubmitting(true);
    try {
      await applyToJob(activeJob.id, {
        resume,
        message: message.trim(),
      });
      setSubmitSuccess('Application submitted successfully.');
      setResume(null);
      setMessage('');
      queryClient.invalidateQueries({ queryKey: JOBS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: JOB_APPLICATIONS_QUERY_KEY });
    } catch (applyError) {
      const fallback = 'Unable to submit your application.';
      const nextMessage = isAxiosError(applyError)
        ? applyError.response?.data?.detail || applyError.response?.data?.error || fallback
        : fallback;
      setSubmitError(String(nextMessage));
    } finally {
      setIsSubmitting(false);
    }
  };

  const topActions = (
    <div className="flex flex-wrap items-center gap-2">
      {isLoggedIn ? (
        <Link href="/jobs/new">
          <Button className="h-10 rounded-full bg-primary-800 text-white hover:bg-primary-900">
            <BriefcaseBusiness className="mr-2 h-4 w-4" />
            Post a Job
          </Button>
        </Link>
      ) : null}
      {isLoggedIn ? (
        <Link href="/jobs/employer">
          <Button variant="outline" className="h-10 rounded-full border-[#D1D5DB]">
            <ClipboardCheck className="mr-2 h-4 w-4" />
            Employer Dashboard
          </Button>
        </Link>
      ) : null}
      {isModerator ? (
        <Link href="/jobs/moderation">
          <Button variant="outline" className="h-10 rounded-full border-[#D1D5DB]">
            Moderation Queue
          </Button>
        </Link>
      ) : null}
    </div>
  );

  return (
    <AppShell title="Jobs board">
      <div className="mx-auto w-full max-w-6xl space-y-4 px-4 pb-10 md:px-6">
        <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
          <CardHeader className="space-y-3 pb-0">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle className="text-2xl font-semibold text-slate-900">Jobs and Internships</CardTitle>
                <p className="mt-1 text-sm text-slate-500">
                  Browse approved opportunities. Apply with your resume/CV before the deadline.
                </p>
              </div>
              {topActions}
            </div>
          </CardHeader>
          <CardContent className="pt-5">
            <form className="grid gap-3 md:grid-cols-2 lg:grid-cols-5" onSubmit={handleFilterSubmit}>
              <div className="relative lg:col-span-2">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  value={draftFilters.q || ''}
                  onChange={(event) =>
                    setDraftFilters((previous) => ({ ...previous, q: event.target.value }))
                  }
                  placeholder="Search title, description, company"
                  className="h-10 rounded-xl border-[#E5E7EB] pl-9"
                />
              </div>
              <Input
                value={draftFilters.location || ''}
                onChange={(event) =>
                  setDraftFilters((previous) => ({ ...previous, location: event.target.value }))
                }
                placeholder="Location"
                className="h-10 rounded-xl border-[#E5E7EB]"
              />
              <select
                value={draftFilters.job_type || ''}
                onChange={(event) =>
                  setDraftFilters((previous) => ({
                    ...previous,
                    job_type: (event.target.value || undefined) as JobFilters['job_type'],
                  }))
                }
                className="h-10 rounded-xl border border-[#E5E7EB] px-3 text-sm text-slate-700"
              >
                <option value="">All job types</option>
                <option value="full_time">Full-time</option>
                <option value="part_time">Part-time</option>
                <option value="internship">Internship</option>
              </select>
              <Button type="submit" className="h-10 rounded-xl bg-primary-800 text-white hover:bg-primary-900">
                Apply filters
              </Button>
            </form>
          </CardContent>
        </Card>

        {error ? (
          <AlertBanner variant="error" title="Failed to load jobs">
            {isAxiosError(error)
              ? error.response?.data?.detail || error.response?.data?.error || 'Unable to load jobs.'
              : 'Unable to load jobs.'}
          </AlertBanner>
        ) : null}

        <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-slate-900">
              Live jobs ({visibleJobs.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 pt-0">
            {isLoading ? (
              <p className="text-sm text-slate-500">Loading jobs...</p>
            ) : visibleJobs.length === 0 ? (
              <EmptyState
                title="No live jobs found"
                description="Try changing your filters or check back later."
              />
            ) : (
              visibleJobs.map((job) => {
                const showStatus = job.is_owner || isModerator;
                const deadlinePassed = hasDeadlinePassed(job.application_deadline);
                const canApplyNow = job.can_apply && !deadlinePassed;

                return (
                  <article key={job.id} className="rounded-xl border border-[#E5E7EB] bg-white p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-2">
                        <h2 className="text-lg font-semibold text-slate-900">{job.title}</h2>
                        <p className="text-sm font-medium text-slate-700">{job.company_display}</p>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="rounded-full border border-[#D1D5DB] px-2 py-1 text-slate-700">
                            {JOB_TYPE_LABELS[job.job_type] || job.job_type}
                          </span>
                          <span className="inline-flex items-center gap-1 text-slate-500">
                            <MapPin className="h-3.5 w-3.5" />
                            {job.location}
                          </span>
                          <span className="inline-flex items-center gap-1 text-slate-500">
                            <CalendarDays className="h-3.5 w-3.5" />
                            Deadline: {formatDate(job.application_deadline)}
                          </span>
                          {showStatus ? (
                            <span
                              className={cn(
                                'rounded-full border px-2 py-1 font-medium',
                                job.status === 'pending' && 'border-amber-200 bg-amber-50 text-amber-700',
                                job.status === 'needs_revision' && 'border-orange-200 bg-orange-50 text-orange-700',
                                job.status === 'approved' && 'border-emerald-200 bg-emerald-50 text-emerald-700',
                                job.status === 'rejected' && 'border-rose-200 bg-rose-50 text-rose-700',
                                job.status === 'filled' && 'border-slate-200 bg-slate-100 text-slate-700',
                                job.status === 'expired' && 'border-slate-200 bg-slate-100 text-slate-700'
                              )}
                            >
                              {job.status.replace('_', ' ')}
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {job.has_applied ? (
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
                            Applied
                          </span>
                        ) : canApplyNow ? (
                          <Button
                            className="h-9 rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900"
                            onClick={() => {
                              setActiveJob(job);
                              setSubmitError('');
                              setSubmitSuccess('');
                              setResume(null);
                              setMessage('');
                            }}
                          >
                            Apply
                          </Button>
                        ) : (
                          <span className="rounded-full border border-[#D1D5DB] bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                            {closedLabel(job)}
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="mt-3 whitespace-pre-line text-sm text-slate-600">{job.description}</p>

                    {job.is_owner && job.status === 'needs_revision' && job.review_feedback ? (
                      <AlertBanner variant="warning" className="mt-3" title="Revision requested">
                        {job.review_feedback}
                      </AlertBanner>
                    ) : null}
                  </article>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      {activeJob ? (
        <>
          <div
            className="fixed inset-0 z-[70] bg-slate-900/40"
            role="presentation"
            onClick={() => setActiveJob(null)}
          />
          <aside className="fixed inset-y-0 right-0 z-[80] w-full max-w-xl overflow-y-auto border-l border-[#E5E7EB] bg-white p-5">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">Apply to {activeJob.title}</h3>
                <p className="text-sm text-slate-500">{activeJob.company_display}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setActiveJob(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="mb-4 rounded-xl border border-[#E5E7EB] bg-slate-50 p-3 text-sm text-slate-600">
              <p className="font-medium text-slate-800">{JOB_TYPE_LABELS[activeJob.job_type] || activeJob.job_type}</p>
              <p className="mt-1 inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {activeJob.location}
              </p>
              <p className="mt-1 inline-flex items-center gap-1">
                <CalendarDays className="h-3.5 w-3.5" />
                Deadline: {formatDate(activeJob.application_deadline)}
              </p>
            </div>

            {submitError ? (
              <AlertBanner variant="error" title="Unable to submit">
                {submitError}
              </AlertBanner>
            ) : null}
            {submitSuccess ? (
              <AlertBanner variant="success" title="Success">
                {submitSuccess}
              </AlertBanner>
            ) : null}

            <form className="mt-4 space-y-4" onSubmit={handleApply}>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Resume/CV</label>
                <Input
                  type="file"
                  required
                  onChange={(event) => setResume(event.target.files?.[0] || null)}
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Message (optional)</label>
                <textarea
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  className="min-h-32 w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-sm text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700"
                  placeholder="Share why you're a strong fit for this role"
                />
              </div>

              <Button
                type="submit"
                className="h-10 w-full rounded-full bg-primary-800 text-white hover:bg-primary-900"
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Submitting...' : 'Submit application'}
              </Button>

              <p className="text-xs text-slate-500">
                Contact preference is managed by each applicant&apos;s profile privacy settings.
              </p>
            </form>
          </aside>
        </>
      ) : null}

      <div className="fixed bottom-4 right-4 z-30 rounded-full border border-[#E5E7EB] bg-white px-3 py-1 text-xs text-slate-600 shadow-sm">
        <UserRound className="mr-1 inline h-3.5 w-3.5" />
        {ROLE_LABELS[viewerRole] || 'Member'}
      </div>
    </AppShell>
  );
}
