'use client';

import { useMemo, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { isAxiosError } from 'axios';
import type { JSONContent } from '@tiptap/react';
import {
  CalendarDays,
  MapPin,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import {
  JobsApplicationTipsPanel,
  JobsBoardOverview,
  JobsBoardUtilityPanel,
} from '@/components/jobs/jobs-page-sections';
import { JobListingCard } from '@/components/jobs/job-listing-card';
import {
  JOB_TYPE_LABELS,
  ROLE_LABELS,
  canApplyToJob,
  formatJobDate,
  getClosedJobLabel,
  getClosedJobTone,
  getJobStatusLabel,
  getJobStatusTone,
  hasJobDeadlinePassed,
  toLabel,
} from '@/components/jobs/job-board-helpers';
import {
  JobsBadge,
  JobsFilterField,
  JobsGhostButton,
  JobsPanel,
  JobsToolbarInput,
  JobsToolbarSelect,
} from '@/components/jobs/jobs-board-ui';
import { AppShell } from '@/components/layout/app-shell';
import { RichTextContent } from '@/components/rich-text/rich-text-content';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button, buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { useProfileMe } from '@/lib/hooks/use-profile-me';
import {
  applyToJob,
  deleteJob,
  JOB_APPLICATIONS_QUERY_KEY,
  JOBS_QUERY_KEY,
  type JobFilters,
  type JobPost,
  useJobs,
} from '@/lib/hooks/use-api';
import { cn } from '@/lib/utils';

const toErrorText = (payload: unknown): string => {
  if (typeof payload === 'string') return payload;
  if (Array.isArray(payload)) {
    return payload
      .map((value) => toErrorText(value))
      .filter(Boolean)
      .join(' ');
  }
  if (!payload || typeof payload !== 'object') return '';

  const record = payload as Record<string, unknown>;
  if (typeof record.detail === 'string') return record.detail;
  if (typeof record.error === 'string') return record.error;

  const firstEntry = Object.entries(record)[0];
  if (!firstEntry) return '';
  const [field, value] = firstEntry;
  const message = toErrorText(value);
  if (!message) return '';
  return field === 'non_field_errors' ? message : `${field}: ${message}`;
};

export default function JobsPage() {
  const queryClient = useQueryClient();
  const { data: profileMe } = useProfileMe();
  const isLoggedIn = Boolean(profileMe?.profile?.id);
  const viewerRole = profileMe?.profile?.role || '';
  const isModerator = ['admin', 'moderator'].includes(viewerRole);
  const jobsRef = useRef<HTMLDivElement | null>(null);

  const [draftFilters, setDraftFilters] = useState<JobFilters>({});
  const [filters, setFilters] = useState<JobFilters>({});
  const [resultsView, setResultsView] = useState<'current' | 'closed'>(
    'current'
  );

  const { data: jobs = [], isLoading, error } = useJobs(filters);

  const [activeJob, setActiveJob] = useState<JobPost | null>(null);
  const [attachments, setAttachments] = useState<File[]>([]);
  const [message, setMessage] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingJobId, setDeletingJobId] = useState<number | null>(null);

  const visibleJobs = useMemo(() => jobs as JobPost[], [jobs]);
  const viewerRoleLabel =
    ROLE_LABELS[viewerRole] || toLabel(viewerRole) || 'Member';
  const viewerApprovalLabel = toLabel(
    profileMe?.profile?.approval_status || ''
  );

  const jobsCount = visibleJobs.length;
  const currentJobs = useMemo(
    () => visibleJobs.filter((job) => job.can_apply),
    [visibleJobs]
  );
  const closedJobs = useMemo(
    () => visibleJobs.filter((job) => !job.can_apply),
    [visibleJobs]
  );
  const displayedJobs = resultsView === 'current' ? currentJobs : closedJobs;
  const internshipsCount = useMemo(
    () => visibleJobs.filter((job) => job.job_type === 'internship').length,
    [visibleJobs]
  );
  const openCount = useMemo(
    () =>
      visibleJobs.filter(
        (job) =>
          job.can_apply &&
          !job.has_applied &&
          !hasJobDeadlinePassed(job.application_deadline)
      ).length,
    [visibleJobs]
  );
  const appliedCount = useMemo(
    () => visibleJobs.filter((job) => job.has_applied).length,
    [visibleJobs]
  );
  const hasActiveFilters = Boolean(
    filters.q?.trim() ||
    filters.location?.trim() ||
    filters.company?.trim() ||
    filters.job_type
  );
  const activeFilterChips = useMemo(
    () =>
      [
        { key: 'q', label: 'Search', value: filters.q || '' },
        { key: 'location', label: 'Location', value: filters.location || '' },
        { key: 'company', label: 'Company', value: filters.company || '' },
        {
          key: 'job_type',
          label: 'Type',
          value: filters.job_type
            ? JOB_TYPE_LABELS[filters.job_type] || filters.job_type
            : '',
        },
      ].filter((chip) => Boolean(chip.value)),
    [filters.company, filters.job_type, filters.location, filters.q]
  );

  const scrollToJobs = () => {
    jobsRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  const openJobDrawer = (job: JobPost) => {
    setActiveJob(job);
    setSubmitError('');
    setSubmitSuccess('');
    setAttachments([]);
    setMessage('');
  };

  const closeJobDrawer = () => {
    setActiveJob(null);
    setAttachments([]);
    setMessage('');
    setSubmitError('');
    setSubmitSuccess('');
  };

  const handleFilterSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFilters({
      q: draftFilters.q?.trim() || undefined,
      location: draftFilters.location?.trim() || undefined,
      company: draftFilters.company?.trim() || undefined,
      job_type: draftFilters.job_type || undefined,
    });
    scrollToJobs();
  };

  const clearFilters = () => {
    setDraftFilters({});
    setFilters({});
  };

  const handleApply = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeJob || attachments.length === 0) {
      setSubmitError('Please attach at least one file.');
      return;
    }

    setSubmitError('');
    setSubmitSuccess('');
    setIsSubmitting(true);
    try {
      await applyToJob(activeJob.id, {
        attachments,
        message: message.trim(),
      });
      setSubmitSuccess('Application submitted successfully.');
      setAttachments([]);
      setMessage('');
      setActiveJob((previous) =>
        previous
          ? {
              ...previous,
              has_applied: true,
            }
          : previous
      );
      queryClient.invalidateQueries({ queryKey: JOBS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: JOB_APPLICATIONS_QUERY_KEY });
    } catch (applyError) {
      const fallback = 'Unable to submit your application.';
      const responseData = isAxiosError(applyError)
        ? applyError.response?.data
        : (applyError as { response?: { data?: unknown } })?.response?.data;
      const nextMessage = toErrorText(responseData) || fallback;
      setSubmitError(String(nextMessage));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteJob = async (job: JobPost) => {
    const shouldDelete = window.confirm(
      'Delete this job posting? This action cannot be undone.'
    );
    if (!shouldDelete) return;

    setSubmitError('');
    setSubmitSuccess('');
    setDeletingJobId(job.id);

    try {
      await deleteJob(job.id);
      closeJobDrawer();
      queryClient.invalidateQueries({ queryKey: JOBS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ['jobs', 'hiring'] });
      queryClient.invalidateQueries({ queryKey: ['jobs', 'moderation'] });
    } catch (deleteError) {
      const fallback = 'Unable to delete this job.';
      const responseData = isAxiosError(deleteError)
        ? deleteError.response?.data
        : (deleteError as { response?: { data?: unknown } })?.response?.data;
      const nextMessage = toErrorText(responseData) || fallback;
      setSubmitError(String(nextMessage));
    } finally {
      setDeletingJobId(null);
    }
  };

  const activeCanApply = activeJob
    ? canApplyToJob(activeJob) && !activeJob.has_applied
    : false;
  const activeStatusVisible = activeJob
    ? activeJob.is_owner || isModerator
    : false;
  const canDeleteActiveJob = activeJob
    ? activeJob.is_owner || viewerRole === 'admin'
    : false;

  return (
    <AppShell title="Jobs board">
      <div className="min-h-full bg-[#F6F7FB] px-4 pb-10 md:px-6 xl:px-8">
        <div className="mx-auto mt-6 w-full max-w-[1380px] space-y-6">
          <JobsBoardOverview
            isLoggedIn={isLoggedIn}
            isModerator={isModerator}
            jobsCount={jobsCount}
            internshipsCount={internshipsCount}
            openCount={openCount}
            appliedCount={appliedCount}
          />

          {error ? (
            <AlertBanner variant="error" title="Failed to load jobs">
              {isAxiosError(error)
                ? error.response?.data?.detail ||
                  error.response?.data?.error ||
                  'Unable to load jobs.'
                : 'Unable to load jobs.'}
            </AlertBanner>
          ) : null}

          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
            <main className="min-w-0 space-y-6">
              <section aria-label="Search and filters">
                <JobsPanel
                  title="Search and filters"
                  description="Start broad with search, then narrow by location, company, or job type."
                >
                  <form className="space-y-5" onSubmit={handleFilterSubmit}>
                    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-12">
                      <JobsFilterField
                        htmlFor="jobs-search"
                        label="Search"
                        hint="Title, keyword, or description"
                        className="xl:col-span-6"
                      >
                        <div className="relative">
                          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                          <JobsToolbarInput
                            id="jobs-search"
                            value={draftFilters.q || ''}
                            onChange={(event) =>
                              setDraftFilters((previous) => ({
                                ...previous,
                                q: event.target.value,
                              }))
                            }
                            placeholder="Search title or description"
                            className="pl-11"
                          />
                        </div>
                      </JobsFilterField>

                      <JobsFilterField
                        htmlFor="jobs-location"
                        label="Location"
                        className="xl:col-span-2"
                      >
                        <JobsToolbarInput
                          id="jobs-location"
                          value={draftFilters.location || ''}
                          onChange={(event) =>
                            setDraftFilters((previous) => ({
                              ...previous,
                              location: event.target.value,
                            }))
                          }
                          placeholder="Remote or city"
                        />
                      </JobsFilterField>

                      <JobsFilterField
                        htmlFor="jobs-company"
                        label="Company"
                        className="xl:col-span-2"
                      >
                        <JobsToolbarInput
                          id="jobs-company"
                          value={draftFilters.company || ''}
                          onChange={(event) =>
                            setDraftFilters((previous) => ({
                              ...previous,
                              company: event.target.value,
                            }))
                          }
                          placeholder="Company name"
                        />
                      </JobsFilterField>

                      <JobsFilterField
                        htmlFor="jobs-type"
                        label="Job type"
                        className="xl:col-span-2"
                      >
                        <JobsToolbarSelect
                          id="jobs-type"
                          value={draftFilters.job_type || ''}
                          onChange={(event) =>
                            setDraftFilters((previous) => ({
                              ...previous,
                              job_type: (event.target.value ||
                                undefined) as JobFilters['job_type'],
                            }))
                          }
                        >
                          <option value="">All job types</option>
                          <option value="full_time">Full-time</option>
                          <option value="part_time">Part-time</option>
                          <option value="internship">Internship</option>
                        </JobsToolbarSelect>
                      </JobsFilterField>
                    </div>

                    <div className="flex flex-col gap-4 border-t border-slate-200 pt-5 lg:flex-row lg:items-center lg:justify-between">
                      <div className="min-h-[40px]">
                        {activeFilterChips.length ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-medium text-slate-500">
                              Active filters
                            </span>
                            {activeFilterChips.map((chip) => (
                              <JobsBadge
                                key={`${chip.key}-${chip.value}`}
                                tone="brand"
                              >
                                {chip.label}: {chip.value}
                              </JobsBadge>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm leading-6 text-slate-500">
                            Search first, then use the narrower controls only
                            when you need to reduce noise in the results.
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2 lg:justify-end">
                        <JobsGhostButton
                          className="min-w-[120px]"
                          onClick={clearFilters}
                        >
                          Clear filters
                        </JobsGhostButton>
                        <Button
                          type="submit"
                          className="h-11 min-w-[148px] rounded-xl bg-primary px-5 text-white hover:bg-primary/90"
                        >
                          Browse jobs
                        </Button>
                      </div>
                    </div>
                  </form>
                </JobsPanel>
              </section>

              <div ref={jobsRef}>
                <section aria-label="Job results">
                  <JobsPanel
                    title="Job results"
                    description={
                      hasActiveFilters
                        ? 'Filtered roles across approved jobs and internships.'
                        : 'Approved opportunities currently visible to the alumni community.'
                    }
                    action={
                      <JobsBadge tone="neutral">
                        {displayedJobs.length} shown
                      </JobsBadge>
                    }
                    contentClassName="space-y-4"
                  >
                    <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="inline-flex w-full rounded-2xl border border-slate-200 bg-slate-50 p-1 sm:w-auto">
                        <button
                          type="button"
                          onClick={() => setResultsView('current')}
                          aria-pressed={resultsView === 'current'}
                          className={cn(
                            'inline-flex flex-1 items-center justify-center rounded-[14px] px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:flex-none',
                            resultsView === 'current'
                              ? 'bg-white text-slate-900 shadow-sm'
                              : 'text-slate-600 hover:text-slate-900'
                          )}
                        >
                          Current jobs
                          <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                            {currentJobs.length}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setResultsView('closed')}
                          aria-pressed={resultsView === 'closed'}
                          className={cn(
                            'inline-flex flex-1 items-center justify-center rounded-[14px] px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:flex-none',
                            resultsView === 'closed'
                              ? 'bg-white text-slate-900 shadow-sm'
                              : 'text-slate-600 hover:text-slate-900'
                          )}
                        >
                          Passed deadline
                          <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                            {closedJobs.length}
                          </span>
                        </button>
                      </div>

                      <p className="text-sm leading-6 text-slate-500">
                        {resultsView === 'current'
                          ? 'Showing roles that are still accepting applications.'
                          : 'Showing roles that are no longer accepting applications.'}
                      </p>
                    </div>

                    {isLoading ? (
                      <>
                        {Array.from({ length: 3 }).map((_, index) => (
                          <div
                            key={index}
                            className="animate-pulse rounded-[28px] border border-slate-200 bg-white px-5 py-5 sm:px-6"
                          >
                            <div className="h-5 w-28 rounded bg-slate-200" />
                            <div className="mt-4 h-6 w-3/5 rounded bg-slate-200" />
                            <div className="mt-3 flex flex-wrap gap-2">
                              <div className="h-10 w-36 rounded-xl bg-slate-200" />
                              <div className="h-10 w-40 rounded-xl bg-slate-200" />
                            </div>
                            <div className="mt-5 h-24 rounded-2xl bg-slate-200" />
                          </div>
                        ))}
                      </>
                    ) : displayedJobs.length === 0 ? (
                      <EmptyState
                        title={
                          resultsView === 'current'
                            ? 'No current jobs available right now'
                            : 'No past-deadline jobs found'
                        }
                        description={
                          hasActiveFilters
                            ? 'Try adjusting the filters to widen the search.'
                            : resultsView === 'current'
                              ? 'Check back soon for new opportunities.'
                              : 'Older roles that pass the deadline will appear here.'
                        }
                        icon={<Sparkles className="h-5 w-5" />}
                        action={
                          hasActiveFilters ? (
                            <Button
                              type="button"
                              variant="outline"
                              className="h-10 rounded-xl border-slate-200 bg-white px-4 text-slate-700 hover:bg-slate-50"
                              onClick={clearFilters}
                            >
                              Clear filters
                            </Button>
                          ) : isLoggedIn ? (
                            <Link
                              href="/jobs/new"
                              className={cn(
                                buttonVariants({ variant: 'outline' }),
                                'h-10 rounded-xl border-slate-200 bg-white px-4 text-slate-700 hover:bg-slate-50'
                              )}
                            >
                              Post a job
                            </Link>
                          ) : null
                        }
                      />
                    ) : (
                      displayedJobs.map((job) => (
                        <JobListingCard
                          key={job.id}
                          job={job}
                          isModerator={isModerator}
                          canDelete={job.is_owner || viewerRole === 'admin'}
                          isDeleting={deletingJobId === job.id}
                          onViewDetails={openJobDrawer}
                          onApply={openJobDrawer}
                          onDelete={(nextJob) => void handleDeleteJob(nextJob)}
                        />
                      ))
                    )}
                  </JobsPanel>
                </section>
              </div>
            </main>

            <aside className="min-w-0">
              <div className="space-y-6 xl:sticky xl:top-20">
                <JobsBoardUtilityPanel
                  isLoggedIn={isLoggedIn}
                  isModerator={isModerator}
                  jobsCount={jobsCount}
                  viewerRoleLabel={viewerRoleLabel}
                  viewerApprovalLabel={viewerApprovalLabel}
                  onBrowseJobs={scrollToJobs}
                />
              </div>
            </aside>
          </div>

          <JobsApplicationTipsPanel />
        </div>
      </div>

      {activeJob ? (
        <>
          <div
            className="fixed inset-0 z-[70] bg-slate-900/50 backdrop-blur-[2px]"
            role="presentation"
            onClick={closeJobDrawer}
          />
          <aside className="fixed inset-y-0 right-0 z-[80] flex w-full max-w-[560px] flex-col border-l border-slate-200 bg-[#F8FAFC]">
            <div className="border-b border-slate-200 bg-white px-5 py-5 sm:px-6">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <JobsBadge
                      tone={
                        activeJob.job_type === 'internship'
                          ? 'brand'
                          : 'neutral'
                      }
                    >
                      {JOB_TYPE_LABELS[activeJob.job_type] ||
                        activeJob.job_type}
                    </JobsBadge>
                    {activeStatusVisible ? (
                      <JobsBadge tone={getJobStatusTone(activeJob.status)}>
                        {getJobStatusLabel(activeJob.status)}
                      </JobsBadge>
                    ) : null}
                    {activeJob.has_applied ? (
                      <JobsBadge tone="success">Applied</JobsBadge>
                    ) : null}
                    {!activeJob.has_applied && !activeCanApply ? (
                      <JobsBadge tone={getClosedJobTone(activeJob)}>
                        {getClosedJobLabel(activeJob)}
                      </JobsBadge>
                    ) : null}
                  </div>
                  <h2 className="mt-3 text-xl font-semibold tracking-tight text-slate-900">
                    {activeJob.title}
                  </h2>
                  <p className="mt-1 text-sm font-medium text-slate-600">
                    {activeJob.company_display}
                  </p>
                  {canDeleteActiveJob ? (
                    <div className="mt-3">
                      <Button
                        type="button"
                        variant="outline"
                        className="h-9 rounded-full border-rose-300 text-rose-700 hover:bg-rose-50"
                        disabled={deletingJobId === activeJob.id}
                        onClick={() => void handleDeleteJob(activeJob)}
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        {deletingJobId === activeJob.id
                          ? 'Deleting...'
                          : 'Delete job'}
                      </Button>
                    </div>
                  ) : null}
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="rounded-xl text-slate-600 hover:bg-slate-100"
                  onClick={closeJobDrawer}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
              <div className="space-y-5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-white px-4 py-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
                      Job type
                    </p>
                    <p className="mt-2 text-sm font-semibold text-slate-900">
                      {JOB_TYPE_LABELS[activeJob.job_type] ||
                        activeJob.job_type}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white px-4 py-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
                      Deadline
                    </p>
                    <p className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <CalendarDays className="h-4 w-4 text-slate-400" />
                      {formatJobDate(activeJob.application_deadline)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white px-4 py-4 sm:col-span-2">
                    <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
                      Location
                    </p>
                    <p className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <MapPin className="h-4 w-4 text-slate-400" />
                      {activeJob.location}
                    </p>
                  </div>
                </div>

                {activeJob.is_owner &&
                activeJob.status === 'needs_revision' &&
                activeJob.review_feedback ? (
                  <AlertBanner variant="warning" title="Revision requested">
                    {activeJob.review_feedback}
                  </AlertBanner>
                ) : null}

                <JobsPanel
                  title="Role overview"
                  description="Full posting details from the employer."
                >
                  {activeJob.description_rich ? (
                    <RichTextContent
                      content={activeJob.description_rich as JSONContent}
                      className="rounded-2xl border-slate-200 bg-white px-4 py-4 shadow-none"
                    />
                  ) : (
                    <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
                      <p className="whitespace-pre-line text-sm leading-6 text-slate-600">
                        {activeJob.description}
                      </p>
                    </div>
                  )}
                </JobsPanel>

                {submitError ? (
                  <AlertBanner variant="error" title="Unable to submit">
                    {submitError}
                  </AlertBanner>
                ) : null}
                {submitSuccess ? (
                  <AlertBanner variant="success" title="Application sent">
                    {submitSuccess}
                  </AlertBanner>
                ) : null}

                {activeCanApply ? (
                  <JobsPanel
                    title="Apply to this role"
                    description="Attach at least one file and include an optional message for the employer."
                  >
                    <form className="space-y-4" onSubmit={handleApply}>
                      <div>
                        <label
                          htmlFor="job-attachments"
                          className="mb-2 block text-sm font-medium text-slate-700"
                        >
                          Attachments
                        </label>
                        <Input
                          id="job-attachments"
                          type="file"
                          multiple
                          required
                          accept=".pdf,.jpeg,.jpg,.png,application/pdf,image/jpeg,image/jpg,image/png"
                          className="h-auto rounded-xl border-slate-200 px-3 py-3 text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-900 file:px-3 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-slate-800"
                          onChange={(event) =>
                            setAttachments(
                              event.target.files
                                ? Array.from(event.target.files)
                                : []
                            )
                          }
                        />
                        <p className="mt-2 text-xs leading-5 text-slate-500">
                          Accepted formats: PDF, JPEG/JPG, PNG.
                        </p>
                        {attachments.length > 0 ? (
                          <ul className="mt-3 space-y-1 text-xs leading-5 text-slate-500">
                            {attachments.map((file) => (
                              <li key={`${file.name}-${file.size}`}>
                                {file.name}
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </div>

                      <div>
                        <label
                          htmlFor="job-message"
                          className="mb-2 block text-sm font-medium text-slate-700"
                        >
                          Message (optional)
                        </label>
                        <textarea
                          id="job-message"
                          value={message}
                          onChange={(event) => setMessage(event.target.value)}
                          className="min-h-32 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                          placeholder="Share why you are a strong fit for this role"
                        />
                      </div>

                      <Button
                        type="submit"
                        className="h-11 w-full rounded-xl bg-primary text-white hover:bg-primary/90"
                        disabled={isSubmitting}
                      >
                        {isSubmitting ? 'Submitting...' : 'Submit application'}
                      </Button>

                      <p className="text-xs leading-5 text-slate-500">
                        Contact preference is managed by each applicant&apos;s
                        profile privacy settings.
                      </p>
                    </form>
                  </JobsPanel>
                ) : activeJob.has_applied ? (
                  <JobsPanel
                    title="Application status"
                    description="You have already submitted an application for this role."
                  >
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-4 text-sm leading-6 text-emerald-800">
                      Your application is on file. You can return to the jobs
                      board to track other openings.
                    </div>
                  </JobsPanel>
                ) : !isLoggedIn ? (
                  <JobsPanel
                    title="Application status"
                    description="Sign in to start an application and upload supporting files."
                  >
                    <Link
                      href="/login"
                      className={cn(
                        buttonVariants({ variant: 'outline', size: 'default' }),
                        'h-10 w-full rounded-xl border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      )}
                    >
                      Sign in
                    </Link>
                  </JobsPanel>
                ) : (
                  <JobsPanel
                    title="Application status"
                    description="This job is not currently accepting new applications."
                  >
                    <div className="rounded-xl border border-slate-200 bg-slate-100 px-4 py-4 text-sm leading-6 text-slate-600">
                      {getClosedJobLabel(activeJob)}
                    </div>
                  </JobsPanel>
                )}
              </div>
            </div>
          </aside>
        </>
      ) : null}
    </AppShell>
  );
}
