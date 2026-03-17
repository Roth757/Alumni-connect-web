import api from '@/lib/api';

export type DashboardProfileSummary = {
  id: number;
  username: string;
  full_name: string;
  first_name: string;
  last_name: string;
  email: string;
  program: string;
  graduation_year: number | null;
  headline: string;
  bio: string;
  contact_email: string;
  contact_phone: string;
  profile_image: string;
  updated_at: string;
};

export type DashboardMetrics = {
  connected_networks: number;
  pending_connection_requests: {
    sent: number;
    received: number;
  };
  active_mentorships: number;
  job_applications_by_status: Record<string, number>;
  registered_events: number;
  csr_participation: number;
};

export type DashboardRecentEvent = {
  id: number;
  event_id: number;
  title: string;
  status: string;
  registered_at: string;
};

export type DashboardRecentCsr = {
  id: number;
  initiative_id: number;
  title: string;
  status: string;
  joined_at: string;
};

export type DashboardSummaryResponse = {
  profile_summary: DashboardProfileSummary;
  metrics: DashboardMetrics;
  recent: {
    events: DashboardRecentEvent[];
    csr_history: DashboardRecentCsr[];
  };
};

export type DashboardActivityItem = {
  activity_type: string;
  description: string;
  created_at: string;
  metadata?: Record<string, unknown> | null;
};

export type DashboardActivityResponse = {
  page: number;
  page_size: number;
  total: number;
  has_next: boolean;
  items: DashboardActivityItem[];
};

export type AccountSettings = {
  id: number;
  email_notifications_enabled: boolean;
  push_notifications_enabled: boolean;
  event_notifications_enabled: boolean;
  mentorship_notifications_enabled: boolean;
  job_notifications_enabled: boolean;
  csr_notifications_enabled: boolean;
  profile_visibility: 'public' | 'alumni' | 'private';
  network_visibility: 'public' | 'alumni' | 'private';
  activity_visibility: 'public' | 'alumni' | 'private';
  allow_connection_requests: boolean;
  updated_at: string;
};

export type UpdateAccountSettingsPayload = Partial<
  Omit<AccountSettings, 'id' | 'updated_at'>
>;

export const fetchDashboardSummary = async () => {
  const response = await api.get('/dashboard/summary/');
  return response.data as DashboardSummaryResponse;
};

export const fetchDashboardActivity = async (
  page = 1,
  pageSize = 20
) => {
  const response = await api.get('/dashboard/activity/', {
    params: {
      page,
      page_size: pageSize,
    },
  });
  return response.data as DashboardActivityResponse;
};

export const fetchAccountSettings = async () => {
  const response = await api.get('/account/settings/');
  return response.data as AccountSettings;
};

export const updateAccountSettings = async (
  payload: UpdateAccountSettingsPayload
) => {
  const response = await api.patch('/account/settings/', payload);
  return response.data as AccountSettings;
};

export type ProfileMeResponse = {
  user?: {
    id?: number;
    username?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
  };
  profile?: {
    id?: number;
    program?: string;
    graduation_year?: number | null;
    current_occupation?: string;
    contact_email?: string;
    contact_phone?: string;
    bio?: string;
    profile_picture_url?: string;
    updated_at?: string;
  };
};

export type UpdateProfilePayload = {
  first_name?: string;
  last_name?: string;
  email?: string;
  program?: string;
  graduation_year?: number | null;
  current_occupation?: string;
  contact_email?: string;
  contact_phone?: string;
  bio?: string;
};

export const fetchCurrentProfile = async () => {
  const response = await api.get('/profile/me/');
  return response.data as ProfileMeResponse;
};

export const updateCurrentProfile = async (payload: UpdateProfilePayload) => {
  const response = await api.patch('/profile/me/', payload);
  return response.data as ProfileMeResponse;
};
