'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import axios from 'axios';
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

const toRequestParams = (filters: DirectoryFilters) => {
  const params: Record<string, string> = {};
  if (filters.name.trim()) params.name = filters.name.trim();
  if (filters.program.trim()) params.program = filters.program.trim();
  if (filters.graduation_year.trim()) {
    params.graduation_year = filters.graduation_year.trim();
  }
  if (filters.occupation.trim()) params.occupation = filters.occupation.trim();
  return Object.keys(params).length ? params : undefined;
};

const isActiveConnectionStatus = (status: string) =>
  status === 'pending' || status === 'accepted';

export default function DirectoryPage() {
  const [viewerProfileId, setViewerProfileId] = useState<number | null>(null);
  const [viewer, setViewer] = useState<ViewerState>(DEFAULT_VIEWER);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [requests, setRequests] = useState<ConnectionRequest[]>([]);
  const [filters, setFilters] = useState<DirectoryFilters>(initialFilters);
  const [appliedFilters, setAppliedFilters] = useState<DirectoryFilters>(initialFilters);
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

  const loadProfiles = useCallback(async (nextFilters: DirectoryFilters) => {
    setIsProfilesLoading(true);
    setProfilesError('');
    try {
      const response = await api.get('/profiles/', {
        params: toRequestParams(nextFilters),
      });
      setProfiles(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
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
    void loadProfiles(appliedFilters);
  }, [appliedFilters, loadProfiles]);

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
    setAppliedFilters({
      name: filters.name.trim(),
      program: filters.program.trim(),
      graduation_year: filters.graduation_year.trim(),
      occupation: filters.occupation.trim(),
    });
  };

  const clearFilters = () => {
    setFilters(initialFilters);
    setAppliedFilters(initialFilters);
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
      await Promise.all([loadRequests(), loadProfiles(appliedFilters)]);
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
      await Promise.all([loadRequests(), loadProfiles(appliedFilters)]);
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

  const rightPanel = (
    <DirectoryRightPanelCards
      isProfilesLoading={isProfilesLoading}
      isRequestsLoading={isRequestsLoading}
      profilesCount={profiles.length}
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
                      {isProfilesLoading ? 'Loading...' : `${profiles.length} results`}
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
