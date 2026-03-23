'use client';

import { useMemo, useRef, useState, type FormEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { isAxiosError } from 'axios';
import type { JSONContent } from '@tiptap/react';
import {
  BriefcaseBusiness,
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  MapPin,
  Search,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/layout/app-shell';
import { RichTextContent } from '@/components/rich-text/rich-text-content';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { getAvatarSrc } from '@/lib/identity';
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

const toLabel = (value?: string | null) => {
  if (!value) return '';
  return value
    .replaceAll('_', ' ')
    .split(' ')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
};

const toErrorText = (payload: unknown): string => {
  if (typeof payload === 'string') return payload;
  if (Array.isArray(payload)) {
    return payload.map((value) => toErrorText(value)).filter(Boolean).join(' ');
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
  const jobsRef = useRef<HTMLDivElement | null>(null);

  const [draftFilters, setDraftFilters] = useState<JobFilters>({});
  const [filters, setFilters] = useState<JobFilters>({});

  const { data: jobs = [], isLoading, error } = useJobs(filters);

  const [activeJob, setActiveJob] = useState<JobPost | null>(null);
  const [attachments, setAttachments] = useState<File[]>([]);
  const [message, setMessage] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const visibleJobs = useMemo(() => jobs as JobPost[], [jobs]);
  const viewerName = useMemo(() => {
    const firstName = profileMe?.user?.first_name || '';
    const lastName = profileMe?.user?.last_name || '';
    const fullName = `${firstName} ${lastName}`.trim();
    return fullName || profileMe?.user?.username || 'Alumni member';
  }, [profileMe]);
  const viewerHeadline =
    profileMe?.profile?.current_occupation || toLabel(viewerRole) || 'Alumni member';
  const viewerLocation = profileMe?.profile?.location || 'Location not set';
  const viewerRoleLabel = ROLE_LABELS[viewerRole] || toLabel(viewerRole) || 'Member';
  const jobsCount = visibleJobs.length;
  const internshipsCount = useMemo(
    () => visibleJobs.filter((job) => job.job_type === 'internship').length,
    [visibleJobs]
  );
  const openCount = useMemo(
    () => visibleJobs.filter((job) => job.can_apply && !hasDeadlinePassed(job.application_deadline)).length,
    [visibleJobs]
  );
  const appliedCount = useMemo(
    () => visibleJobs.filter((job) => job.has_applied).length,
    [visibleJobs]
  );
  const hasActiveFilters = Boolean(
    filters.q?.trim() || filters.location?.trim() || filters.company?.trim() || filters.job_type
  );
  const activeFilterChips = useMemo(
    () =>
      [
        { key: 'q', label: 'Query', value: filters.q || '' },
        { key: 'location', label: 'Location', value: filters.location || '' },
        { key: 'company', label: 'Company', value: filters.company || '' },
        {
          key: 'job_type',
          label: 'Type',
          value: filters.job_type ? JOB_TYPE_LABELS[filters.job_type] || filters.job_type : '',
        },
      ].filter((chip) => Boolean(chip.value)),
    [filters.company, filters.job_type, filters.location, filters.q]
  );

  const handleFilterSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFilters({
      q: draftFilters.q?.trim() || undefined,
      location: draftFilters.location?.trim() || undefined,
      company: draftFilters.company?.trim() || undefined,
      job_type: draftFilters.job_type || undefined,
    });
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

  const leftRail = (
    <div className="space-y-4">
      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardContent className="p-5">
          <div className="flex items-center gap-3">
            <Image
              src={getAvatarSrc(
                profileMe?.profile?.profile_picture_url || null,
                profileMe?.profile?.avatar_version ?? null
              )}
              alt={`${viewerName} profile`}
              width={48}
              height={48}
              className="h-12 w-12 rounded-full border border-[#E5E7EB] object-cover"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">{viewerName}</p>
              <p className="truncate text-xs text-slate-500">{viewerHeadline}</p>
              <p className="truncate text-xs text-slate-500">{viewerLocation}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">Jobs menu</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pt-0">
          <button
            type="button"
            onClick={() => jobsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-100"
          >
            <span className="inline-flex items-center gap-2">
              <Search className="h-4 w-4 text-slate-500" />
              Browse jobs
            </span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
              {jobsCount}
            </span>
          </button>

          {isLoggedIn ? (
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
          ) : null}

          {isLoggedIn ? (
            <Link
              href="/jobs/hiring"
              className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm text-slate-700 transition-colors hover:bg-slate-100"
            >
              <span className="inline-flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-slate-500" />
                Your postings
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </Link>
          ) : null}

          {isModerator ? (
            <Link
              href="/jobs/moderation"
              className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm text-slate-700 transition-colors hover:bg-slate-100"
            >
              <span className="inline-flex items-center gap-2">
                <UserRound className="h-4 w-4 text-slate-500" />
                Moderation queue
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </Link>
          ) : null}
        </CardContent>
      </Card>

      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">Application tips</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pt-0 text-sm text-slate-600">
          <p>Tailor your resume to the role before submitting.</p>
          <p>Check application deadlines before you apply.</p>
          <p>Use the optional message to highlight your fit.</p>
        </CardContent>
      </Card>
    </div>
  );

  const rightRailContent = (
    <>
      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">Jobs summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pt-0 text-sm text-slate-600">
          <div className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2">
            <span>Live jobs</span>
            <span className="font-semibold text-slate-900">{jobsCount}</span>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2">
            <span>Internships</span>
            <span className="font-semibold text-slate-900">{internshipsCount}</span>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2">
            <span>Open to apply</span>
            <span className="font-semibold text-slate-900">{openCount}</span>
          </div>
          {isLoggedIn ? (
            <div className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2">
              <span>Your applications</span>
              <span className="font-semibold text-slate-900">{appliedCount}</span>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">Hiring tips</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pt-0 text-sm text-slate-600">
          <p>Use filters to narrow by role, location, and company.</p>
          <p>Apply early for roles with near deadlines.</p>
          <p>Visit Hiring Dashboard to track your job postings.</p>
        </CardContent>
      </Card>

      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">Access</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pt-0 text-sm text-slate-600">
          <p>
            Signed in as <span className="font-semibold text-slate-900">{viewerRoleLabel}</span>
          </p>
          {isModerator ? (
            <Link href="/jobs/moderation" className="text-sm font-medium text-primary-700 hover:underline">
              Open moderation queue
            </Link>
          ) : (
            <p>Moderation tools are available to admins and moderators.</p>
          )}
        </CardContent>
      </Card>
    </>
  );

  return (
    <AppShell title="Jobs board">
      <div className="min-h-full bg-[#F3F4F6] px-4 pb-10 md:px-6 xl:px-8">
        <div className="mx-auto mt-6 w-full max-w-[1408px]">
          <div className="grid gap-6 xl:grid-cols-[300px_minmax(640px,760px)_300px]">
            <aside className="hidden xl:block">
              <div className="sticky top-20">{leftRail}</div>
            </aside>

            <main className="min-w-0 space-y-4">
              <div className="xl:hidden">{leftRail}</div>

              <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardContent className="space-y-4 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h1 className="text-[20px] font-semibold text-slate-900">Jobs and Internships</h1>
                      <p className="mt-1 text-sm text-slate-500">
                        Browse approved opportunities and apply before the deadline.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {isLoggedIn ? (
                        <Link href="/jobs/new">
                          <Button className="h-10 rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900">
                            <BriefcaseBusiness className="mr-2 h-4 w-4" />
                            Post a Job
                          </Button>
                        </Link>
                      ) : null}
                      {isLoggedIn ? (
                        <Link href="/jobs/hiring">
                          <Button variant="outline" className="h-10 rounded-full border-[#E5E7EB]">
                            <ClipboardCheck className="mr-2 h-4 w-4" />
                            Hiring Dashboard
                          </Button>
                        </Link>
                      ) : null}
                      {isModerator ? (
                        <Link href="/jobs/moderation">
                          <Button variant="outline" className="h-10 rounded-full border-[#E5E7EB]">
                            Moderation Queue
                          </Button>
                        </Link>
                      ) : null}
                    </div>
                  </div>

                  <form
                    className="grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_180px_auto_auto]"
                    onSubmit={handleFilterSubmit}
                  >
                    <div className="relative md:col-span-2 xl:col-span-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <Input
                        value={draftFilters.q || ''}
                        onChange={(event) =>
                          setDraftFilters((previous) => ({ ...previous, q: event.target.value }))
                        }
                        placeholder="Search title or description"
                        className="h-10 rounded-full border-[#E5E7EB] bg-white pl-9 pr-4 text-slate-700 placeholder:text-slate-400"
                      />
                    </div>

                    <Input
                      value={draftFilters.location || ''}
                      onChange={(event) =>
                        setDraftFilters((previous) => ({ ...previous, location: event.target.value }))
                      }
                      placeholder="Location"
                      className="h-10 rounded-full border-[#E5E7EB] bg-white px-4 text-slate-700 placeholder:text-slate-400"
                    />

                    <Input
                      value={draftFilters.company || ''}
                      onChange={(event) =>
                        setDraftFilters((previous) => ({ ...previous, company: event.target.value }))
                      }
                      placeholder="Company"
                      className="h-10 rounded-full border-[#E5E7EB] bg-white px-4 text-slate-700 placeholder:text-slate-400"
                    />

                    <select
                      value={draftFilters.job_type || ''}
                      onChange={(event) =>
                        setDraftFilters((previous) => ({
                          ...previous,
                          job_type: (event.target.value || undefined) as JobFilters['job_type'],
                        }))
                      }
                      className="h-10 rounded-full border border-[#E5E7EB] bg-white px-4 text-sm text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700 focus-visible:ring-offset-2"
                    >
                      <option value="">All job types</option>
                      <option value="full_time">Full-time</option>
                      <option value="part_time">Part-time</option>
                      <option value="internship">Internship</option>
                    </select>

                    <Button
                      type="submit"
                      className="h-10 rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900"
                    >
                      Apply filters
                    </Button>

                    <Button
                      type="button"
                      variant="ghost"
                      className="h-10 rounded-full px-4 text-slate-700 hover:bg-slate-100"
                      onClick={clearFilters}
                    >
                      Clear
                    </Button>
                  </form>

                  {activeFilterChips.length ? (
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="text-slate-500">Active filters:</span>
                      {activeFilterChips.map((chip) => (
                        <span
                          key={`${chip.key}-${chip.value}`}
                          className="rounded-full border border-primary-200 bg-primary-50 px-3 py-1 font-medium text-primary-800"
                        >
                          {chip.label}: {chip.value}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </CardContent>
              </Card>

              {error ? (
                <AlertBanner variant="error" title="Failed to load jobs">
                  {isAxiosError(error)
                    ? error.response?.data?.detail || error.response?.data?.error || 'Unable to load jobs.'
                    : 'Unable to load jobs.'}
                </AlertBanner>
              ) : null}

              <Card ref={jobsRef} className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-3">
                    <CardTitle className="text-[18px] font-semibold text-slate-900">
                      Live jobs
                    </CardTitle>
                    <span className="text-sm text-slate-500">{jobsCount} results</span>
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
                      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                        <CardContent className="h-24 animate-pulse rounded-xl bg-slate-100" />
                      </Card>
                    </>
                  ) : visibleJobs.length === 0 ? (
                    <Card className="rounded-xl border border-[#E5E7EB] bg-white shadow-none">
                      <CardContent className="space-y-3 p-6 text-center">
                        <Sparkles className="mx-auto h-5 w-5 text-slate-400" />
                        <div>
                          <p className="text-base font-semibold text-slate-900">
                            No jobs available right now
                          </p>
                          <p className="mt-1 text-sm text-slate-500">
                            {hasActiveFilters
                              ? 'Try adjusting your filters to widen the search.'
                              : 'Check back soon for new opportunities.'}
                          </p>
                        </div>
                        {hasActiveFilters ? (
                          <Button
                            type="button"
                            variant="outline"
                            className="h-10 rounded-full border-primary-200 text-primary-800 hover:bg-primary-50"
                            onClick={clearFilters}
                          >
                            Clear filters
                          </Button>
                        ) : isLoggedIn ? (
                          <Link href="/jobs/new">
                            <Button className="h-10 rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900">
                              Post a Job
                            </Button>
                          </Link>
                        ) : null}
                      </CardContent>
                    </Card>
                  ) : (
                    visibleJobs.map((job) => {
                      const showStatus = job.is_owner || isModerator;
                      const deadlinePassed = hasDeadlinePassed(job.application_deadline);
                      const canApplyNow = job.can_apply && !deadlinePassed;

                      return (
                        <Card
                          key={job.id}
                          className="rounded-xl border border-[#E5E7EB] shadow-none transition-shadow hover:shadow-[0_6px_20px_rgba(15,23,42,0.06)]"
                        >
                          <CardContent className="p-5">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="min-w-0">
                                <h2 className="truncate text-base font-semibold text-slate-900">{job.title}</h2>
                                <p className="mt-1 text-sm font-medium text-slate-700">{job.company_display}</p>
                                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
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
                                      setAttachments([]);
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

                            {job.description_rich ? (
                              <div className="mt-3">
                                <RichTextContent
                                  content={job.description_rich as JSONContent}
                                  className="border-[#E5E7EB] bg-slate-50"
                                />
                              </div>
                            ) : (
                              <p className="mt-3 whitespace-pre-line text-sm text-slate-600">{job.description}</p>
                            )}

                            {job.is_owner && job.status === 'needs_revision' && job.review_feedback ? (
                              <AlertBanner variant="warning" className="mt-3" title="Revision requested">
                                {job.review_feedback}
                              </AlertBanner>
                            ) : null}
                          </CardContent>
                        </Card>
                      );
                    })
                  )}
                </CardContent>
              </Card>

              <div className="space-y-4 xl:hidden">{rightRailContent}</div>
            </main>

            <aside className="hidden xl:block">
              <div className="sticky top-20 space-y-4">{rightRailContent}</div>
            </aside>
          </div>
        </div>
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
                <label className="mb-1 block text-sm font-medium text-slate-700">Attachments</label>
                <Input
                  type="file"
                  multiple
                  required
                  accept=".pdf,.jpeg,.jpg,.png,application/pdf,image/jpeg,image/jpg,image/png"
                  onChange={(event) =>
                    setAttachments(event.target.files ? Array.from(event.target.files) : [])
                  }
                />
                <p className="mt-1 text-xs text-slate-500">Accepted formats: PDF, JPEG/JPG, PNG.</p>
                {attachments.length > 0 ? (
                  <ul className="mt-2 space-y-1 text-xs text-slate-500">
                    {attachments.map((file) => (
                      <li key={`${file.name}-${file.size}`}>{file.name}</li>
                    ))}
                  </ul>
                ) : null}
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
    </AppShell>
  );
}
