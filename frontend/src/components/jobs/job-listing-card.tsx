import { CalendarDays, Eye, MapPin, Trash2 } from 'lucide-react';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  JOB_TYPE_LABELS,
  canApplyToJob,
  formatJobDate,
  getClosedJobLabel,
  getClosedJobTone,
  getJobPreview,
  getJobStatusLabel,
  getJobStatusTone,
} from '@/components/jobs/job-board-helpers';
import { JobsBadge, jobsSurfaceClass } from '@/components/jobs/jobs-board-ui';
import type { JobPost } from '@/lib/hooks/use-api';
import { cn } from '@/lib/utils';

type JobListingCardProps = {
  job: JobPost;
  isModerator: boolean;
  canDelete?: boolean;
  isDeleting?: boolean;
  onViewDetails: (_job: JobPost) => void;
  onApply: (_job: JobPost) => void;
  onDelete?: (_job: JobPost) => void;
};

export function JobListingCard({
  job,
  isModerator,
  canDelete = false,
  isDeleting = false,
  onViewDetails,
  onApply,
  onDelete,
}: JobListingCardProps) {
  const showStatus = job.is_owner || isModerator;
  const canApplyNow = canApplyToJob(job) && !job.has_applied;
  const preview = getJobPreview(job, 240);

  return (
    <Card
      className={cn(
        jobsSurfaceClass,
        'transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(15,23,42,0.08)]'
      )}
    >
      <CardContent className="p-5 sm:p-6">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 flex-1 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <JobsBadge
                  tone={job.job_type === 'internship' ? 'brand' : 'neutral'}
                >
                  {JOB_TYPE_LABELS[job.job_type] || job.job_type}
                </JobsBadge>
                {showStatus ? (
                  <JobsBadge tone={getJobStatusTone(job.status)}>
                    {getJobStatusLabel(job.status)}
                  </JobsBadge>
                ) : null}
                {job.has_applied ? (
                  <JobsBadge tone="success">Applied</JobsBadge>
                ) : null}
                {!job.has_applied && !canApplyNow ? (
                  <JobsBadge tone={getClosedJobTone(job)}>
                    {getClosedJobLabel(job)}
                  </JobsBadge>
                ) : null}
              </div>

              <div className="space-y-1">
                <h2 className="text-lg font-semibold leading-7 tracking-tight text-slate-900">
                  {job.title}
                </h2>
                <p className="text-sm font-medium text-slate-600">
                  {job.company_display}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
                  <MapPin className="h-4 w-4 text-slate-400" />
                  <span>{job.location}</span>
                </div>
                <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
                  <CalendarDays className="h-4 w-4 text-slate-400" />
                  <span>
                    Deadline {formatJobDate(job.application_deadline)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex w-full flex-col gap-2 sm:flex-row lg:w-auto lg:min-w-[220px] lg:flex-col">
              <Button
                type="button"
                variant="outline"
                className="h-10 flex-1 rounded-xl border-slate-200 bg-white px-4 text-slate-700 hover:bg-slate-50 lg:w-full"
                onClick={() => onViewDetails(job)}
              >
                <Eye className="mr-2 h-4 w-4" />
                View details
              </Button>
              {canDelete && onDelete ? (
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 flex-1 rounded-xl border-rose-300 bg-white px-4 text-rose-700 hover:bg-rose-50 lg:w-full"
                  disabled={isDeleting}
                  onClick={() => onDelete(job)}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  {isDeleting ? 'Deleting...' : 'Delete'}
                </Button>
              ) : null}
              {canApplyNow ? (
                <Button
                  type="button"
                  className="h-10 flex-1 rounded-xl bg-primary px-4 text-white hover:bg-primary/90 lg:w-full"
                  onClick={() => onApply(job)}
                >
                  Apply now
                </Button>
              ) : job.has_applied ? (
                <div className="flex h-10 flex-1 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-sm font-medium text-emerald-700 lg:w-full">
                  Application submitted
                </div>
              ) : (
                <div className="flex h-10 flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-600 lg:w-full">
                  {getClosedJobLabel(job)}
                </div>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              Role overview
            </p>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              {preview || 'No description provided yet.'}
            </p>
          </div>

          {job.is_owner &&
          job.status === 'needs_revision' &&
          job.review_feedback ? (
            <AlertBanner variant="warning" title="Revision requested">
              {job.review_feedback}
            </AlertBanner>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
