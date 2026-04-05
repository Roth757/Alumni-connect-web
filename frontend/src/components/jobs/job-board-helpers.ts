import { snippetFromTiptap } from '@/lib/article';
import type { JobPost, JobStatus } from '@/lib/hooks/use-api';

export const JOB_TYPE_LABELS: Record<string, string> = {
  full_time: 'Full-time',
  part_time: 'Part-time',
  internship: 'Internship',
};

export const ROLE_LABELS: Record<string, string> = {
  admin: 'Admin',
  moderator: 'Moderator',
};

export type JobBadgeTone =
  | 'neutral'
  | 'brand'
  | 'success'
  | 'warning'
  | 'danger'
  | 'muted';

export const toLabel = (value?: string | null) => {
  if (!value) return '';
  return value
    .replaceAll('_', ' ')
    .split(' ')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
};

export const formatJobDate = (value?: string | null) => {
  if (!value) return 'No deadline';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return 'No deadline';
  return parsed.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

export const hasJobDeadlinePassed = (value?: string | null) => {
  if (!value) return false;
  const deadline = new Date(`${value}T23:59:59Z`).getTime();
  if (Number.isNaN(deadline)) return false;
  return Date.now() > deadline;
};

export const getClosedJobLabel = (job: JobPost) => {
  if (job.status === 'filled') return 'Filled';
  if (job.status === 'expired') return 'Expired';
  if (hasJobDeadlinePassed(job.application_deadline)) return 'Deadline passed';
  return 'Not accepting applications';
};

export const canApplyToJob = (job: JobPost) =>
  job.can_apply && !hasJobDeadlinePassed(job.application_deadline);

export const getJobStatusTone = (status: JobStatus): JobBadgeTone => {
  if (status === 'approved') return 'success';
  if (status === 'pending' || status === 'needs_revision') return 'warning';
  if (status === 'rejected') return 'danger';
  return 'muted';
};

export const getJobStatusLabel = (status: JobStatus) => {
  if (status === 'needs_revision') return 'Needs revision';
  return toLabel(status);
};

export const getClosedJobTone = (job: JobPost): JobBadgeTone => {
  if (job.status === 'filled' || job.status === 'expired') return 'muted';
  if (hasJobDeadlinePassed(job.application_deadline)) return 'warning';
  return 'muted';
};

export const getJobPreview = (job: JobPost, maxLength = 220) => {
  const richSnippet = snippetFromTiptap(job.description_rich, maxLength);
  if (richSnippet) return richSnippet;

  const plainText = job.description.replace(/\s+/g, ' ').trim();
  if (!plainText) return '';
  if (plainText.length <= maxLength) return plainText;
  return `${plainText.slice(0, maxLength).trim()}...`;
};
