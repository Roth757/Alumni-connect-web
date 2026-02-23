'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import axios from 'axios';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ChevronRight,
  Compass,
  Handshake,
  Inbox,
  LayoutDashboard,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { ConnectionsListCard } from '@/components/network/connections-list-card';
import { DiscoverListCard } from '@/components/network/discover-list-card';
import { NetworkOverviewCard } from '@/components/network/network-overview-card';
import { RequestListCard } from '@/components/network/request-list-card';
import {
  type ConnectionListItem,
  type DiscoverListItem,
  type RequestListItem,
} from '@/components/network/types';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import api from '@/lib/api';
import { getAvatarSrc } from '@/lib/identity';
import {
  buildNetworkTabHref,
  parseNetworkTab,
  type NetworkTab,
} from '@/lib/network-tabs';
import { cn } from '@/lib/utils';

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
  profile_picture_url?: string;
  avatar_version?: number | null;
  faculty?: string;
};

type ConnectionRequest = {
  id: number;
  from_profile: number;
  to_profile: number;
  status: string;
  is_incoming: boolean;
  message?: string;
  created_at?: string;
  from_profile_detail?: Profile;
  to_profile_detail?: Profile;
};

type ConnectionInfo = {
  id: number;
  status: string;
  isIncoming: boolean;
};

type ViewerState = {
  id: number | null;
  name: string;
  headline: string;
  location: string;
  avatarUrl: string | null;
  avatarVersion: number | null;
  program: string;
  graduationYear: number | null;
};

type DiscoverQuickFilterKey = 'sameProgram' | 'sameBatch' | 'withOccupation';

const TAB_LABELS: Record<NetworkTab, string> = {
  overview: 'Overview',
  requests: 'Requests',
  connections: 'Connections',
  discover: 'Discover',
};

const TAB_ICONS: Record<
  NetworkTab,
  typeof LayoutDashboard | typeof Inbox | typeof Handshake | typeof Compass
> = {
  overview: LayoutDashboard,
  requests: Inbox,
  connections: Handshake,
  discover: Compass,
};

const QUICK_FILTER_LABELS: Array<{ key: DiscoverQuickFilterKey; label: string }> = [
  { key: 'sameProgram', label: 'Same major' },
  { key: 'sameBatch', label: 'Same batch' },
  { key: 'withOccupation', label: 'Has headline' },
];

const DEFAULT_VIEWER: ViewerState = {
  id: null,
  name: 'Alumni member',
  headline: 'Alumni member',
  location: 'Location not set',
  avatarUrl: null,
  avatarVersion: null,
  program: '',
  graduationYear: null,
};

const ACTIVE_CONNECTION_STATUSES = new Set(['pending', 'accepted']);

const normalize = (value?: string | number | null) =>
  String(value ?? '')
    .trim()
    .toLowerCase();

const formatName = (profile: Profile) => {
  const fullName = `${profile.user.first_name} ${profile.user.last_name}`.trim();
  return fullName || profile.user.username;
};

const getErrorMessage = (error: unknown, fallback: string) => {
  if (!axios.isAxiosError(error)) return fallback;
  const detail = error.response?.data?.detail;
  if (typeof detail === 'string' && detail) return detail;
  const customError = error.response?.data?.error;
  if (typeof customError === 'string' && customError) return customError;
  return fallback;
};

const formatMenuClass = (isActive: boolean) =>
  cn(
    'relative flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors',
    isActive
      ? 'bg-primary-50 font-medium text-primary-900'
      : 'text-slate-700 hover:bg-slate-100'
  );

