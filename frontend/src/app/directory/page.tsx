'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import axios from 'axios';
import {
  usePathname,
  useRouter,
  useSearchParams,
  type ReadonlyURLSearchParams,
} from 'next/navigation';
import { AlumniCard } from '@/components/directory/alumni-card';
import {
  DirectoryFiltersBar,
  type DirectoryFilterValues,
} from '@/components/directory/directory-filters-bar';
import { DirectoryRightPanelCards } from '@/components/directory/directory-right-panel-cards';
import { DirectorySidebar } from '@/components/directory/directory-sidebar';
import { AppShell } from '@/components/layout/app-shell';
import { ApprovalBanner } from '@/components/layout/approval-banner';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import api from '@/lib/api';

type UserSummary = {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
};

type Profile = {
  id: number;
  user: UserSummary;
  program?: string;
  graduation_year?: number | null;
  current_occupation?: string;
  contact_email?: string;
  contact_phone?: string;
  profile_picture_url?: string;
  avatar_version?: number | null;
};

type ConnectionRequest = {
  id: number;
  from_profile: number;
  to_profile: number;
  status: string;
  is_incoming: boolean;
};

type DirectoryPagination = {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
};

type DirectoryFilters = DirectoryFilterValues;

type ViewerState = {
  id: number | null;
  name: string;
  role: string | null;
  approvalStatus: string | null;
  headline: string;
  location: string;
  avatarUrl: string | null;
  avatarVersion: number | null;
};

const initialFilters: DirectoryFilters = {
  name: '',
  program: '',
  graduation_year: '',
  occupation: '',
};

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 10;

const initialPagination: DirectoryPagination = {
  page: DEFAULT_PAGE,
  page_size: DEFAULT_PAGE_SIZE,
  total: 0,
  total_pages: 1,
  has_next: false,
  has_prev: false,
};

const DEFAULT_VIEWER: ViewerState = {
  id: null,
  name: 'Alumni member',
  role: null,
  approvalStatus: null,
  headline: 'Alumni member',
  location: '',
  avatarUrl: null,
  avatarVersion: null,
};

const getErrorMessage = (error: unknown, fallback: string) => {
  if (!axios.isAxiosError(error)) return fallback;
  return error.response?.data?.detail || error.response?.data?.error || fallback;
};

const parsePageParam = (value: string | null | undefined) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) return DEFAULT_PAGE;
  return Math.floor(parsed);
};

const readFiltersFromSearchParams = (
  searchParams: URLSearchParams | ReadonlyURLSearchParams
): DirectoryFilters => ({
  name: (searchParams.get('query') || '').trim(),
  program: (searchParams.get('program') || '').trim(),
  graduation_year: (searchParams.get('year') || '').trim(),
  occupation: (searchParams.get('occupation') || '').trim(),
});

const areFiltersEqual = (left: DirectoryFilters, right: DirectoryFilters) =>
  left.name === right.name &&
  left.program === right.program &&
  left.graduation_year === right.graduation_year &&
  left.occupation === right.occupation;

