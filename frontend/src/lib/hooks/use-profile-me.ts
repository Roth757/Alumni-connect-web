import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { ProfileMeResponse } from '@/lib/feed';

const PROFILE_ME_QUERY_KEY = ['profile', 'me'] as const;

async function fetchProfile(): Promise<ProfileMeResponse> {
  const response = await api.get('/profile/me/');
  return (response.data || {}) as ProfileMeResponse;
}

/**
 * Drop-in replacement for raw `fetchProfileMe()` calls.
 *
 * Benefits over the manual useEffect pattern:
 * - Automatic cache (staleTime 30 s matches the old TTL)
 * - Request deduplication across components
 * - Background refetch after staleTime
 * - No duplicate loading spinners
 */
export function useProfileMe(enabled = true) {
  return useQuery<ProfileMeResponse>({
    queryKey: PROFILE_ME_QUERY_KEY,
    queryFn: fetchProfile,
    staleTime: 30_000, // matches old PROFILE_ME_CACHE_TTL_MS
    enabled,
  });
}

/** Imperatively invalidate profile cache (call on login/logout/avatar upload). */
export function useInvalidateProfileMe() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: PROFILE_ME_QUERY_KEY });
}
