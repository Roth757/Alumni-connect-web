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

export function useEvents(enabled = true) {
  return useQuery<unknown[]>({
    queryKey: EVENTS_QUERY_KEY,
    queryFn: async () => {
      const res = await api.get('/events/');
      return Array.isArray(res.data) ? res.data : [];
    },
    staleTime: 60_000,
    enabled,
  });
}

export function useInvalidateEvents() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: EVENTS_QUERY_KEY });
}

// ---------------------------------------------------------------------------
// Jobs
// ---------------------------------------------------------------------------
export const JOBS_QUERY_KEY = ['jobs'] as const;

export function useJobs(enabled = true) {
  return useQuery<unknown[]>({
    queryKey: JOBS_QUERY_KEY,
    queryFn: async () => {
      const res = await api.get('/jobs/');
      return Array.isArray(res.data) ? res.data : [];
    },
    staleTime: 60_000,
    enabled,
  });
}

export function useInvalidateJobs() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: JOBS_QUERY_KEY });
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

export function useNews(enabled = true) {
  return useQuery<unknown[]>({
    queryKey: NEWS_QUERY_KEY,
    queryFn: async () => {
      const res = await api.get('/news/posts/');
      return Array.isArray(res.data) ? res.data : [];
    },
    staleTime: 60_000,
    enabled,
  });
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
