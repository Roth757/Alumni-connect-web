import api from '@/lib/api';

export type AdminUser = {
  id: number;
  role: string;
  approval_status: string;
  program: string;
  graduation_year: number | null;
  current_occupation: string;
  contact_email: string;
  contact_phone: string;
  bio: string;
  directory_visibility?: string;
  share_email?: boolean;
  share_phone?: boolean;
  allow_messages?: boolean;
  notify_email?: boolean;
  notify_sms?: boolean;
  notify_in_app?: boolean;
  is_active: boolean;
  username: string;
  first_name: string;
  last_name: string;
  email: string;
};

export type AdminDashboardOverview = {
  generated_at: string;
  user_statistics: {
    total: number;
    approved: number;
    pending: number;
    rejected: number;
    suspended: number;
  };
  active_connections: number;
  job_postings: Record<string, number>;
  csr_participation: {
    total: number;
    breakdown: Record<string, number>;
  };
  queues: {
    pending_registrations: number;
    flagged_post_reports: number;
    flagged_message_reports: number;
    job_approval_queue: number;
  };
};

export type ModeratorAssignment = {
  id: number;
  moderator: number;
  moderator_detail: {
    id: number;
    user: {
      username: string;
      first_name: string;
      last_name: string;
    };
    role: string;
  };
  assigned_by: number | null;
  is_active: boolean;
  notes: string;
  assigned_at: string;
  revoked_at: string | null;
};

export type ModeratorsPayload = {
  assignments: ModeratorAssignment[];
  candidates: Array<{
    id: number;
    role: string;
    user: {
      username: string;
      first_name: string;
      last_name: string;
    };
  }>;
};

export type ModerationQueueItem = {
  id: string;
  source: 'post_report' | 'message_report';
  status: string;
  reason_code?: string;
  details?: string;
  created_at: string;
  reporter: {
    id: number;
    user: {
      username: string;
      first_name: string;
      last_name: string;
    };
  };
  target_profile?: {
    id: number;
    user: {
      username: string;
      first_name: string;
      last_name: string;
    };
  } | null;
  preview?: string;
  object_id: number;
};

export type JobApprovalItem = {
  id: number;
  title: string;
  company_display: string;
  status: string;
  location: string;
  job_type: string;
  description: string;
  review_feedback?: string;
  created_at: string;
  application_deadline?: string | null;
};