const normalizeNameFilter = (value: string) =>
  value
    .toLowerCase()
    .replace(/[.,\-_'""]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const toRequestParams = (
  filters: DirectoryFilters,
  page: number,
  pageSize: number
) => {
  const params: Record<string, string> = {};
  params.page = String(page);
  params.page_size = String(pageSize);
  const normalizedName = normalizeNameFilter(filters.name);
  if (normalizedName) params.name = normalizedName;
  if (filters.program.trim()) params.program = filters.program.trim();
  if (filters.graduation_year.trim()) {
    params.year = filters.graduation_year.trim();
  }
  if (filters.occupation.trim()) params.occupation = filters.occupation.trim();
  return params;
};

const isActiveConnectionStatus = (status: string) =>
  status === 'pending' || status === 'accepted';

export default function DirectoryPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const filtersFromUrl = useMemo(
    () => readFiltersFromSearchParams(searchParams),
    [searchParams]
  );
  const pageFromUrl = useMemo(
    () => parsePageParam(searchParams.get('page')),
    [searchParams]
  );

  const [viewerProfileId, setViewerProfileId] = useState<number | null>(null);
  const [viewer, setViewer] = useState<ViewerState>(DEFAULT_VIEWER);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [pagination, setPagination] = useState<DirectoryPagination>(initialPagination);
  const [requests, setRequests] = useState<ConnectionRequest[]>([]);
  const [filters, setFilters] = useState<DirectoryFilters>(filtersFromUrl);
  const [appliedFilters, setAppliedFilters] = useState<DirectoryFilters>(filtersFromUrl);
  const [currentPage, setCurrentPage] = useState<number>(pageFromUrl);
  const [isProfilesLoading, setIsProfilesLoading] = useState(true);
  const [isRequestsLoading, setIsRequestsLoading] = useState(true);
  const [profilesError, setProfilesError] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [pendingConnectIds, setPendingConnectIds] = useState<Record<number, boolean>>({});
  const [pendingRequestIds, setPendingRequestIds] = useState<Record<number, boolean>>({});

  const setConnectPending = (profileId: number, nextState: boolean) => {
    setPendingConnectIds((previous) => {
      const next = { ...previous };
      if (nextState) next[profileId] = true;
      else delete next[profileId];
      return next;
    });
  };

  const setRequestPending = (requestId: number, nextState: boolean) => {
    setPendingRequestIds((previous) => {
      const next = { ...previous };
      if (nextState) next[requestId] = true;
      else delete next[requestId];
      return next;
    });
  };

  const updateDirectoryUrl = useCallback(
    (nextFilters: DirectoryFilters, nextPage: number) => {
      const nextParams = new URLSearchParams();
      if (nextFilters.name.trim()) nextParams.set('query', nextFilters.name.trim());
      if (nextFilters.program.trim()) nextParams.set('program', nextFilters.program.trim());
      if (nextFilters.graduation_year.trim()) {
        nextParams.set('year', nextFilters.graduation_year.trim());
      }
      if (nextFilters.occupation.trim()) {
        nextParams.set('occupation', nextFilters.occupation.trim());
      }
      if (nextPage > DEFAULT_PAGE) {
        nextParams.set('page', String(nextPage));
      }

      const queryString = nextParams.toString();
      const href = queryString ? `${pathname}?${queryString}` : pathname;
      router.replace(href, { scroll: false });
    },
    [pathname, router]
  );

  const loadViewer = useCallback(async () => {
    try {
      const response = await api.get('/profile/me/');
      const userData = response.data?.user || {};
      const profileData = response.data?.profile || {};
      const id = Number(profileData?.id);
      const fullName = `${userData.first_name || ''} ${userData.last_name || ''}`.trim();

      setViewerProfileId(Number.isFinite(id) ? id : null);
      setViewer({
        id: Number.isFinite(id) ? id : null,
        name: fullName || userData.username || 'Alumni member',
        role: typeof profileData.role === 'string' ? profileData.role : null,
        approvalStatus:
          typeof profileData.approval_status === 'string'
            ? profileData.approval_status
            : null,
        headline:
          typeof profileData.current_occupation === 'string' &&
          profileData.current_occupation.trim()
            ? profileData.current_occupation
            : 'Alumni member',
        location:
          typeof profileData.location === 'string' ? profileData.location : '',
        avatarUrl:
          typeof profileData.profile_picture_url === 'string'
            ? profileData.profile_picture_url
            : null,
        avatarVersion:
          typeof profileData.avatar_version === 'number'
            ? profileData.avatar_version
            : null,
      });
    } catch {
      setViewerProfileId(null);
      setViewer(DEFAULT_VIEWER);
    }
  }, []);

  const loadProfiles = useCallback(async (nextFilters: DirectoryFilters, page: number) => {
    setIsProfilesLoading(true);
    setProfilesError('');
    try {
      const response = await api.get('/profiles/verified/', {
        params: toRequestParams(nextFilters, page, DEFAULT_PAGE_SIZE),
      });
      const payload = response.data;
      if (Array.isArray(payload)) {
        setProfiles(payload);
        setPagination({
          page,
          page_size: DEFAULT_PAGE_SIZE,
          total: payload.length,
          total_pages: 1,
          has_next: false,
          has_prev: false,
        });
        return;
      }

      const nextResults = Array.isArray(payload?.results) ? payload.results : [];
      const rawPagination = payload?.pagination || {};
      const nextPage = Number(rawPagination.page);
      const nextPageSize = Number(rawPagination.page_size);
      const nextTotal = Number(rawPagination.total);
      const nextTotalPages = Number(rawPagination.total_pages);

      setProfiles(nextResults);
      setPagination({
        page:
          Number.isFinite(nextPage) && nextPage >= DEFAULT_PAGE
            ? Math.floor(nextPage)
            : page,
        page_size:
          Number.isFinite(nextPageSize) && nextPageSize >= 1
            ? Math.floor(nextPageSize)
            : DEFAULT_PAGE_SIZE,
        total:
          Number.isFinite(nextTotal) && nextTotal >= 0 ? Math.floor(nextTotal) : 0,
        total_pages:
          Number.isFinite(nextTotalPages) && nextTotalPages >= 1
            ? Math.floor(nextTotalPages)
            : 1,
        has_next: Boolean(rawPagination.has_next),
        has_prev: Boolean(rawPagination.has_prev),
      });
    } catch (error) {
      setProfiles([]);
      setPagination(initialPagination);
      setProfilesError(getErrorMessage(error, 'Unable to load alumni directory.'));
    } finally {
      setIsProfilesLoading(false);
    }
  }, []);

  const loadRequests = useCallback(async () => {
    setIsRequestsLoading(true);
    try {
      const response = await api.get('/connections/');
      setRequests(Array.isArray(response.data) ? response.data : []);
    } catch {
      setRequests([]);
    } finally {
      setIsRequestsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadViewer();
    void loadRequests();
  }, [loadViewer, loadRequests]);

  useEffect(() => {
    setFilters((previous) =>
      areFiltersEqual(previous, filtersFromUrl) ? previous : filtersFromUrl
    );
    setAppliedFilters((previous) =>
      areFiltersEqual(previous, filtersFromUrl) ? previous : filtersFromUrl
    );
    setCurrentPage((previous) => (previous === pageFromUrl ? previous : pageFromUrl));
  }, [filtersFromUrl, pageFromUrl]);

  useEffect(() => {
    void loadProfiles(appliedFilters, currentPage);
  }, [appliedFilters, currentPage, loadProfiles]);

  useEffect(() => {
    if (!actionError && !actionMessage) return;
    const timer = window.setTimeout(() => {
      setActionError('');
      setActionMessage('');
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [actionError, actionMessage]);

  const connectionByProfile = useMemo(() => {
    const map: Record<number, ConnectionRequest> = {};
    requests.forEach((request) => {
      const otherProfileId = request.is_incoming
        ? request.from_profile
        : request.to_profile;
      if (!map[otherProfileId]) {
        map[otherProfileId] = request;
      }
    });
    return map;
  }, [requests]);

  const incomingPendingCount = useMemo(
    () =>
      requests.filter(
        (request) => request.is_incoming && request.status === 'pending'
      ).length,
    [requests]
  );

  const outgoingPendingCount = useMemo(
    () =>
      requests.filter(
        (request) => !request.is_incoming && request.status === 'pending'
      ).length,
    [requests]
  );

  const connectedCount = useMemo(
    () => requests.filter((request) => request.status === 'accepted').length,
    [requests]
  );

  const handleFilterSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextFilters = {
      name: filters.name.trim(),
      program: filters.program.trim(),
      graduation_year: filters.graduation_year.trim(),
      occupation: filters.occupation.trim(),
    };
    setAppliedFilters(nextFilters);
    setCurrentPage(DEFAULT_PAGE);
    updateDirectoryUrl(nextFilters, DEFAULT_PAGE);
  };

  const clearFilters = () => {
    setFilters(initialFilters);
    setAppliedFilters(initialFilters);
    setCurrentPage(DEFAULT_PAGE);
    updateDirectoryUrl(initialFilters, DEFAULT_PAGE);
  };

  const goToPage = (nextPage: number) => {
    const normalizedPage = Math.max(DEFAULT_PAGE, nextPage);
    if (normalizedPage === currentPage) return;
    setCurrentPage(normalizedPage);
    updateDirectoryUrl(appliedFilters, normalizedPage);
  };

  const handlePreviousPage = () => {
    if (!pagination.has_prev) return;
    goToPage(currentPage - 1);
  };

  const handleNextPage = () => {
    if (!pagination.has_next) return;
    goToPage(currentPage + 1);
  };

  const handleConnect = async (profileId: number) => {
    if (pendingConnectIds[profileId]) return;
    const existing = connectionByProfile[profileId];
    if (existing && isActiveConnectionStatus(existing.status)) return;

    setConnectPending(profileId, true);
    setActionError('');
    setActionMessage('');
    try {
      await api.post('/connections/', { to_profile: profileId, message: '' });
      await Promise.all([loadRequests(), loadProfiles(appliedFilters, currentPage)]);
      setActionMessage('Connection request sent.');
    } catch (error) {
      setActionError(getErrorMessage(error, 'Unable to send connection request.'));
    } finally {
      setConnectPending(profileId, false);
    }
  };

  const handleRequestStatus = async (
    requestId: number,
    status: 'accepted' | 'declined' | 'canceled'
  ) => {
    if (pendingRequestIds[requestId]) return;

    setRequestPending(requestId, true);
    setActionError('');
    setActionMessage('');
    try {
      await api.patch(`/connections/${requestId}/`, { status });
      await Promise.all([loadRequests(), loadProfiles(appliedFilters, currentPage)]);
      setActionMessage(
        status === 'accepted'
          ? 'Connection request accepted.'
          : status === 'declined'
            ? 'Connection request declined.'
            : 'Connection request canceled.'
      );
    } catch (error) {
      setActionError(
        getErrorMessage(error, 'Unable to update connection request.')
      );
    } finally {
      setRequestPending(requestId, false);
    }
  };

  const hasActiveFilters = useMemo(
    () =>
      Boolean(
        appliedFilters.name ||
          appliedFilters.program ||
          appliedFilters.graduation_year ||
          appliedFilters.occupation
      ),
    [appliedFilters]
  );

  const activeFilterChips = useMemo(
    () =>
      [
        { key: 'name', label: 'Name', value: appliedFilters.name },
        { key: 'program', label: 'Program', value: appliedFilters.program },
        {
          key: 'graduation_year',
          label: 'Graduation year',
          value: appliedFilters.graduation_year,
        },
        {
          key: 'occupation',
          label: 'Occupation',
          value: appliedFilters.occupation,
        },
      ].filter(
        (filter): filter is { key: keyof DirectoryFilters; label: string; value: string } =>
          Boolean(filter.value)
      ),
    [appliedFilters]
  );

  const showingStart = useMemo(() => {
    if (pagination.total === 0 || profiles.length === 0) return 0;
    return (pagination.page - 1) * pagination.page_size + 1;
  }, [pagination.page, pagination.page_size, pagination.total, profiles.length]);

  const showingEnd = useMemo(() => {
    if (pagination.total === 0 || profiles.length === 0) return 0;
    return Math.min(showingStart + profiles.length - 1, pagination.total);
  }, [pagination.total, profiles.length, showingStart]);

  const rightPanel = (
    <DirectoryRightPanelCards
      isProfilesLoading={isProfilesLoading}
      isRequestsLoading={isRequestsLoading}
      profilesCount={pagination.total}
      connectedCount={connectedCount}
      incomingPendingCount={incomingPendingCount}
      outgoingPendingCount={outgoingPendingCount}
    />
  );

  return (
    <AppShell title="Alumni directory">
      <div className="min-h-full bg-[#F3F4F6] px-4 pb-10 md:px-6 xl:px-8">
        <div className="mx-auto mt-6 w-full max-w-[1408px]">
          <div className="grid gap-6 xl:grid-cols-[300px_minmax(640px,760px)_300px]">
            <aside className="hidden xl:block">
              <div className="sticky top-20">
                <DirectorySidebar
                  viewer={viewer}
                  pendingRequestsCount={
                    isRequestsLoading
                      ? null
                      : incomingPendingCount + outgoingPendingCount
                  }
                  connectedCount={isRequestsLoading ? null : connectedCount}
                  requestedCount={isRequestsLoading ? null : outgoingPendingCount}
                />
              </div>
            </aside>

            <main className="min-w-0 space-y-4">
              <ApprovalBanner />

              <div className="xl:hidden">
                <DirectorySidebar
                  viewer={viewer}
                  pendingRequestsCount={
                    isRequestsLoading
                      ? null
                      : incomingPendingCount + outgoingPendingCount
                  }
                  connectedCount={isRequestsLoading ? null : connectedCount}
                  requestedCount={isRequestsLoading ? null : outgoingPendingCount}
                />
              </div>

              <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardContent className="space-y-4 p-5">
                  <div>
                    <h1 className="text-[20px] font-semibold text-slate-900">
                      Alumni directory
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                      Search verified alumni by name, program, graduation year,
                      and occupation.
                    </p>
                  </div>

                  <DirectoryFiltersBar
                    filters={filters}
                    activeFilters={activeFilterChips}
                    onFilterChange={(field, value) =>
                      setFilters((previous) => ({ ...previous, [field]: value }))
                    }
                    onSubmit={handleFilterSubmit}
                    onClear={clearFilters}
                  />
                </CardContent>
              </Card>

              {profilesError ? (
                <AlertBanner variant="error" title="Directory unavailable">
                  {profilesError}
                </AlertBanner>
              ) : null}

              {actionError ? (
                <AlertBanner variant="error" title="Action failed">
                  {actionError}
                </AlertBanner>
              ) : null}

              {actionMessage ? (
                <AlertBanner variant="success">{actionMessage}</AlertBanner>
              ) : null}

              <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <CardTitle className="text-[18px] font-semibold text-slate-900">
                        Verified alumni
                      </CardTitle>
                      <p className="mt-1 text-sm text-slate-500">
                        {hasActiveFilters
                          ? 'Showing filtered directory results.'
                          : 'Showing all approved, visible alumni profiles.'}
                      </p>
                    </div>
                    <span className="text-sm text-slate-500">
                      {isProfilesLoading
                        ? 'Loading...'
                        : pagination.total === 0
                          ? '0 results'
                          : `Showing ${showingStart}-${showingEnd} of ${pagination.total}`}
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 pt-0">
                  {isProfilesLoading ? (
                    <div className="space-y-3">
                      {Array.from({ length: 4 }).map((_, index) => (
                        <Card
                          key={`directory-loading-${index}`}
                          className="rounded-xl border border-[#E5E7EB] shadow-none"
                        >
                          <CardContent className="h-24 animate-pulse rounded-xl bg-slate-100" />
                        </Card>
                      ))}
                    </div>
                  ) : profiles.length === 0 ? (
                    <EmptyState
                      title="No alumni found"
                      description="Try adjusting your filters to widen the search."
                    />
                  ) : (
                    <div className="space-y-3">
                      {profiles.map((profile) => {
                        const isSelf = viewerProfileId === profile.id;
                        const connection = connectionByProfile[profile.id];
                        const isConnectBusy = Boolean(pendingConnectIds[profile.id]);
                        const isRequestBusy = Boolean(
                          connection ? pendingRequestIds[connection.id] : false
                        );

                        return (
                          <AlumniCard
                            key={profile.id}
                            profile={profile}
                            isSelf={isSelf}
                            connection={connection}
                            isConnectBusy={isConnectBusy}
                            isRequestBusy={isRequestBusy}
                            onConnect={() => void handleConnect(profile.id)}
                            onAcceptIncoming={() => {
                              if (!connection) return;
                              void handleRequestStatus(connection.id, 'accepted');
                            }}
                            onDeclineIncoming={() => {
                              if (!connection) return;
                              void handleRequestStatus(connection.id, 'declined');
                            }}
                            onCancelOutgoing={() => {
                              if (!connection) return;
                              void handleRequestStatus(connection.id, 'canceled');
                            }}
                          />
                        );
                      })}
                    </div>
                  )}

                  {!isProfilesLoading && pagination.total > 0 ? (
                    <div className="mt-1 flex flex-col gap-3 border-t border-[#E5E7EB] pt-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="space-y-1">
                        <p className="text-sm text-slate-600">
                          Page {pagination.page} of {pagination.total_pages}
                        </p>
                        <p className="text-sm text-slate-500">
                          Showing {showingStart}-{showingEnd} of {pagination.total}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          className="h-9 rounded-full border-[#E5E7EB] px-4 text-slate-700 hover:bg-slate-100"
                          onClick={handlePreviousPage}
                          disabled={!pagination.has_prev || isProfilesLoading}
                        >
                          Previous
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          className="h-9 rounded-full border-[#E5E7EB] px-4 text-slate-700 hover:bg-slate-100"
                          onClick={handleNextPage}
                          disabled={!pagination.has_next || isProfilesLoading}
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            </main>

            <aside className="hidden xl:block">
              <div className="sticky top-20">{rightPanel}</div>
            </aside>
          </div>

          <div className="mt-6 xl:hidden">{rightPanel}</div>
        </div>
      </div>
    </AppShell>
  );
}