export default function NetworkPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab = parseNetworkTab(rawTab);

  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [requests, setRequests] = useState<ConnectionRequest[]>([]);
  const [viewer, setViewer] = useState<ViewerState>(DEFAULT_VIEWER);
  const [searchQuery, setSearchQuery] = useState('');
  const [quickFilters, setQuickFilters] = useState<
    Record<DiscoverQuickFilterKey, boolean>
  >({
    sameProgram: false,
    sameBatch: false,
    withOccupation: false,
  });
  const [isNetworkMenuOpen, setIsNetworkMenuOpen] = useState(false);
  const [isProfilesLoading, setIsProfilesLoading] = useState(true);
  const [isRequestsLoading, setIsRequestsLoading] = useState(true);
  const [profilesError, setProfilesError] = useState('');
  const [requestsError, setRequestsError] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [pendingRequestActions, setPendingRequestActions] = useState<
    Record<number, boolean>
  >({});
  const [pendingConnectActions, setPendingConnectActions] = useState<
    Record<number, boolean>
  >({});
  const [optimisticHiddenSuggestions, setOptimisticHiddenSuggestions] = useState<
    Record<number, boolean>
  >({});

  const setRequestPending = (requestId: number, nextState: boolean) => {
    setPendingRequestActions((previous) => {
      const next = { ...previous };
      if (nextState) next[requestId] = true;
      else delete next[requestId];
      return next;
    });
  };

  const setConnectPending = (profileId: number, nextState: boolean) => {
    setPendingConnectActions((previous) => {
      const next = { ...previous };
      if (nextState) next[profileId] = true;
      else delete next[profileId];
      return next;
    });
  };

  const setSuggestionHidden = (profileId: number, nextState: boolean) => {
    setOptimisticHiddenSuggestions((previous) => {
      const next = { ...previous };
      if (nextState) next[profileId] = true;
      else delete next[profileId];
      return next;
    });
  };

  const loadProfiles = useCallback(async () => {
    setIsProfilesLoading(true);
    setProfilesError('');
    try {
      const response = await api.get('/profiles/suggestions/', {
        params: { limit: 120 },
      });
      setProfiles(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      setProfilesError(getErrorMessage(error, 'Unable to load alumni suggestions.'));
    } finally {
      setIsProfilesLoading(false);
    }
  }, []);

  const loadRequests = useCallback(async () => {
    setIsRequestsLoading(true);
    setRequestsError('');
    try {
      const response = await api.get('/connections/');
      setRequests(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      setRequestsError(getErrorMessage(error, 'Unable to load network requests.'));
    } finally {
      setIsRequestsLoading(false);
    }
  }, []);

  const loadViewerProfile = useCallback(async () => {
    try {
      const response = await api.get('/profile/me/');
      const profileData = response.data?.profile || {};
      const userData = response.data?.user || {};
      const fullName = `${userData.first_name || ''} ${userData.last_name || ''}`.trim();
      const rawYear = Number(profileData?.graduation_year);
      setViewer({
        id: Number.isFinite(Number(profileData?.id)) ? Number(profileData.id) : null,
        name: fullName || userData.username || 'Alumni member',
        headline: profileData.current_occupation || 'Alumni member',
        location: profileData.location || 'Location not set',
        avatarUrl: profileData.profile_picture_url || null,
        avatarVersion:
          typeof profileData.avatar_version === 'number'
            ? profileData.avatar_version
            : null,
        program: typeof profileData.program === 'string' ? profileData.program : '',
        graduationYear: Number.isFinite(rawYear) ? rawYear : null,
      });
    } catch {
      setViewer(DEFAULT_VIEWER);
    }
  }, []);

  useEffect(() => {
    void loadProfiles();
    void loadRequests();
    void loadViewerProfile();
  }, [loadProfiles, loadRequests, loadViewerProfile]);

  useEffect(() => {
    if (!actionError && !actionMessage) return;
    const timer = window.setTimeout(() => {
      setActionError('');
      setActionMessage('');
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [actionError, actionMessage]);

  useEffect(() => {
    if (rawTab === activeTab) return;
    router.replace(buildNetworkTabHref(activeTab, searchParams), { scroll: false });
  }, [activeTab, rawTab, router, searchParams]);

  const switchTab = useCallback(
    (tab: NetworkTab) => {
      if (tab === activeTab) return;
      router.push(buildNetworkTabHref(tab, searchParams), { scroll: false });
      setIsNetworkMenuOpen(false);
    },
    [activeTab, router, searchParams]
  );

  const profileById = useMemo(() => {
    const result: Record<number, Profile> = {};
    profiles.forEach((profile) => {
      result[profile.id] = profile;
    });
    return result;
  }, [profiles]);

  const connectionByProfile = useMemo(() => {
    const result: Record<number, ConnectionInfo> = {};
    requests.forEach((request) => {
      const otherProfileId = request.is_incoming
        ? request.from_profile
        : request.to_profile;
      if (result[otherProfileId]) return;
      result[otherProfileId] = {
        id: request.id,
        status: request.status,
        isIncoming: request.is_incoming,
      };
    });
    return result;
  }, [requests]);

  const incomingRequests = useMemo(
    () =>
      requests.filter((request) => request.is_incoming && request.status === 'pending'),
    [requests]
  );
  const outgoingRequests = useMemo(
    () =>
      requests.filter((request) => !request.is_incoming && request.status === 'pending'),
    [requests]
  );
  const acceptedRequests = useMemo(
    () => requests.filter((request) => request.status === 'accepted'),
    [requests]
  );
  const { connectedIds, pendingIds } = useMemo(() => {
    const connected = new Set<number>();
    const pending = new Set<number>();

    requests.forEach((request) => {
      const otherProfileId = request.is_incoming
        ? request.from_profile
        : request.to_profile;
      if (request.status === 'accepted') connected.add(otherProfileId);
      if (request.status === 'pending') pending.add(otherProfileId);
    });

    return { connectedIds: connected, pendingIds: pending };
  }, [requests]);

  const outgoingPendingCount = outgoingRequests.length;
  const acceptedCount = acceptedRequests.length;
  const followingCount = acceptedCount;
  const requestMenuCount = incomingRequests.length + outgoingRequests.length;

  useEffect(() => {
    setOptimisticHiddenSuggestions((previous) => {
      const keys = Object.keys(previous);
      if (keys.length === 0) return previous;
      const next = { ...previous };
      let changed = false;
      keys.forEach((key) => {
        const profileId = Number(key);
        if (
          connectedIds.has(profileId) ||
          pendingIds.has(profileId)
        ) {
          delete next[profileId];
          changed = true;
        }
      });
      return changed ? next : previous;
    });
  }, [connectedIds, pendingIds]);

  const incomingRequestItems: RequestListItem[] = useMemo(
    () =>
      incomingRequests.map((request) => {
        const profile = request.from_profile_detail || profileById[request.from_profile];
        return {
          id: request.id,
          requestId: request.id,
          name: profile ? formatName(profile) : `Alumni #${request.from_profile}`,
          username: profile?.user.username,
          subtitle: profile?.current_occupation || 'Alumni network member',
          avatarUrl: profile?.profile_picture_url,
          avatarVersion: profile?.avatar_version,
          message: request.message,
          createdAt: request.created_at,
        };
      }),
    [incomingRequests, profileById]
  );

  const outgoingRequestItems: RequestListItem[] = useMemo(
    () =>
      outgoingRequests.map((request) => {
        const profile = request.to_profile_detail || profileById[request.to_profile];
        return {
          id: request.id,
          requestId: request.id,
          name: profile ? formatName(profile) : `Alumni #${request.to_profile}`,
          username: profile?.user.username,
          subtitle: profile?.current_occupation || 'Alumni network member',
          avatarUrl: profile?.profile_picture_url,
          avatarVersion: profile?.avatar_version,
          message: request.message,
          createdAt: request.created_at,
        };
      }),
    [outgoingRequests, profileById]
  );

  const connectionItems: ConnectionListItem[] = useMemo(
    () =>
      acceptedRequests.map((request) => {
        const profile = request.is_incoming
          ? request.from_profile_detail || profileById[request.from_profile]
          : request.to_profile_detail || profileById[request.to_profile];
        const fallbackProfileId = request.is_incoming ? request.from_profile : request.to_profile;
        return {
          id: request.id,
          connectionId: request.id,
          name: profile ? formatName(profile) : `Alumni #${fallbackProfileId}`,
          username: profile?.user.username,
          subtitle: profile?.current_occupation || 'Alumni network member',
          avatarUrl: profile?.profile_picture_url,
          avatarVersion: profile?.avatar_version,
          connectedAt: request.created_at,
        };
      }),
    [acceptedRequests, profileById]
  );

  const visibleProfiles = useMemo(
    () => profiles.filter((profile) => profile.id !== viewer.id),
    [profiles, viewer.id]
  );

  const similarityBuckets = useMemo(() => {
    const programCounts: Record<string, number> = {};
    const yearCounts: Record<string, number> = {};
    visibleProfiles.forEach((profile) => {
      const programKey = normalize(profile.program);
      if (programKey) programCounts[programKey] = (programCounts[programKey] || 0) + 1;
      if (profile.graduation_year) {
        const yearKey = String(profile.graduation_year);
        yearCounts[yearKey] = (yearCounts[yearKey] || 0) + 1;
      }
    });
    return { programCounts, yearCounts };
  }, [visibleProfiles]);

  const getMutualLine = useCallback(
    (profile: Profile) => {
      let mutualCount = 0;
      const programKey = normalize(profile.program);
      if (programKey) {
        mutualCount = Math.max(mutualCount, (similarityBuckets.programCounts[programKey] || 1) - 1);
      }
      if (profile.graduation_year) {
        mutualCount = Math.max(
          mutualCount,
          (similarityBuckets.yearCounts[String(profile.graduation_year)] || 1) - 1
        );
      }
      if (viewer.program && programKey === normalize(viewer.program)) mutualCount += 1;
      if (
        viewer.graduationYear &&
        profile.graduation_year &&
        profile.graduation_year === viewer.graduationYear
      ) {
        mutualCount += 1;
      }
      if (mutualCount > 0) return `${mutualCount} mutual alumni connections`;
      if (profile.program) return `${profile.program} alumni network`;
      return 'Growing in your alumni network';
    },
    [similarityBuckets, viewer]
  );

  const suggestedProfiles = useMemo(() => {
    const scoreProfile = (profile: Profile) => {
      let score = 0;
      if (viewer.program && normalize(profile.program) === normalize(viewer.program)) score += 3;
      if (
        viewer.graduationYear &&
        profile.graduation_year &&
        profile.graduation_year === viewer.graduationYear
      ) {
        score += 2;
      }
      if (profile.current_occupation) score += 1;
      return score;
    };

    return visibleProfiles
      .filter((profile) => {
        if (optimisticHiddenSuggestions[profile.id]) return false;
        if (connectedIds.has(profile.id)) return false;
        if (pendingIds.has(profile.id)) return false;
        const connection = connectionByProfile[profile.id];
        if (connection && ACTIVE_CONNECTION_STATUSES.has(connection.status)) return false;
        if (quickFilters.sameProgram && viewer.program) {
          if (normalize(profile.program) !== normalize(viewer.program)) return false;
        }
        if (quickFilters.sameBatch && viewer.graduationYear) {
          if (profile.graduation_year !== viewer.graduationYear) return false;
        }
        if (quickFilters.withOccupation && !profile.current_occupation) return false;
        return true;
      })
      .sort((left, right) => {
        const scoreDifference = scoreProfile(right) - scoreProfile(left);
        if (scoreDifference !== 0) return scoreDifference;
        return formatName(left).localeCompare(formatName(right));
      });
  }, [
    visibleProfiles,
    viewer,
    connectionByProfile,
    quickFilters,
    optimisticHiddenSuggestions,
    connectedIds,
    pendingIds,
  ]);

  const discoverItems: DiscoverListItem[] = useMemo(
    () =>
      suggestedProfiles.map((profile) => {
        const status = connectionByProfile[profile.id]?.status;
        return {
          id: profile.id,
          profileId: profile.id,
          name: formatName(profile),
          username: profile.user.username,
          subtitle: profile.current_occupation || 'Alumni network member',
          avatarUrl: profile.profile_picture_url,
          avatarVersion: profile.avatar_version,
          status:
            status === 'accepted'
              ? 'connected'
              : status === 'pending'
                ? 'pending'
                : 'available',
          mutualLine: getMutualLine(profile),
          faculty: profile.faculty || null,
          batch: profile.graduation_year || null,
          major: profile.program || null,
        };
      }),
    [suggestedProfiles, connectionByProfile, getMutualLine]
  );

  const overviewDiscoverItems = discoverItems.slice(0, 6);

  const syncRequestFromResponse = (
    requestId: number,
    fallbackStatus: 'accepted' | 'declined' | 'canceled',
    payload?: Partial<ConnectionRequest>
  ) => {
    setRequests((previous) =>
      previous.map((request) => {
        if (request.id !== requestId) return request;
        if (payload && typeof payload.id === 'number') {
          return {
            ...request,
            ...payload,
            id: payload.id,
            from_profile:
              typeof payload.from_profile === 'number'
                ? payload.from_profile
                : request.from_profile,
            to_profile:
              typeof payload.to_profile === 'number'
                ? payload.to_profile
                : request.to_profile,
            status: typeof payload.status === 'string' ? payload.status : fallbackStatus,
            is_incoming:
              typeof payload.is_incoming === 'boolean'
                ? payload.is_incoming
                : request.is_incoming,
          };
        }
        return { ...request, status: fallbackStatus };
      })
    );
  };

  const handleRequestStatus = async (
    requestId: number,
    status: 'accepted' | 'declined' | 'canceled'
  ) => {
    if (pendingRequestActions[requestId]) return;
    setRequestPending(requestId, true);
    setActionError('');
    setActionMessage('');
    try {
      const response = await api.patch(`/connections/${requestId}/`, { status });
      syncRequestFromResponse(requestId, status, response.data);
      setActionMessage(
        status === 'accepted'
          ? 'Connection request accepted.'
          : status === 'declined'
            ? 'Connection request declined.'
            : 'Connection request canceled.'
      );
    } catch (error) {
      setActionError(getErrorMessage(error, 'Unable to update connection request.'));
    } finally {
      setRequestPending(requestId, false);
    }
  };

  const handleConnect = async (profileId: number) => {
    if (pendingConnectActions[profileId]) return;
    const existing = connectionByProfile[profileId];
    if (existing && ACTIVE_CONNECTION_STATUSES.has(existing.status)) return;

    setSuggestionHidden(profileId, true);
    setConnectPending(profileId, true);
    setActionError('');
    setActionMessage('');
    try {
      const response = await api.post('/connections/', { to_profile: profileId, message: '' });
      const payload = response.data as Partial<ConnectionRequest>;
      if (typeof payload.id === 'number') {
        const nextRequest: ConnectionRequest = {
          id: payload.id,
          from_profile:
            typeof payload.from_profile === 'number' ? payload.from_profile : viewer.id || 0,
          to_profile: typeof payload.to_profile === 'number' ? payload.to_profile : profileId,
          status: typeof payload.status === 'string' ? payload.status : 'pending',
          is_incoming: false,
          created_at: typeof payload.created_at === 'string' ? payload.created_at : undefined,
          message: typeof payload.message === 'string' ? payload.message : '',
          from_profile_detail: payload.from_profile_detail,
          to_profile_detail: payload.to_profile_detail,
        };
        setRequests((previous) => [nextRequest, ...previous.filter((item) => item.id !== nextRequest.id)]);
      } else {
        await loadRequests();
      }
      setActionMessage('Connection request sent.');
    } catch (error) {
      setSuggestionHidden(profileId, false);
      setActionError(getErrorMessage(error, 'Unable to send connection request.'));
    } finally {
      setConnectPending(profileId, false);
    }
  };

  const retryAllNetworkData = () => {
    void loadRequests();
    void loadProfiles();
  };

  const toggleQuickFilter = (key: DiscoverQuickFilterKey) => {
    setQuickFilters((previous) => ({ ...previous, [key]: !previous[key] }));
  };

  const menuItems = [
    { tab: 'overview' as const, count: undefined },
    { tab: 'requests' as const, count: requestMenuCount },
    { tab: 'connections' as const, count: acceptedCount },
    { tab: 'discover' as const, count: discoverItems.length },
  ];

  const leftRail = (
    <div className="space-y-4">
      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardContent className="p-5">
          <div className="flex items-center gap-3">
            <Image
              src={getAvatarSrc(viewer.avatarUrl, viewer.avatarVersion)}
              alt={`${viewer.name} profile`}
              width={48}
              height={48}
              className="h-12 w-12 rounded-full border border-[#E5E7EB] object-cover"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">{viewer.name}</p>
              <p className="truncate text-xs text-slate-500">{viewer.headline}</p>
              <p className="truncate text-xs text-slate-500">{viewer.location}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">Network menu</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pt-0">
          {menuItems.map((item) => {
            const isActive = activeTab === item.tab;
            const Icon = TAB_ICONS[item.tab];
            return (
              <button key={item.tab} type="button" onClick={() => switchTab(item.tab)} className={formatMenuClass(isActive)}>
                <span className={cn('absolute left-0 top-0 h-full w-1 rounded-r bg-primary-700 transition-opacity', isActive ? 'opacity-100' : 'opacity-0')} />
                <span className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-slate-500" />
                  {TAB_LABELS[item.tab]}
                </span>
                {typeof item.count === 'number' ? (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{item.count}</span>
                ) : null}
              </button>
            );
          })}

        </CardContent>
      </Card>
    </div>
  );

  return (
    <AppShell title="Network">
      <div className="min-h-full bg-[#F3F4F6] px-4 pb-10 md:px-6 xl:px-8">
        <div className="mx-auto mt-6 w-full max-w-[1408px]">
          <div className="grid gap-6 xl:grid-cols-[300px_minmax(640px,760px)_300px]">
            <aside className="hidden xl:block">
              <div className="sticky top-20">{leftRail}</div>
            </aside>

            <main className="min-w-0 space-y-4">
              <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardContent className="space-y-4 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h1 className="text-[20px] font-semibold text-slate-900">Network</h1>
                      <p className="mt-1 text-sm text-slate-500">
                        Manage requests, connections, and alumni discovery in one consistent workspace.
                      </p>
                    </div>
                    <Button type="button" variant="outline" className="h-10 rounded-full border-[#E5E7EB] text-slate-700 xl:hidden" onClick={() => setIsNetworkMenuOpen(true)}>
                      Network menu
                      <ChevronRight className="ml-1 h-4 w-4" />
                    </Button>
                  </div>

                  <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto]">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <Input
                        value={searchQuery}
                        onChange={(event) => setSearchQuery(event.target.value)}
                        placeholder="Search by alumni name"
                        aria-label="Search network by alumni name"
                        className="h-10 rounded-full border-[#E5E7EB] bg-white pl-9 pr-9"
                      />
                      {searchQuery ? (
                        <button type="button" aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600" onClick={() => setSearchQuery('')}>
                          <X className="h-4 w-4" />
                        </button>
                      ) : null}
                    </div>
                    <Button type="button" className="h-10 rounded-full bg-primary-800 text-white hover:bg-primary-900" onClick={() => switchTab('discover')}>
                      Open discover
                    </Button>
                  </div>

                  {(activeTab === 'overview' || activeTab === 'discover') ? (
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {QUICK_FILTER_LABELS.map((chip) => (
                        <button key={chip.key} type="button" aria-pressed={quickFilters[chip.key]} onClick={() => toggleQuickFilter(chip.key)} className={cn('whitespace-nowrap rounded-full border px-3 py-1.5 text-sm transition-colors', quickFilters[chip.key] ? 'border-primary-200 bg-primary-50 text-primary-800' : 'border-[#E5E7EB] bg-white text-slate-600 hover:border-slate-300')}>
                          {chip.label}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </CardContent>
              </Card>

              {actionError ? <AlertBanner variant="error" title="Action failed">{actionError}</AlertBanner> : null}
              {actionMessage ? <AlertBanner variant="success">{actionMessage}</AlertBanner> : null}

              {activeTab === 'overview' ? (
                <>
                  <NetworkOverviewCard invitesSentCount={outgoingPendingCount} connectionsCount={acceptedCount} followingCount={followingCount} isLoading={isRequestsLoading} errorMessage={requestsError} onRetry={() => void loadRequests()} />
                  <RequestListCard
                    title="Invites received"
                    mode="incoming"
                    items={incomingRequestItems}
                    isLoading={isRequestsLoading}
                    errorMessage={requestsError}
                    onRetry={() => void loadRequests()}
                    onAccept={(requestId) => void handleRequestStatus(requestId, 'accepted')}
                    onDecline={(requestId) => void handleRequestStatus(requestId, 'declined')}
                    pendingRequestIds={pendingRequestActions}
                    maxItems={3}
                    searchQuery={searchQuery}
                    actions={<button type="button" onClick={() => switchTab('requests')} className="text-sm font-medium text-primary-700 hover:underline">Show all</button>}
                    emptyTitle="No invites right now"
                    emptyDescription="Incoming connection requests will appear here."
                    emptyActionLabel="Browse directory"
                    onEmptyAction={() => switchTab('discover')}
                  />
                  <DiscoverListCard
                    title="People you may know"
                    items={overviewDiscoverItems}
                    isLoading={isProfilesLoading || isRequestsLoading}
                    errorMessage={profilesError || requestsError}
                    onRetry={retryAllNetworkData}
                    onConnect={(profileId) => void handleConnect(profileId)}
                    pendingConnectIds={pendingConnectActions}
                    previewLimit={6}
                    searchQuery={searchQuery}
                    showPagination={false}
                    actions={<button type="button" onClick={() => switchTab('discover')} className="text-sm font-medium text-primary-700 hover:underline">Show all</button>}
                    onEmptyAction={() => router.push('/me')}
                  />
                </>
              ) : null}

              {activeTab === 'requests' ? (
                <>
                  <RequestListCard
                    title="Incoming requests"
                    mode="incoming"
                    items={incomingRequestItems}
                    isLoading={isRequestsLoading}
                    errorMessage={requestsError}
                    onRetry={() => void loadRequests()}
                    onAccept={(requestId) => void handleRequestStatus(requestId, 'accepted')}
                    onDecline={(requestId) => void handleRequestStatus(requestId, 'declined')}
                    pendingRequestIds={pendingRequestActions}
                    searchQuery={searchQuery}
                    emptyTitle="No incoming requests"
                    emptyDescription="New incoming invites will appear here."
                    emptyActionLabel="Browse directory"
                    onEmptyAction={() => switchTab('discover')}
                  />
                  <RequestListCard
                    title="Outgoing requests"
                    mode="outgoing"
                    items={outgoingRequestItems}
                    isLoading={isRequestsLoading}
                    errorMessage={requestsError}
                    onRetry={() => void loadRequests()}
                    onCancel={(requestId) => void handleRequestStatus(requestId, 'canceled')}
                    pendingRequestIds={pendingRequestActions}
                    searchQuery={searchQuery}
                    emptyTitle="No outgoing requests"
                    emptyDescription="Requests you send will appear here."
                    emptyActionLabel="Browse directory"
                    onEmptyAction={() => switchTab('discover')}
                  />
                </>
              ) : null}

              {activeTab === 'connections' ? (
                <ConnectionsListCard
                  items={connectionItems}
                  isLoading={isRequestsLoading}
                  errorMessage={requestsError}
                  onRetry={() => void loadRequests()}
                  searchQuery={searchQuery}
                  onEmptyAction={() => switchTab('discover')}
                />
              ) : null}

              {activeTab === 'discover' ? (
                <DiscoverListCard
                  items={discoverItems}
                  isLoading={isProfilesLoading || isRequestsLoading}
                  errorMessage={profilesError || requestsError}
                  onRetry={retryAllNetworkData}
                  onConnect={(profileId) => void handleConnect(profileId)}
                  pendingConnectIds={pendingConnectActions}
                  searchQuery={searchQuery}
                  onEmptyAction={() => router.push('/me')}
                />
              ) : null}
            </main>

            <aside className="hidden xl:block">
              <div className="sticky top-20 space-y-4">
                <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base font-semibold text-slate-900">Network activity</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 pt-0">
                    <div className="rounded-lg border border-[#E5E7EB] p-3">
                      <p className="text-xs text-slate-500">Pending requests</p>
                      <p className="text-lg font-semibold text-slate-900">{requestMenuCount}</p>
                    </div>
                    <div className="rounded-lg border border-[#E5E7EB] p-3">
                      <p className="text-xs text-slate-500">Connections</p>
                      <p className="text-lg font-semibold text-slate-900">{acceptedCount}</p>
                    </div>
                    <div className="rounded-lg border border-[#E5E7EB] p-3">
                      <p className="text-xs text-slate-500">Suggestions</p>
                      <p className="text-lg font-semibold text-slate-900">{discoverItems.length}</p>
                    </div>
                  </CardContent>
                </Card>

                <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base font-semibold text-slate-900">Networking tips</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 pt-0 text-sm text-slate-600">
                    <p>Reply quickly to incoming invites to keep momentum.</p>
                    <p>Update your profile headline to improve discovery ranking.</p>
                    <p>Use Connections to message alumni after accepting requests.</p>
                    <p className="rounded-lg border border-[#E5E7EB] bg-slate-50 p-2 text-xs text-slate-500">
                      Need more suggestions? Add your major, batch, and current occupation in your profile.
                    </p>
                    <Link href="/me" className="inline-flex">
                      <Button type="button" className="h-9 rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900">
                        <Sparkles className="mr-2 h-4 w-4" />
                        Update profile
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              </div>
            </aside>
          </div>
        </div>
      </div>

      {isNetworkMenuOpen ? (
        <div className="fixed inset-0 z-40 bg-slate-900/40 xl:hidden" role="presentation" onClick={() => setIsNetworkMenuOpen(false)} />
      ) : null}
      <aside aria-label="Network navigation" className={cn('fixed inset-y-0 left-0 z-50 w-[320px] max-w-[88vw] overflow-y-auto border-r border-[#E5E7EB] bg-white p-4 transition-transform xl:hidden', isNetworkMenuOpen ? 'translate-x-0' : '-translate-x-full')}>
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-semibold text-slate-900">Network navigation</p>
          <Button type="button" variant="ghost" size="icon" aria-label="Close network navigation" onClick={() => setIsNetworkMenuOpen(false)}>
            <X className="h-4 w-4" />
          </Button>
        </div>
        {leftRail}
      </aside>
    </AppShell>
  );
}
