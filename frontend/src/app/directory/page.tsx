'use client';

import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import axios from 'axios';
import {
  Briefcase,
  Calendar,
  ChevronRight,
  GraduationCap,
  Handshake,
  Loader2,
  Menu,
  RefreshCw,
  Users,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { ProfileLink } from '@/components/profile/profile-link';
import { Button } from '@/components/ui/button';
import api from '@/lib/api';
import { getAvatarSrc } from '@/lib/identity';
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
  bio?: string;
  profile_picture_url?: string;
  avatar_version?: number | null;
};

type ConnectionRequest = {
  id: number;
  from_profile: number;
  to_profile: number;
  status: string;
  is_incoming: boolean;
  created_at?: string;
  from_profile_detail?: Profile;
  to_profile_detail?: Profile;
};

type ConnectionInfo = {
  id: number;
  status: string;
  isIncoming: boolean;
};

type ViewerNetworkProfile = {
  id: number | null;
  program: string;
  graduationYear: number | null;
};

type InviteItem = {
  request: ConnectionRequest;
  profile: Profile;
};

const DEFAULT_VIEWER: ViewerNetworkProfile = {
  id: null,
  program: '',
  graduationYear: null,
};

const TAB_ORDER = ['grow', 'catch-up'] as const;
type NetworkTab = (typeof TAB_ORDER)[number];

const ACTIVE_CONNECTION_STATUSES = new Set(['pending', 'accepted']);
const INVITE_PREVIEW_LIMIT = 5;
const SUGGESTION_PREVIEW_LIMIT = 8;
const COVER_STRIP_CLASSES = [
  'from-[#eaf3ff] to-[#d7e8ff]',
  'from-[#e8f5ef] to-[#d5ede3]',
  'from-[#fff4e8] to-[#ffe6cf]',
  'from-[#eef2ff] to-[#dde7ff]',
];

const normalize = (value?: string | number | null) =>
  String(value ?? '')
    .trim()
    .toLowerCase();

const formatName = (profile: Profile) => {
  const fullName = `${profile.user.first_name} ${profile.user.last_name}`.trim();
  return fullName || profile.user.username;
};

const toInitials = (name: string) => {
  const parts = name.split(' ').filter(Boolean);
  if (parts.length === 0) return 'AL';
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
};

const getErrorMessage = (error: unknown, fallback: string) => {
  if (!axios.isAxiosError(error)) return fallback;
  const detail = error.response?.data?.detail;
  if (typeof detail === 'string' && detail) return detail;
  const customError = error.response?.data?.error;
  if (typeof customError === 'string' && customError) return customError;
  return fallback;
};

const getCoverStripClass = (profileId: number) =>
  COVER_STRIP_CLASSES[Math.abs(profileId) % COVER_STRIP_CLASSES.length];