export type NewsAdminItem = {
  id: number;
  title: string;
  body: string;
  body_rich?: unknown;
  posting_style: 'event' | 'feed' | 'news';
  status: 'draft' | 'published' | 'archived';
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

export type EventAdminItem = {
  id: number;
  title: string;
  description: string;
  description_rich?: unknown;
  location: string;
  start_at: string;
  end_at: string | null;
  category: 'general' | 'reunion' | 'networking' | 'workshop';
  capacity: number | null;
  registration_fee: string;
  registration_currency: string;
  status: 'draft' | 'live' | 'completed' | 'canceled';
  created_at: string;
  updated_at: string;
};

export type ReportsOverview = {
  generated_at: string;
  user_statistics: {
    total_users: number;
    approved_users: number;
    pending_users: number;
    suspended_users: number;
  };
  active_connections: number;
  job_postings: Record<string, number>;
  csr_participation: {
    total_participations: number;
    participation_by_type: Record<string, number>;
  };
};

export type CsrReport = {
  generated_at: string;
  totals: {
    total: number;
    donation: number;
    fundraising: number;
    volunteer: number;
  };
  rows: Array<{
    initiative_id: number;
    initiative__title: string;
    participation_type: string;
    payment_status: string | null;
    volunteer_status: string | null;
    total: number;
  }>;
};

export type SystemSetting = {
  id: number;
  key: string;
  category: string;
  value: unknown;
  default_value: unknown;
  value_type: 'integer' | 'boolean' | 'string' | 'json';
  description: string;
  is_editable: boolean;
  updated_by: number | null;
  created_at: string;
  updated_at: string;
};

export type AuditLog = {
  id: number;
  actor: number | null;
  actor_username: string;
  module: string;
  action: string;
  target_type: string;
  target_id: string;
  result: 'success' | 'denied' | 'failed';
  message: string;
  metadata: Record<string, unknown> | null;
  ip_address: string | null;
  user_agent: string;
  created_at: string;
};

export const getAdminDashboardOverview = async () => {
  const response = await api.get<AdminDashboardOverview>('/admin/dashboard/overview/');
  return response.data;
};

export const getAdminUsers = async (params?: {
  q?: string;
  role?: string;
  approval_status?: string;
  state?: string;
}) => {
  const response = await api.get<AdminUser[]>('/admin/users/', { params });
  return response.data;
};

export const getAdminUser = async (profileId: number) => {
  const response = await api.get<AdminUser>(`/admin/users/${profileId}/`);
  return response.data;
};

export const updateAdminUser = async (
  profileId: number,
  payload: Partial<AdminUser>
) => {
  const response = await api.patch<AdminUser>(`/admin/users/${profileId}/`, payload);
  return response.data;
};

export const suspendAdminUser = async (profileId: number, reason: string) => {
  const response = await api.post(`/admin/users/${profileId}/suspend/`, { reason });
  return response.data;
};

export const unsuspendAdminUser = async (profileId: number) => {
  const response = await api.post(`/admin/users/${profileId}/unsuspend/`);
  return response.data;
};

export const softDeleteAdminUser = async (profileId: number) => {
  await api.delete(`/admin/users/${profileId}/`);
};

export const getSuspendedUsers = async () => {
  const response = await api.get<AdminUser[]>('/admin/users/suspended/');
  return response.data;
};

export const getRegistrationQueue = async () => {
  const response = await api.get<AdminUser[]>('/admin/registrations/');
  return response.data;
};

export const approveRegistration = async (profileId: number, review_notes = '') => {
  const response = await api.post<AdminUser>(`/admin/registrations/${profileId}/approve/`, {
    review_notes,
  });
  return response.data;
};

export const rejectRegistration = async (profileId: number, review_notes = '') => {
  const response = await api.post<AdminUser>(`/admin/registrations/${profileId}/reject/`, {
    review_notes,
  });
  return response.data;
};

export const getModerators = async () => {
  const response = await api.get<ModeratorsPayload>('/admin/roles/moderators/');
  return response.data;
};

export const assignModerator = async (profileId: number, notes = '') => {
  const response = await api.post<ModeratorAssignment>('/admin/roles/moderators/assign/', {
    profile_id: profileId,
    notes,
  });
  return response.data;
};

export const revokeModerator = async (profileId: number, notes = '') => {
  const response = await api.post<ModeratorAssignment>(
    `/admin/roles/moderators/${profileId}/revoke/`,
    { notes }
  );
  return response.data;
};

export const getFlaggedContentQueue = async (source?: 'post_report' | 'message_report') => {
  const response = await api.get<ModerationQueueItem[]>('/admin/moderation/flagged/', {
    params: source ? { source } : undefined,
  });
  return response.data;
};

export const getFlaggedContentDetail = async (itemId: string) => {
  const response = await api.get(`/admin/moderation/flagged/${itemId}/`);
  return response.data;
};

export const resolveFlaggedContent = async (
  itemId: string,
  action: 'dismiss' | 'delete_post' | 'delete_message' | 'mark_action_taken',
  reason = ''
) => {
  const response = await api.post(`/admin/moderation/flagged/${itemId}/resolve/`, {
    action,
    reason,
  });
  return response.data;
};

export const getJobApprovalQueue = async (status?: 'pending' | 'needs_revision') => {
  const response = await api.get<JobApprovalItem[]>('/admin/jobs/approvals/', {
    params: status ? { status } : undefined,
  });
  return response.data;
};

export const approveJobAdmin = async (jobId: number, review_feedback = '') => {
  const response = await api.post<JobApprovalItem>(`/admin/jobs/${jobId}/approve/`, {
    review_feedback,
  });
  return response.data;
};

export const rejectJobAdmin = async (jobId: number, review_feedback: string) => {
  const response = await api.post<JobApprovalItem>(`/admin/jobs/${jobId}/reject/`, {
    review_feedback,
  });
  return response.data;
};

export const requestJobRevisionAdmin = async (
  jobId: number,
  review_feedback: string
) => {
  const response = await api.post<JobApprovalItem>(
    `/admin/jobs/${jobId}/request-revision/`,
    { review_feedback }
  );
  return response.data;
};

export const getAdminNews = async (params?: {
  q?: string;
  status?: string;
  posting_style?: string;
}) => {
  const response = await api.get<NewsAdminItem[]>('/admin/news/', { params });
  return response.data;
};

export const getAdminNewsItem = async (id: number) => {
  const response = await api.get<NewsAdminItem>(`/admin/news/${id}/`);
  return response.data;
};

export const createAdminNews = async (payload: Partial<NewsAdminItem>) => {
  const response = await api.post<NewsAdminItem>('/admin/news/', payload);
  return response.data;
};

export const updateAdminNews = async (id: number, payload: Partial<NewsAdminItem>) => {
  const response = await api.patch<NewsAdminItem>(`/admin/news/${id}/`, payload);
  return response.data;
};

export const deleteAdminNews = async (id: number) => {
  await api.delete(`/admin/news/${id}/`);
};

export const publishAdminNews = async (id: number) => {
  const response = await api.post<NewsAdminItem>(`/admin/news/${id}/publish/`);
  return response.data;
};

export const getAdminEvents = async (params?: {
  q?: string;
  status?: string;
  category?: string;
}) => {
  const response = await api.get<EventAdminItem[]>('/admin/events/', { params });
  return response.data;
};

export const getAdminEvent = async (id: number) => {
  const response = await api.get<EventAdminItem>(`/admin/events/${id}/`);
  return response.data;
};

export const createAdminEvent = async (payload: Partial<EventAdminItem>) => {
  const response = await api.post<EventAdminItem>('/admin/events/', payload);
  return response.data;
};

export const updateAdminEvent = async (id: number, payload: Partial<EventAdminItem>) => {
  const response = await api.patch<EventAdminItem>(`/admin/events/${id}/`, payload);
  return response.data;
};

export const deleteAdminEvent = async (id: number) => {
  await api.delete(`/admin/events/${id}/`);
};

export const publishAdminEvent = async (id: number) => {
  const response = await api.post<EventAdminItem>(`/admin/events/${id}/publish/`);
  return response.data;
};

export const getReportsOverview = async () => {
  const response = await api.get<ReportsOverview>('/admin/reports/overview/');
  return response.data;
};

export const getCsrReport = async () => {
  const response = await api.get<CsrReport>('/admin/reports/csr/');
  return response.data;
};

export const getSystemSettings = async () => {
  const response = await api.get<SystemSetting[]>('/admin/settings/');
  return response.data;
};

export const updateSystemSetting = async (key: string, value: unknown) => {
  const response = await api.put<SystemSetting>(`/admin/settings/${key}/`, { value });
  return response.data;
};

export const getAuditLogs = async (params?: {
  module?: string;
  action?: string;
  result?: string;
  actor_id?: number;
  q?: string;
  limit?: number;
}) => {
  const response = await api.get<AuditLog[]>('/admin/audit-logs/', { params });
  return response.data;
};
