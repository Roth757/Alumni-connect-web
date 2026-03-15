/**
 * Shared react-query hooks for API resources.
 *
 * Each hook wraps a single GET endpoint. Pages that need to mutate
 * (register, create, delete…) can use the `useInvalidate*` helpers
 * to refresh the cache after a successful mutation.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------
export const EVENTS_QUERY_KEY = ['events'] as const;
export type EventCategory = 'general' | 'reunion' | 'networking' | 'workshop';
export type EventTimeframe = 'upcoming' | 'past';
export type EventStatus = 'draft' | 'live' | 'completed' | 'canceled';
export type EventFilters = {
  timeframe?: EventTimeframe;
  q?: string;
  category?: EventCategory;
  status?: EventStatus | `${EventStatus},${string}` | string;
  registered?: boolean;
};

export type EventItem = {
  id: number;
  created_by: number;
  created_by_detail?: {
    id: number;
    user?: {
      id: number;
      username: string;
      first_name: string;
      last_name: string;
    };
  };
  title: string;
  description: string;
  description_rich?: unknown | null;
  location: string;
  start_at: string;
  end_at: string | null;
  category: EventCategory;
  capacity: number | null;
  registration_fee: string | number;
  registration_currency: string;
  status: EventStatus;
  posting_style?: 'event';
  registration_count: number;
  is_registered: boolean;
  spots_remaining: number | null;
  created_at: string;
  updated_at: string;
};

export function useEvents(filters: EventFilters = {}, enabled = true) {
  return useQuery<EventItem[]>({
    queryKey: [...EVENTS_QUERY_KEY, filters],
    queryFn: async () => {
      const res = await api.get('/events/', { params: compactParams(filters) });
      return Array.isArray(res.data) ? (res.data as EventItem[]) : [];
    },
    staleTime: 60_000,
    enabled,
  });
}

export function useInvalidateEvents() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: EVENTS_QUERY_KEY });
}

export async function createEvent(
  payload: Pick<
    EventItem,
    | 'title'
    | 'description'
    | 'location'
    | 'start_at'
    | 'end_at'
    | 'category'
    | 'capacity'
    | 'registration_fee'
    | 'registration_currency'
    | 'status'
  > & { description_rich?: unknown | null }
) {
  const res = await api.post('/events/', payload);
  return res.data as EventItem;
}

export async function updateEvent(
  eventId: number,
  payload: Partial<
    Pick<
      EventItem,
      | 'title'
      | 'description'
      | 'location'
      | 'start_at'
      | 'end_at'
      | 'category'
      | 'capacity'
      | 'registration_fee'
      | 'registration_currency'
      | 'status'
    > & { description_rich?: unknown | null }
  >
) {
  const res = await api.patch(`/events/${eventId}/`, payload);
  return res.data as EventItem;
}

export async function deleteEvent(eventId: number) {
  await api.delete(`/events/${eventId}/`);
}

// ---------------------------------------------------------------------------
// Jobs
// ---------------------------------------------------------------------------
export const JOBS_QUERY_KEY = ['jobs'] as const;
export const COMPANIES_QUERY_KEY = ['companies'] as const;
export const COMPANY_MODERATION_QUERY_KEY = ['companies', 'moderation'] as const;
export const JOB_APPLICATIONS_QUERY_KEY = ['job-applications'] as const;

export type JobType = 'full_time' | 'part_time' | 'internship';
export type JobStatus =
  | 'draft'
  | 'pending'
  | 'needs_revision'
  | 'approved'
  | 'rejected'
  | 'filled'
  | 'expired';

export type ApplicationStatus =
  | 'submitted'
  | 'viewed'
  | 'contacted'
  | 'rejected'
  | 'hired';

export type Company = {
  id: number;
  name: string;
  website: string;
  logo: string;
  contact_email: string;
  is_partner: boolean;
  status: 'pending' | 'approved' | 'rejected';
  review_feedback?: string;
  reviewed_by?: number | null;
  reviewed_by_detail?: {
    id: number;
    user?: {
      id: number;
      username: string;
      first_name: string;
      last_name: string;
    };
  } | null;
  reviewed_at?: string | null;
  created_by: number;
  created_at: string;
  updated_at: string;
};

export type JobPost = {
  id: number;
  posted_by_profile: number | null;
  company: number | null;
  company_name: string;
  company_display: string;
  contact_email: string;
  effective_contact_email: string;
  title: string;
  description: string;
  description_rich?: unknown | null;
  job_type: JobType;
  location: string;
  application_deadline: string | null;
  status: JobStatus;
  review_feedback?: string | null;
  reviewed_by?: number | null;
  reviewed_by_detail?: {
    id: number;
    user?: {
      id: number;
      username: string;
      first_name: string;
      last_name: string;
    };
  } | null;
  reviewed_at?: string | null;
  approved_at: string | null;
  published_at: string | null;
  filled_at: string | null;
  expired_at: string | null;
  expires_at: string | null;
  application_count: number;
  has_applied: boolean;
  is_live: boolean;
  can_apply: boolean;
  is_owner: boolean;
  created_at: string;
  updated_at: string;
};

export type JobApplicationAttachment = {
  id: number | null;
  file: string;
  original_name?: string;
  content_type?: string;
  file_size?: number;
  created_at?: string;
};

export type JobApplication = {
  id: number;
  job_post: number;
  applicant_profile: number;
  resume?: string | null;
  attachments?: JobApplicationAttachment[];
  primary_attachment?: JobApplicationAttachment | null;
  message: string;
  status: ApplicationStatus;
  employer_notes?: string;
  created_at: string;
  updated_at: string;
  job_post_detail?: JobPost;
  applicant_detail?: {
    id: number;
    user?: {
      id: number;
      username: string;
      first_name: string;
      last_name: string;
    };
    contact_email?: string;
    contact_phone?: string;
    current_occupation?: string;
  };
};

export type JobFilters = {
  job_type?: JobType;
  location?: string;
  company?: string;
  q?: string;
};

const compactParams = <T extends Record<string, unknown>>(params: T) =>
  Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '')
  );

export function useJobs(filters: JobFilters = {}, enabled = true) {
  return useQuery<JobPost[]>({
    queryKey: [...JOBS_QUERY_KEY, filters],
    queryFn: async () => {
      const res = await api.get('/jobs/', { params: compactParams(filters) });
      return Array.isArray(res.data) ? (res.data as JobPost[]) : [];
    },
    staleTime: 60_000,
    enabled,
  });
}

export function useCompanies(enabled = true, query = '') {
  return useQuery<Company[]>({
    queryKey: [...COMPANIES_QUERY_KEY, query],
    queryFn: async () => {
      const params = query ? { q: query } : undefined;
      const res = await api.get('/companies/', { params });
      return Array.isArray(res.data) ? (res.data as Company[]) : [];
    },
    staleTime: 60_000,
    enabled,
  });
}

export function useInvalidateJobs() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: JOBS_QUERY_KEY });
}

export function useInvalidateCompanies() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: COMPANIES_QUERY_KEY });
}

export async function createJob(payload: {
  title: string;
  description: string;
  description_rich?: unknown | null;
  job_type: JobType;
  location: string;
  application_deadline: string;
  company?: number | null;
  company_name?: string;
  contact_email?: string;
  status?: JobStatus;
}) {
  const res = await api.post('/jobs/', payload);
  return res.data as JobPost;
}

export async function updateJob(
  jobId: number,
  payload: Partial<{
    title: string;
    description: string;
    description_rich: unknown | null;
    job_type: JobType;
    location: string;
    application_deadline: string;
    company: number | null;
    company_name: string;
    contact_email: string;
    status: JobStatus;
  }>
) {
  const res = await api.patch(`/jobs/${jobId}/`, payload);
  return res.data as JobPost;
}

export async function submitJob(jobId: number) {
  const res = await api.post(`/jobs/${jobId}/submit/`);
  return res.data as JobPost;
}

export async function approveJob(jobId: number) {
  const res = await api.post(`/jobs/${jobId}/approve/`);
  return res.data as JobPost;
}

export async function requestRevision(jobId: number, review_feedback: string) {
  const res = await api.post(`/jobs/${jobId}/request-revision/`, { review_feedback });
  return res.data as JobPost;
}

export async function rejectJob(jobId: number, review_feedback: string) {
  const res = await api.post(`/jobs/${jobId}/reject/`, { review_feedback });
  return res.data as JobPost;
}

export async function markJobFilled(jobId: number) {
  const res = await api.post(`/jobs/${jobId}/mark-filled/`);
  return res.data as JobPost;
}

export async function applyToJob(
  jobId: number,
  payload: { attachments?: File[]; resume?: File; message?: string }
) {
  const formData = new FormData();
  const files = payload.attachments?.length
    ? payload.attachments
    : payload.resume
      ? [payload.resume]
      : [];
  files.forEach((file) => formData.append('attachments', file));
  if (payload.message) {
    formData.append('message', payload.message);
  }
  const res = await api.post(`/jobs/${jobId}/apply/`, formData);
  return res.data as JobApplication;
}

export async function getJobApplications(jobId: number) {
  const res = await api.get(`/jobs/${jobId}/applications/`);
  return Array.isArray(res.data) ? (res.data as JobApplication[]) : [];
}

export async function updateApplication(
  applicationId: number,
  payload: Partial<{ status: ApplicationStatus; employer_notes: string }>
) {
  const res = await api.patch(`/applications/${applicationId}/`, payload);
  return res.data as JobApplication;
}

export async function contactApplication(applicationId: number, note?: string) {
  const res = await api.post(`/applications/${applicationId}/contact/`, note ? { note } : {});
  return res.data as JobApplication;
}

export async function createCompany(payload: {
  name: string;
  contact_email: string;
  website?: string;
  logo?: string;
  is_partner?: boolean;
}) {
  const res = await api.post('/companies/', payload);
  return res.data as Company;
}

export async function getCompanyModerationQueue() {
  const res = await api.get('/companies/moderation/queue/');
  return Array.isArray(res.data) ? (res.data as Company[]) : [];
}

export async function approveCompany(companyId: number, review_feedback?: string) {
  const res = await api.post(`/companies/${companyId}/approve/`, {
    review_feedback: review_feedback || '',
  });
  return res.data as Company;
}

export async function rejectCompany(companyId: number, review_feedback: string) {
  const res = await api.post(`/companies/${companyId}/reject/`, { review_feedback });
  return res.data as Company;
}

export async function listCompanies(params?: { q?: string }) {
  const res = await api.get('/companies/', {
    params: params ? compactParams(params) : undefined,
  });
  return Array.isArray(res.data) ? (res.data as Company[]) : [];
}

export async function getEmployerJobs() {
  // Keep legacy method name for callers that still use employer wording.
  const res = await api.get('/jobs/employer/');
  return Array.isArray(res.data) ? (res.data as JobPost[]) : [];
}

export async function getHiringJobs() {
  const res = await api.get('/jobs/hiring/');
  return Array.isArray(res.data) ? (res.data as JobPost[]) : [];
}

export async function getModerationQueue(statusFilter?: 'pending' | 'needs_revision') {
  const res = await api.get('/jobs/moderation/queue/', {
    params: statusFilter ? { status: statusFilter } : undefined,
  });
  return Array.isArray(res.data) ? (res.data as JobPost[]) : [];
}

// ---------------------------------------------------------------------------
// Mentors
// ---------------------------------------------------------------------------
export const MENTORS_QUERY_KEY = ['mentors'] as const;

export function useMentors(enabled = true) {
  return useQuery<unknown[]>({
    queryKey: MENTORS_QUERY_KEY,
    queryFn: async () => {
      const res = await api.get('/mentors/');
      return Array.isArray(res.data) ? res.data : [];
    },
    staleTime: 60_000,
    enabled,
  });
}

export function useInvalidateMentors() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: MENTORS_QUERY_KEY });
}

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------
export const NOTIFICATIONS_QUERY_KEY = ['notifications'] as const;

export function useNotifications(enabled = true) {
  return useQuery<unknown[]>({
    queryKey: NOTIFICATIONS_QUERY_KEY,
    queryFn: async () => {
      const res = await api.get('/notifications/');
      return Array.isArray(res.data) ? res.data : [];
    },
    staleTime: 30_000,
    enabled,
  });
}

export function useInvalidateNotifications() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
}

// ---------------------------------------------------------------------------
// News
// ---------------------------------------------------------------------------
export const NEWS_QUERY_KEY = ['news'] as const;
export type NewsPostingStyle = 'event' | 'feed' | 'news';
export type NewsStatus = 'draft' | 'published' | 'archived';
export type NewsPost = {
  id: number;
  author: number;
  author_detail: {
    id: number;
    user: {
      id: number;
      username: string;
      first_name: string;
      last_name: string;
    };
    profile_picture_url?: string | null;
    avatar_version?: number | null;
  };
  title: string;
  body: string;
  body_rich?: unknown | null;
  posting_style: NewsPostingStyle;
  status: NewsStatus;
  published_at: string | null;
  like_count: number;
  comment_count: number;
  is_liked: boolean;
  created_at: string;
  updated_at: string;
};

export type NewsFilters = {
  posting_style?: NewsPostingStyle;
  q?: string;
};

export function useNews(filters: NewsFilters = {}, enabled = true) {
  return useQuery<NewsPost[]>({
    queryKey: [...NEWS_QUERY_KEY, filters],
    queryFn: async () => {
      const res = await api.get('/news/posts/', {
        params: compactParams(filters),
      });
      return Array.isArray(res.data) ? (res.data as NewsPost[]) : [];
    },
    staleTime: 60_000,
    enabled,
  });
}

export async function createNewsPost(payload: {
  title: string;
  body: string;
  body_rich?: unknown | null;
  posting_style: NewsPostingStyle;
  status: NewsStatus;
}) {
  const res = await api.post('/news/posts/', payload);
  return res.data as NewsPost;
}

export async function updateNewsPost(
  postId: number,
  payload: Partial<{
    title: string;
    body: string;
    body_rich: unknown | null;
    posting_style: NewsPostingStyle;
    status: NewsStatus;
  }>
) {
  const res = await api.patch(`/news/posts/${postId}/`, payload);
  return res.data as NewsPost;
}

export async function deleteNewsPost(postId: number) {
  await api.delete(`/news/posts/${postId}/`);
}

// ---------------------------------------------------------------------------
// CSR Initiatives
// ---------------------------------------------------------------------------
export const CSR_QUERY_KEY = ['csr'] as const;

export function useCsr(enabled = true) {
  return useQuery<unknown[]>({
    queryKey: CSR_QUERY_KEY,
    queryFn: async () => {
      const res = await api.get('/csr/initiatives/');
      return Array.isArray(res.data) ? res.data : [];
    },
    staleTime: 60_000,
    enabled,
  });
}

// ---------------------------------------------------------------------------
// Feed
// ---------------------------------------------------------------------------
export const FEED_QUERY_KEY = ['feed'] as const;

export function useFeed(enabled = true) {
  return useQuery<unknown>({
    queryKey: FEED_QUERY_KEY,
    queryFn: async () => {
      // Reuse the existing fetchFeed helper to keep parity
      const { fetchFeed } = await import('@/lib/feed');
      return fetchFeed();
    },
    staleTime: 30_000,
    enabled,
  });
}

export function useInvalidateFeed() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: FEED_QUERY_KEY });
}