const formatShortDate = (value?: string) => {
  if (!value) return 'Recently';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return 'Recently';
  return parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

type AlumniAvatarProps = {
  profile: Profile;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
};

function AlumniAvatar({ profile, size = 'md', className }: AlumniAvatarProps) {
  const fullName = formatName(profile);
  const hasAvatar = Boolean(profile.profile_picture_url);
  const sizeClass =
    size === 'sm'
      ? 'h-10 w-10 text-xs'
      : size === 'lg'
        ? 'h-[72px] w-[72px] text-lg'
        : 'h-14 w-14 text-sm';
  const imageSize = size === 'sm' ? '40px' : size === 'lg' ? '72px' : '56px';

  if (!hasAvatar) {
    return (
      <span
        className={cn(
          'inline-flex items-center justify-center rounded-full border border-[#d9dee6] bg-[#f5f7fa] font-semibold uppercase text-[#6b7280]',
          sizeClass,
          className
        )}
      >
        {toInitials(fullName)}
      </span>
    );
  }

  return (
    <span
      className={cn(
        'relative inline-flex overflow-hidden rounded-full border border-[#d9dee6] bg-[#f5f7fa]',
        sizeClass,
        className
      )}
    >
      <Image
        src={getAvatarSrc(profile.profile_picture_url, profile.avatar_version)}
        alt={`${fullName} profile picture`}
        fill
        sizes={imageSize}
        className="object-cover"
      />
    </span>
  );
}

type OverviewCardProps = {
  invitesSentCount: number;
  connectionsCount: number;
  followingCount: number;
};

function NetworkOverviewCard({
  invitesSentCount,
  connectionsCount,
  followingCount,
}: OverviewCardProps) {
  const stats = [
    { label: 'Invites sent', value: invitesSentCount, href: '/connections' },
    { label: 'Connections', value: connectionsCount, href: '/connections' },
    { label: 'Following', value: followingCount, href: '/connections' },
  ];

  return (
    <section className="rounded-xl border border-[#d9dee6] bg-white p-4 transition-shadow hover:shadow-[0_4px_14px_rgba(16,24,40,0.08)]">
      <h2 className="text-[16px] font-semibold text-[#1f2937]">Network overview</h2>
      <ul className="mt-4 space-y-1">
        {stats.map((item) => (
          <li key={item.label}>
            <Link
              href={item.href}
              className="flex items-center justify-between rounded-lg px-2 py-2 text-[14px] text-[#1f2937] transition-colors hover:bg-[#f5f7fa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a66c2] focus-visible:ring-offset-2"
            >
              <span>{item.label}</span>
              <span className="font-semibold text-[#0a66c2]">{item.value}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SecondaryRailCard() {
  return (
    <section className="rounded-xl border border-[#d9dee6] bg-white p-4 transition-shadow hover:shadow-[0_4px_14px_rgba(16,24,40,0.08)]">
      <p className="text-[13px] text-[#6b7280]">
        Keep your profile headline and recent achievements updated to improve
        connection quality.
      </p>
      <Link
        href="/me"
        className="mt-3 inline-flex items-center gap-1 text-[13px] font-semibold text-[#0a66c2] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a66c2] focus-visible:ring-offset-2"
      >
        Update profile
        <ChevronRight className="h-3.5 w-3.5" />
      </Link>
    </section>
  );
}

function InvitesSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite" className="space-y-3 py-2">
      {Array.from({ length: 3 }).map((_, index) => (
        <div
          key={`invite-skeleton-${index}`}
          className="flex items-center justify-between gap-3 rounded-xl border border-[#d9dee6] bg-white px-3 py-3"
        >
          <div className="flex items-center gap-3">
            <span className="h-14 w-14 animate-pulse rounded-full bg-[#edf0f5]" />
            <div className="space-y-2">
              <div className="h-4 w-40 animate-pulse rounded-full bg-[#edf0f5]" />
              <div className="h-3 w-52 animate-pulse rounded-full bg-[#edf0f5]" />
            </div>
          </div>
          <div className="flex gap-2">
            <span className="h-9 w-16 animate-pulse rounded-lg bg-[#edf0f5]" />
            <span className="h-9 w-20 animate-pulse rounded-lg bg-[#edf0f5]" />
          </div>
        </div>
      ))}
    </div>
  );
}

function SuggestionsSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4"
    >
      {Array.from({ length: 6 }).map((_, index) => (
        <div
          key={`suggestion-skeleton-${index}`}
          className="overflow-hidden rounded-xl border border-[#d9dee6] bg-white p-0"
        >
          <div className="h-14 animate-pulse bg-[#edf0f5]" />
          <div className="px-4 pb-4">
            <div className="-mt-9 h-[72px] w-[72px] animate-pulse rounded-full border-2 border-white bg-[#edf0f5]" />
            <div className="mt-3 h-4 w-28 animate-pulse rounded-full bg-[#edf0f5]" />
            <div className="mt-2 h-3 w-40 animate-pulse rounded-full bg-[#edf0f5]" />
            <div className="mt-2 h-3 w-32 animate-pulse rounded-full bg-[#edf0f5]" />
            <div className="mt-4 h-9 w-full animate-pulse rounded-lg bg-[#edf0f5]" />
          </div>
        </div>
      ))}
    </div>
  );
}

type SectionErrorProps = {
  message: string;
  onRetry: () => void;
};

function SectionError({ message, onRetry }: SectionErrorProps) {
  return (
    <div className="rounded-xl border border-[#f3d4d0] bg-[#fff5f5] p-4">
      <p className="text-[14px] text-[#b42318]">{message}</p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onRetry}
        className="mt-3 h-9 rounded-lg border-[#d9dee6] text-[13px]"
      >
        <RefreshCw className="mr-2 h-3.5 w-3.5" />
        Retry
      </Button>
    </div>
  );
}

export default function DirectoryPage() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [requests, setRequests] = useState<ConnectionRequest[]>([]);
  const [viewerProfile, setViewerProfile] =
    useState<ViewerNetworkProfile>(DEFAULT_VIEWER);
  const [activeTab, setActiveTab] = useState<NetworkTab>('grow');
  const [showAllSuggestions, setShowAllSuggestions] = useState(false);
  const [dismissedSuggestionIds, setDismissedSuggestionIds] = useState<Set<number>>(
    new Set()
  );
  const [isOverviewDrawerOpen, setIsOverviewDrawerOpen] = useState(false);
  const [isProfilesLoading, setIsProfilesLoading] = useState(true);
  const [isRequestsLoading, setIsRequestsLoading] = useState(true);
  const [profilesError, setProfilesError] = useState('');
  const [requestsError, setRequestsError] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [pendingInviteActions, setPendingInviteActions] = useState<
    Record<number, boolean>
  >({});
  const [pendingConnectActions, setPendingConnectActions] = useState<
    Record<number, boolean>
  >({});

  const setInvitePending = (requestId: number, nextState: boolean) => {
    setPendingInviteActions((prev) => {
      const next = { ...prev };
      if (nextState) {
        next[requestId] = true;
      } else {
        delete next[requestId];
      }
      return next;
    });
  };

  const setConnectPending = (profileId: number, nextState: boolean) => {
    setPendingConnectActions((prev) => {
      const next = { ...prev };
      if (nextState) {
        next[profileId] = true;
      } else {
        delete next[profileId];
      }
      return next;
    });
  };

  const loadProfiles = async () => {
    setIsProfilesLoading(true);
    setProfilesError('');
    try {
      const response = await api.get('/profiles/');
      setProfiles(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      setProfilesError(getErrorMessage(error, 'Unable to load alumni suggestions.'));
    } finally {
      setIsProfilesLoading(false);
    }
  };

  const loadRequests = async () => {
    setIsRequestsLoading(true);
    setRequestsError('');
    try {
      const response = await api.get('/connections/');
      setRequests(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      setRequestsError(getErrorMessage(error, 'Unable to load invites.'));
    } finally {
      setIsRequestsLoading(false);
    }
  };

  const loadViewerProfile = async () => {
    try {
      const response = await api.get('/profile/me/');
      const profileData = response.data?.profile;
      const rawYear = Number(profileData?.graduation_year);
      setViewerProfile({
        id: Number.isFinite(Number(profileData?.id)) ? Number(profileData.id) : null,
        program: typeof profileData?.program === 'string' ? profileData.program : '',
        graduationYear: Number.isFinite(rawYear) ? rawYear : null,
      });
    } catch {
      setViewerProfile(DEFAULT_VIEWER);
    }
  };

  useEffect(() => {
    void loadProfiles();
    void loadRequests();
    void loadViewerProfile();
  }, []);

  useEffect(() => {
    if (!actionError && !actionMessage) return;
    const timeout = window.setTimeout(() => {
      setActionError('');
      setActionMessage('');
    }, 4500);
    return () => window.clearTimeout(timeout);
  }, [actionError, actionMessage]);

  useEffect(() => {
    if (!isOverviewDrawerOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOverviewDrawerOpen(false);
      }
    };
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOverviewDrawerOpen]);

  const handleRetryLoad = () => {
    void loadProfiles();
    void loadRequests();
  };

  const visibleProfiles = useMemo(
    () => profiles.filter((profile) => profile.id !== viewerProfile.id),
    [profiles, viewerProfile.id]
  );

  const profileById = useMemo(() => {
    const result: Record<number, Profile> = {};
    visibleProfiles.forEach((profile) => {
      result[profile.id] = profile;
    });
    return result;
  }, [visibleProfiles]);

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

  const incomingInvites = useMemo(() => {
    return requests.filter(
      (request) => request.is_incoming && request.status === 'pending'
    );
  }, [requests]);

  const inviteItems = useMemo(() => {
    const mapped = incomingInvites
      .map((request) => {
        const profile = request.from_profile_detail || profileById[request.from_profile];
        if (!profile) return null;
        return { request, profile } as InviteItem;
      })
      .filter((item): item is InviteItem => Boolean(item));
    return mapped;
  }, [incomingInvites, profileById]);

  const similarityBuckets = useMemo(() => {
    const programCounts: Record<string, number> = {};
    const yearCounts: Record<string, number> = {};

    visibleProfiles.forEach((profile) => {
      const programKey = normalize(profile.program);
      if (programKey) {
        programCounts[programKey] = (programCounts[programKey] || 0) + 1;
      }
      if (profile.graduation_year) {
        const yearKey = String(profile.graduation_year);
        yearCounts[yearKey] = (yearCounts[yearKey] || 0) + 1;
      }
    });

    return { programCounts, yearCounts };
  }, [visibleProfiles]);

  const getMutualLine = (profile: Profile) => {
    let mutualCount = 0;
    const programKey = normalize(profile.program);

    if (programKey) {
      mutualCount = Math.max(
        mutualCount,
        (similarityBuckets.programCounts[programKey] || 1) - 1
      );
    }

    if (profile.graduation_year) {
      mutualCount = Math.max(
        mutualCount,
        (similarityBuckets.yearCounts[String(profile.graduation_year)] || 1) - 1
      );
    }

    if (
      viewerProfile.program &&
      programKey &&
      programKey === normalize(viewerProfile.program)
    ) {
      mutualCount += 1;
    }

    if (
      viewerProfile.graduationYear &&
      profile.graduation_year &&
      profile.graduation_year === viewerProfile.graduationYear
    ) {
      mutualCount += 1;
    }

    if (mutualCount > 0) {
      return `${mutualCount} mutual alumni connections`;
    }

    if (profile.program) {
      return `${profile.program} alumni network`;
    }

    return 'Growing in your alumni network';
  };

  const suggestedProfiles = useMemo(() => {
    const scoreProfile = (profile: Profile) => {
      let score = 0;
      if (
        viewerProfile.program &&
        normalize(profile.program) === normalize(viewerProfile.program)
      ) {
        score += 3;
      }
      if (
        viewerProfile.graduationYear &&
        profile.graduation_year &&
        profile.graduation_year === viewerProfile.graduationYear
      ) {
        score += 2;
      }
      if (profile.current_occupation) score += 1;
      return score;
    };

    return visibleProfiles
      .filter((profile) => {
        if (dismissedSuggestionIds.has(profile.id)) return false;
        const connection = connectionByProfile[profile.id];
        if (!connection) return true;
        return !ACTIVE_CONNECTION_STATUSES.has(connection.status);
      })
      .sort((left, right) => {
        const scoreDifference = scoreProfile(right) - scoreProfile(left);
        if (scoreDifference !== 0) return scoreDifference;
        return formatName(left).localeCompare(formatName(right));
      });
  }, [visibleProfiles, viewerProfile, dismissedSuggestionIds, connectionByProfile]);

  const visibleSuggestionCards = useMemo(() => {
    if (showAllSuggestions) return suggestedProfiles;
    return suggestedProfiles.slice(0, SUGGESTION_PREVIEW_LIMIT);
  }, [showAllSuggestions, suggestedProfiles]);

  const outgoingPendingCount = useMemo(() => {
    return requests.filter(
      (request) => !request.is_incoming && request.status === 'pending'
    ).length;
  }, [requests]);

  const acceptedCount = useMemo(() => {
    return requests.filter((request) => request.status === 'accepted').length;
  }, [requests]);

  const followingCount = acceptedCount;

  const recentConnections = useMemo(() => {
    return requests
      .filter((request) => request.status === 'accepted')
      .map((request) => {
        const profile = request.is_incoming
          ? request.from_profile_detail || profileById[request.from_profile]
          : request.to_profile_detail || profileById[request.to_profile];
        if (!profile) return null;
        return { request, profile };
      })
      .filter((item): item is InviteItem => Boolean(item))
      .slice(0, 6);
  }, [requests, profileById]);

  const hasRightRail =
    activeTab === 'grow' &&
    (suggestedProfiles.length > 0 || inviteItems.length > 0);

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    tab: NetworkTab
  ) => {
    const currentIndex = TAB_ORDER.indexOf(tab);
    if (currentIndex < 0) return;

    let nextIndex = currentIndex;
    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % TAB_ORDER.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = TAB_ORDER.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    const nextTab = TAB_ORDER[nextIndex];
    setActiveTab(nextTab);
    document.getElementById(`directory-tab-${nextTab}`)?.focus();
  };

  const handleInviteDecision = async (
    requestId: number,
    status: 'accepted' | 'declined'
  ) => {
    if (pendingInviteActions[requestId]) return;
    setInvitePending(requestId, true);
    setActionError('');
    setActionMessage('');

    try {
      const response = await api.patch(`/connections/${requestId}/`, { status });
      const nextRequest = response.data as Partial<ConnectionRequest>;
      setRequests((prev) =>
        prev.map((request) => {
          if (request.id !== requestId) return request;
          if (typeof nextRequest.id === 'number') {
            return {
              ...request,
              ...nextRequest,
              id: nextRequest.id,
              from_profile:
                typeof nextRequest.from_profile === 'number'
                  ? nextRequest.from_profile
                  : request.from_profile,
              to_profile:
                typeof nextRequest.to_profile === 'number'
                  ? nextRequest.to_profile
                  : request.to_profile,
              status:
                typeof nextRequest.status === 'string'
                  ? nextRequest.status
                  : status,
              is_incoming:
                typeof nextRequest.is_incoming === 'boolean'
                  ? nextRequest.is_incoming
                  : request.is_incoming,
            };
          }
          return { ...request, status };
        })
      );
      setActionMessage(status === 'accepted' ? 'Invite accepted.' : 'Invite ignored.');
    } catch (error) {
      setActionError(getErrorMessage(error, 'Unable to update invite status.'));
    } finally {
      setInvitePending(requestId, false);
    }
  };

  const handleConnect = async (profileId: number) => {
    if (pendingConnectActions[profileId]) return;
    const existing = connectionByProfile[profileId];
    if (existing && ACTIVE_CONNECTION_STATUSES.has(existing.status)) return;

    setConnectPending(profileId, true);
    setActionError('');
    setActionMessage('');

    try {
      const response = await api.post('/connections/', {
        to_profile: profileId,
        message: '',
      });
      const nextRequest = response.data as Partial<ConnectionRequest>;
      if (typeof nextRequest.id === 'number') {
        const createdRequest: ConnectionRequest = {
          id: nextRequest.id,
          from_profile:
            typeof nextRequest.from_profile === 'number'
              ? nextRequest.from_profile
              : viewerProfile.id || 0,
          to_profile:
            typeof nextRequest.to_profile === 'number'
              ? nextRequest.to_profile
              : profileId,
          status:
            typeof nextRequest.status === 'string' ? nextRequest.status : 'pending',
          is_incoming: false,
          created_at:
            typeof nextRequest.created_at === 'string'
              ? nextRequest.created_at
              : undefined,
          from_profile_detail: nextRequest.from_profile_detail,
          to_profile_detail: nextRequest.to_profile_detail,
        };
        setRequests((prev) => [
          createdRequest,
          ...prev.filter((item) => item.id !== createdRequest.id),
        ]);
      } else {
        await loadRequests();
      }
      setActionMessage('Connection request sent.');
    } catch (error) {
      setActionError(getErrorMessage(error, 'Unable to send connection request.'));
    } finally {
      setConnectPending(profileId, false);
    }
  };

  const dismissSuggestion = (profileId: number) => {
    setDismissedSuggestionIds((prev) => {
      const next = new Set(prev);
      next.add(profileId);
      return next;
    });
  };

  return (
    <AppShell title="My network" hideSidebar>
      <div className="min-h-full bg-[#f5f7fa]">
        <div className="mx-auto w-full max-w-[1448px] px-3 pb-12 pt-4 sm:px-4 lg:px-6">
          <div
            className={cn(
              'grid items-start gap-4 md:gap-6 xl:justify-center',
              hasRightRail
                ? 'md:grid-cols-[72px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(720px,780px)] 2xl:grid-cols-[300px_minmax(720px,780px)_300px]'
                : 'md:grid-cols-[72px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(720px,780px)]'
            )}
          >
            <aside className="hidden md:block">
              <div className="sticky top-20">
                <div className="hidden space-y-4 xl:block">
                  <NetworkOverviewCard
                    invitesSentCount={outgoingPendingCount}
                    connectionsCount={acceptedCount}
                    followingCount={followingCount}
                  />
                  <SecondaryRailCard />
                </div>

                <div className="hidden flex-col items-center gap-3 rounded-xl border border-[#d9dee6] bg-white p-2 xl:hidden md:flex">
                  <button
                    type="button"
                    onClick={() => setIsOverviewDrawerOpen(true)}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[#6b7280] transition-colors hover:bg-[#f5f7fa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a66c2] focus-visible:ring-offset-2"
                    aria-label="Open network overview"
                    title="Network overview"
                  >
                    <Menu className="h-5 w-5" />
                  </button>
                  <Link
                    href="/connections"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[#6b7280] transition-colors hover:bg-[#f5f7fa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a66c2] focus-visible:ring-offset-2"
                    aria-label="Open connections"
                    title="Connections"
                  >
                    <Handshake className="h-5 w-5" />
                  </Link>
                  <Link
                    href="/jobs"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[#6b7280] transition-colors hover:bg-[#f5f7fa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a66c2] focus-visible:ring-offset-2"
                    aria-label="Open jobs board"
                    title="Jobs board"
                  >
                    <Briefcase className="h-5 w-5" />
                  </Link>
                </div>
              </div>
            </aside>

            <main className="min-w-0 space-y-4 md:space-y-6">
              <header className="flex items-start justify-between gap-3">
                <div>
                  <h1 className="text-[20px] font-semibold leading-7 text-[#1f2937]">
                    My Network
                  </h1>
                  <p className="mt-1 text-[13px] text-[#6b7280]">
                    Review invites and discover alumni you may know.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsOverviewDrawerOpen(true)}
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#d9dee6] bg-white px-3 text-[14px] font-medium text-[#1f2937] transition-colors hover:bg-[#f5f7fa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a66c2] focus-visible:ring-offset-2 md:h-11 xl:hidden"
                >
                  <Menu className="h-4 w-4" />
                  Overview
                </button>
              </header>

              <section className="rounded-xl border border-[#d9dee6] bg-white p-1">
                <div role="tablist" aria-label="Network tabs" className="grid grid-cols-2">
                  {TAB_ORDER.map((tab) => {
                    const isActive = activeTab === tab;
                    const label = tab === 'grow' ? 'Grow' : 'Catch up';
                    return (
                      <button
                        key={tab}
                        id={`directory-tab-${tab}`}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        aria-controls={`directory-panel-${tab}`}
                        tabIndex={isActive ? 0 : -1}
                        onClick={() => setActiveTab(tab)}
                        onKeyDown={(event) => handleTabKeyDown(event, tab)}
                        className={cn(
                          'relative h-11 rounded-lg text-[15px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a66c2] focus-visible:ring-offset-2',
                          isActive
                            ? 'text-[#1f2937]'
                            : 'text-[#6b7280] hover:bg-[#f5f7fa] hover:text-[#1f2937]'
                        )}
                      >
                        {label}
                        <span
                          className={cn(
                            'absolute bottom-0 left-1/2 h-[2px] w-16 -translate-x-1/2 rounded-full bg-[#0a66c2] transition-opacity',
                            isActive ? 'opacity-100' : 'opacity-0'
                          )}
                        />
                      </button>
                    );
                  })}
                </div>
              </section>

              {actionError ? (
                <div
                  role="alert"
                  className="rounded-xl border border-[#f3d4d0] bg-[#fff5f5] px-4 py-3 text-[14px] text-[#b42318]"
                >
                  {actionError}
                </div>
              ) : null}

              {actionMessage ? (
                <div
                  role="status"
                  aria-live="polite"
                  className="rounded-xl border border-[#d4ebdb] bg-[#f2fbf5] px-4 py-3 text-[14px] text-[#166534]"
                >
                  {actionMessage}
                </div>
              ) : null}

              <section
                id="directory-panel-grow"
                role="tabpanel"
                aria-labelledby="directory-tab-grow"
                hidden={activeTab !== 'grow'}
                className="space-y-4 md:space-y-6"
              >
                <article className="rounded-xl border border-[#d9dee6] bg-white p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-3 border-b border-[#e8edf3] pb-4">
                    <div className="flex items-center gap-2">
                      <h2 className="text-[18px] font-semibold text-[#1f2937]">
                        Invites received
                      </h2>
                      {inviteItems.length > 0 ? (
                        <span
                          className="inline-flex h-2.5 w-2.5 rounded-full bg-[#027a48]"
                          aria-label="New invites"
                          title="New invites"
                        />
                      ) : null}
                    </div>
                    <Link
                      href="/connections"
                      className="text-[13px] font-semibold text-[#0a66c2] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a66c2] focus-visible:ring-offset-2"
                    >
                      Show all
                    </Link>
                  </div>

                  {isRequestsLoading ? (
                    <InvitesSkeleton />
                  ) : requestsError ? (
                    <div className="pt-4">
                      <SectionError message={requestsError} onRetry={handleRetryLoad} />
                    </div>
                  ) : inviteItems.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
                      <Users className="h-8 w-8 text-[#9aa4b2]" />
                      <p className="text-[16px] font-semibold text-[#1f2937]">
                        No invites right now
                      </p>
                      <p className="max-w-md text-[13px] text-[#6b7280]">
                        Keep your profile updated and stay active to receive
                        relevant connection requests.
                      </p>
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#e8edf3]">
                      {inviteItems.slice(0, INVITE_PREVIEW_LIMIT).map((item) => {
                        const busy = Boolean(pendingInviteActions[item.request.id]);
                        const fullName = formatName(item.profile);
                        return (
                          <li
                            key={item.request.id}
                            className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <AlumniAvatar profile={item.profile} size="md" />
                              <div className="min-w-0">
                                <ProfileLink
                                  username={item.profile.user.username}
                                  title={fullName}
                                  className="block truncate text-[16px] font-semibold text-[#1f2937]"
                                >
                                  {fullName}
                                </ProfileLink>
                                <p className="truncate text-[14px] text-[#4b5563]">
                                  {item.profile.current_occupation || 'Alumni member'}
                                </p>
                                <p className="truncate text-[13px] text-[#6b7280]">
                                  {getMutualLine(item.profile)}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 sm:shrink-0">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  handleInviteDecision(item.request.id, 'declined')
                                }
                                className="inline-flex h-9 items-center justify-center rounded-lg px-3 text-[14px] font-medium text-[#6b7280] transition-colors hover:bg-[#f5f7fa] hover:text-[#1f2937] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a66c2] focus-visible:ring-offset-2 disabled:opacity-60"
                                aria-label={`Ignore invite from ${fullName}`}
                              >
                                Ignore
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  handleInviteDecision(item.request.id, 'accepted')
                                }
                                className="inline-flex h-9 min-w-[88px] items-center justify-center rounded-lg border border-[#0a66c2] px-3 text-[14px] font-semibold text-[#0a66c2] transition-colors hover:bg-[#eaf3ff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a66c2] focus-visible:ring-offset-2 disabled:opacity-60"
                                aria-label={`Accept invite from ${fullName}`}
                              >
                                {busy ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  'Accept'
                                )}
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </article>

                <article className="rounded-xl border border-[#d9dee6] bg-white p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-3 border-b border-[#e8edf3] pb-4">
                    <h2 className="text-[18px] font-semibold text-[#1f2937]">
                      People you may know
                    </h2>
                    {suggestedProfiles.length > SUGGESTION_PREVIEW_LIMIT ? (
                      <button
                        type="button"
                        onClick={() =>
                          setShowAllSuggestions((previous) => !previous)
                        }
                        className="text-[13px] font-semibold text-[#0a66c2] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a66c2] focus-visible:ring-offset-2"
                      >
                        {showAllSuggestions ? 'Show less' : 'Show all'}
                      </button>
                    ) : (
                      <Link
                        href="/connections"
                        className="text-[13px] font-semibold text-[#0a66c2] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a66c2] focus-visible:ring-offset-2"
                      >
                        Show all
                      </Link>
                    )}
                  </div>

                  <div className="pt-4">
                    {isProfilesLoading || isRequestsLoading ? (
                      <SuggestionsSkeleton />
                    ) : profilesError ? (
                      <SectionError message={profilesError} onRetry={handleRetryLoad} />
                    ) : visibleSuggestionCards.length === 0 ? (
                      <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
                        <Users className="h-8 w-8 text-[#9aa4b2]" />
                        <p className="text-[16px] font-semibold text-[#1f2937]">
                          Suggestions will appear soon
                        </p>
                        <p className="max-w-md text-[13px] text-[#6b7280]">
                          Continue engaging with alumni to improve suggestions.
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                        {visibleSuggestionCards.map((profile) => {
                          const fullName = formatName(profile);
                          const connection = connectionByProfile[profile.id];
                          const pending = Boolean(pendingConnectActions[profile.id]);
                          const isConnected = connection?.status === 'accepted';
                          const isPending = connection?.status === 'pending' || pending;
                          const canConnect = !isConnected && !isPending;

                          return (
                            <article
                              key={`suggestion-card-${profile.id}`}
                              className="relative overflow-hidden rounded-xl border border-[#d9dee6] bg-white transition-shadow hover:shadow-[0_4px_14px_rgba(16,24,40,0.08)]"
                            >
                              <button
                                type="button"
                                onClick={() => dismissSuggestion(profile.id)}
                                className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-[#6b7280] transition-colors hover:bg-white hover:text-[#1f2937] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a66c2] focus-visible:ring-offset-2"
                                aria-label={`Dismiss ${fullName} suggestion`}
                              >
                                <X className="h-4 w-4" />
                              </button>

                              <div
                                className={cn(
                                  'h-14 w-full bg-gradient-to-r',
                                  getCoverStripClass(profile.id)
                                )}
                              />

                              <div className="px-4 pb-4">
                                <div className="-mt-9">
                                  <AlumniAvatar
                                    profile={profile}
                                    size="lg"
                                    className="border-2 border-white"
                                  />
                                </div>

                                <ProfileLink
                                  username={profile.user.username}
                                  title={fullName}
                                  className="mt-3 block truncate text-[16px] font-semibold text-[#1f2937]"
                                >
                                  {fullName}
                                </ProfileLink>
                                <p className="truncate text-[14px] text-[#4b5563]">
                                  {profile.current_occupation || 'Alumni member'}
                                </p>
                                <p className="mt-1 truncate text-[13px] text-[#6b7280]">
                                  {getMutualLine(profile)}
                                </p>

                                {canConnect ? (
                                  <button
                                    type="button"
                                    disabled={pending}
                                    onClick={() => handleConnect(profile.id)}
                                    className="mt-4 inline-flex h-9 w-full items-center justify-center rounded-lg border border-[#0a66c2] px-3 text-[14px] font-semibold text-[#0a66c2] transition-colors hover:bg-[#eaf3ff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a66c2] focus-visible:ring-offset-2 disabled:opacity-60"
                                  >
                                    Connect
                                  </button>
                                ) : (
                                  <span className="mt-4 inline-flex h-9 w-full items-center justify-center rounded-lg border border-[#d9dee6] bg-[#f5f7fa] px-3 text-[13px] font-semibold text-[#6b7280]">
                                    {isConnected ? 'Connected' : 'Pending'}
                                  </span>
                                )}
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </article>
              </section>

              <section
                id="directory-panel-catch-up"
                role="tabpanel"
                aria-labelledby="directory-tab-catch-up"
                hidden={activeTab !== 'catch-up'}
              >
                <article className="rounded-xl border border-[#d9dee6] bg-white p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-3 border-b border-[#e8edf3] pb-4">
                    <h2 className="text-[18px] font-semibold text-[#1f2937]">
                      Recent network activity
                    </h2>
                    <Link
                      href="/connections"
                      className="text-[13px] font-semibold text-[#0a66c2] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a66c2] focus-visible:ring-offset-2"
                    >
                      Show all
                    </Link>
                  </div>

                  {isRequestsLoading ? (
                    <div className="py-4">
                      <InvitesSkeleton />
                    </div>
                  ) : requestsError ? (
                    <div className="pt-4">
                      <SectionError message={requestsError} onRetry={handleRetryLoad} />
                    </div>
                  ) : recentConnections.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
                      <Users className="h-8 w-8 text-[#9aa4b2]" />
                      <p className="text-[16px] font-semibold text-[#1f2937]">
                        No recent updates yet
                      </p>
                      <p className="max-w-md text-[13px] text-[#6b7280]">
                        Accept invites and connect with alumni to see updates here.
                      </p>
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#e8edf3]">
                      {recentConnections.map((item) => (
                        <li
                          key={`recent-${item.request.id}`}
                          className="flex items-center justify-between gap-3 py-4"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <AlumniAvatar profile={item.profile} size="sm" />
                            <div className="min-w-0">
                              <ProfileLink
                                username={item.profile.user.username}
                                title={formatName(item.profile)}
                                className="block truncate text-[15px] font-semibold text-[#1f2937]"
                              >
                                {formatName(item.profile)}
                              </ProfileLink>
                              <p className="truncate text-[13px] text-[#6b7280]">
                                Connected {formatShortDate(item.request.created_at)}
                              </p>
                            </div>
                          </div>
                          <span className="inline-flex items-center rounded-full border border-[#d9dee6] bg-[#f5f7fa] px-2.5 py-1 text-[12px] font-semibold text-[#4b5563]">
                            Connected
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              </section>
            </main>

            {hasRightRail ? (
              <aside className="hidden 2xl:block">
                <div className="sticky top-20 space-y-4">
                  <section className="rounded-xl border border-[#d9dee6] bg-white p-4 transition-shadow hover:shadow-[0_4px_14px_rgba(16,24,40,0.08)]">
                    <h2 className="text-[16px] font-semibold text-[#1f2937]">
                      Grow faster
                    </h2>
                    <ul className="mt-3 space-y-2 text-[13px] text-[#6b7280]">
                      <li className="flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-[#f5f7fa]">
                        <span className="inline-flex items-center gap-2">
                          <Calendar className="h-4 w-4" />
                          Join an alumni event
                        </span>
                        <ChevronRight className="h-4 w-4" />
                      </li>
                      <li className="flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-[#f5f7fa]">
                        <span className="inline-flex items-center gap-2">
                          <Briefcase className="h-4 w-4" />
                          Follow new job posts
                        </span>
                        <ChevronRight className="h-4 w-4" />
                      </li>
                      <li className="flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-[#f5f7fa]">
                        <span className="inline-flex items-center gap-2">
                          <GraduationCap className="h-4 w-4" />
                          Find a mentor
                        </span>
                        <ChevronRight className="h-4 w-4" />
                      </li>
                    </ul>
                  </section>

                  <section className="rounded-xl border border-[#d9dee6] bg-white p-4 transition-shadow hover:shadow-[0_4px_14px_rgba(16,24,40,0.08)]">
                    <p className="text-[13px] text-[#6b7280]">
                      Use alumni filters in Jobs, Mentorship, and Events to keep your
                      network activity relevant.
                    </p>
                    <div className="mt-3 space-y-2">
                      <Link
                        href="/connections"
                        className="inline-flex w-full items-center justify-between rounded-lg border border-[#d9dee6] px-3 py-2 text-[13px] font-semibold text-[#1f2937] transition-colors hover:bg-[#f5f7fa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a66c2] focus-visible:ring-offset-2"
                      >
                        Connections
                        <Handshake className="h-4 w-4 text-[#6b7280]" />
                      </Link>
                      <Link
                        href="/events"
                        className="inline-flex w-full items-center justify-between rounded-lg border border-[#d9dee6] px-3 py-2 text-[13px] font-semibold text-[#1f2937] transition-colors hover:bg-[#f5f7fa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a66c2] focus-visible:ring-offset-2"
                      >
                        Events
                        <Calendar className="h-4 w-4 text-[#6b7280]" />
                      </Link>
                    </div>
                  </section>
                </div>
              </aside>
            ) : null}
          </div>
        </div>

        {isOverviewDrawerOpen ? (
          <>
            <button
              type="button"
              className="fixed inset-0 z-40 bg-slate-900/35"
              onClick={() => setIsOverviewDrawerOpen(false)}
              aria-label="Close network overview drawer"
            />
            <aside
              role="dialog"
              aria-modal="true"
              aria-label="Network overview"
              className="fixed left-0 top-0 z-50 h-full w-[min(320px,88vw)] overflow-y-auto border-r border-[#d9dee6] bg-white px-4 pb-6 pt-20 shadow-xl"
            >
              <button
                type="button"
                onClick={() => setIsOverviewDrawerOpen(false)}
                className="absolute right-3 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full text-[#6b7280] transition-colors hover:bg-[#f5f7fa] hover:text-[#1f2937] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a66c2] focus-visible:ring-offset-2"
                aria-label="Close overview drawer"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="space-y-4">
                <NetworkOverviewCard
                  invitesSentCount={outgoingPendingCount}
                  connectionsCount={acceptedCount}
                  followingCount={followingCount}
                />
                <SecondaryRailCard />
              </div>
            </aside>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
