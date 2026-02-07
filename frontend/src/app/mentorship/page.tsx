
'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import axios from 'axios';
import {
  AlertCircle,
  ChevronRight,
  Filter,
  Search,
  Sparkles,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { fetchProfileMe, type ProfileMeResponse } from '@/lib/feed';
import { getAvatarSrc } from '@/lib/identity';
import api from '@/lib/api';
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
  current_occupation?: string;
  program?: string;
  graduation_year?: number | null;
  profile_picture_url?: string | null;
  avatar_version?: number | null;
};

type MentorProfile = {
  id: number;
  profile: number;
  profile_detail: Profile;
  expertise: string;
  bio: string;
  availability: string;
  is_active: boolean;
};

type MentorshipRequest = {
  id: number;
  mentor: number;
  mentor_detail: MentorProfile;
  mentee: number;
  mentee_detail: Profile;
  message: string;
  status: 'pending' | 'approved' | 'declined' | 'scheduled' | 'completed';
  scheduled_at: string | null;
  created_at: string;
};

type ViewerState = {
  id: number | null;
  name: string;
  role: string | null;
  headline: string;
  location: string;
  avatarUrl: string | null;
  avatarVersion: number | null;
};

type MentorFormState = {
  expertise: string;
  bio: string;
  availability: string;
  is_active: boolean;
};

type DiscoverFilters = {
  career: boolean;
  tech: boolean;
  business: boolean;
  available: boolean;
};

const FILTER_LABELS: Array<{ key: keyof DiscoverFilters; label: string }> = [
  { key: 'career', label: 'Career' },
  { key: 'tech', label: 'Tech' },
  { key: 'business', label: 'Business' },
  { key: 'available', label: 'Available' },
];

const DEFAULT_FILTERS: DiscoverFilters = {
  career: false,
  tech: false,
  business: false,
  available: false,
};

const defaultMentorForm: MentorFormState = {
  expertise: '',
  bio: '',
  availability: '',
  is_active: true,
};

const normalize = (value?: string | number | null) => String(value ?? '').trim().toLowerCase();
const includesAny = (value: string, terms: string[]) => terms.some((term) => value.includes(term));

const formatName = (profile: Profile) => {
  const fullName = `${profile.user.first_name} ${profile.user.last_name}`.trim();
  return fullName || profile.user.username;
};

const requestStatusLabel = (status: MentorshipRequest['status']) => {
  if (status === 'approved') return 'Accepted';
  if (status === 'declined') return 'Declined';
  if (status === 'scheduled') return 'Scheduled';
  if (status === 'completed') return 'Completed';
  return 'Pending';
};

const mentorTags = (mentor: MentorProfile) =>
  mentor.expertise
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 3);

const matchesFilter = (mentor: MentorProfile, key: keyof DiscoverFilters) => {
  const text = normalize(
    `${mentor.expertise} ${mentor.bio} ${mentor.availability} ${mentor.profile_detail.current_occupation || ''}`
  );

  if (key === 'career') {
    return includesAny(text, [
      'career',
      'resume',
      'interview',
      'leadership',
      'growth',
      'coaching',
      'transition',
    ]);
  }
  if (key === 'tech') {
    return includesAny(text, [
      'tech',
      'software',
      'developer',
      'engineering',
      'data',
      'product',
      'design',
      'ai',
    ]);
  }
  if (key === 'business') {
    return includesAny(text, [
      'business',
      'sales',
      'marketing',
      'finance',
      'operations',
      'strategy',
      'management',
      'startup',
    ]);
  }
  return mentor.is_active;
};

const viewerFromPayload = (payload: ProfileMeResponse): ViewerState => {
  const fullName = `${payload.user?.first_name || ''} ${payload.user?.last_name || ''}`.trim();
  const role = payload.profile?.role || null;
  return {
    id: payload.profile?.id ?? null,
    name: fullName || payload.user?.username || 'Alumni member',
    role,
    headline: payload.profile?.current_occupation || (role ? role.replace('_', ' ') : 'Alumni member'),
    location: payload.profile?.location || 'Location not set',
    avatarUrl: payload.profile?.profile_picture_url || null,
    avatarVersion: payload.profile?.avatar_version ?? null,
  };
};

export default function MentorshipPage() {
  const [mentors, setMentors] = useState<MentorProfile[]>([]);
  const [requests, setRequests] = useState<MentorshipRequest[]>([]);
  const [viewer, setViewer] = useState<ViewerState>({
    id: null,
    name: 'Alumni member',
    role: null,
    headline: 'Alumni member',
    location: 'Location not set',
    avatarUrl: null,
    avatarVersion: null,
  });

  const [mentorForm, setMentorForm] = useState<MentorFormState>(defaultMentorForm);
  const [keywordInput, setKeywordInput] = useState('');
  const [activeKeyword, setActiveKeyword] = useState('');
  const [filters, setFilters] = useState<DiscoverFilters>(DEFAULT_FILTERS);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [openFiltersAbove, setOpenFiltersAbove] = useState(false);
  const [isLeftRailOpen, setIsLeftRailOpen] = useState(false);
  const [isProfileEditorOpen, setIsProfileEditorOpen] = useState(false);
  const [isProfileSheetOpen, setIsProfileSheetOpen] = useState(false);
  const [showAllIncoming, setShowAllIncoming] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [isRetrying, setIsRetrying] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSendingRequestId, setIsSendingRequestId] = useState<number | null>(null);
  const [isUpdatingRequestId, setIsUpdatingRequestId] = useState<number | null>(null);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  const discoverRef = useRef<HTMLDivElement | null>(null);
  const incomingRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);
  const filtersTriggerRef = useRef<HTMLButtonElement | null>(null);
  const filtersPanelRef = useRef<HTMLDivElement | null>(null);
  const filtersMobileSheetRef = useRef<HTMLElement | null>(null);

  const closeFiltersPanel = useCallback((returnFocus = true) => {
    setIsFiltersOpen(false);
    if (returnFocus) {
      window.requestAnimationFrame(() => {
        filtersTriggerRef.current?.focus();
      });
    }
  }, []);

  const updateFiltersPlacement = useCallback(() => {
    if (!isFiltersOpen || isMobileViewport) return;
    const triggerRect = filtersTriggerRef.current?.getBoundingClientRect();
    if (!triggerRect) return;

    const panelHeight = filtersPanelRef.current?.offsetHeight ?? 300;
    const spaceBelow = window.innerHeight - triggerRect.bottom;
    const spaceAbove = triggerRect.top;
    setOpenFiltersAbove(spaceBelow < panelHeight + 16 && spaceAbove > spaceBelow);
  }, [isFiltersOpen, isMobileViewport]);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError('');
    await Promise.all([
      (async () => {
        try {
          const response = await api.get('/mentors/');
          setMentors(Array.isArray(response.data) ? response.data : []);
        } catch (error) {
          let message = 'Unable to load mentors.';
          if (axios.isAxiosError(error)) {
            message = error.response?.data?.detail || error.response?.data?.error || message;
          }
          setLoadError(message);
        }
      })(),
      (async () => {
        try {
          const response = await api.get('/mentorship-requests/');
          setRequests(Array.isArray(response.data) ? response.data : []);
        } catch {
          setRequests([]);
        }
      })(),
      (async () => {
        try {
          const response = await fetchProfileMe();
          setViewer(viewerFromPayload(response));
        } catch {
          setViewer({
            id: null,
            name: 'Alumni member',
            role: null,
            headline: 'Alumni member',
            location: 'Location not set',
            avatarUrl: null,
            avatarVersion: null,
          });
        }
      })(),
    ]);
    setIsLoading(false);
    setIsRetrying(false);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 767px)');
    const syncViewport = () => setIsMobileViewport(mediaQuery.matches);
    syncViewport();
    mediaQuery.addEventListener('change', syncViewport);
    return () => mediaQuery.removeEventListener('change', syncViewport);
  }, []);

  useEffect(() => {
    if (!actionError && !actionMessage) return;
    const timeout = window.setTimeout(() => {
      setActionError('');
      setActionMessage('');
    }, 4200);
    return () => window.clearTimeout(timeout);
  }, [actionError, actionMessage]);

  useEffect(() => {
    if (!isFiltersOpen || isMobileViewport) return;

    const schedulePlacement = () => {
      window.requestAnimationFrame(updateFiltersPlacement);
    };

    schedulePlacement();
    window.addEventListener('resize', schedulePlacement);
    window.addEventListener('scroll', schedulePlacement, true);
    return () => {
      window.removeEventListener('resize', schedulePlacement);
      window.removeEventListener('scroll', schedulePlacement, true);
    };
  }, [isFiltersOpen, isMobileViewport, updateFiltersPlacement]);

  useEffect(() => {
    if (!isFiltersOpen || isMobileViewport) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (filtersPanelRef.current?.contains(target)) return;
      if (filtersTriggerRef.current?.contains(target)) return;
      closeFiltersPanel();
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [closeFiltersPanel, isFiltersOpen, isMobileViewport]);

  useEffect(() => {
    if (!isFiltersOpen || !isMobileViewport || !filtersMobileSheetRef.current) return;

    const sheet = filtersMobileSheetRef.current;
    const focusable = Array.from(
      sheet.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      )
    ).filter((element) => !element.hasAttribute('disabled'));

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    first?.focus();

    const onTrap = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || focusable.length === 0) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
        return;
      }
      if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };

    sheet.addEventListener('keydown', onTrap);
    return () => sheet.removeEventListener('keydown', onTrap);
  }, [isFiltersOpen, isMobileViewport]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setIsLeftRailOpen(false);
      setIsProfileSheetOpen(false);
      if (isFiltersOpen) {
        closeFiltersPanel();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [closeFiltersPanel, isFiltersOpen]);

  const myMentorProfile = useMemo(
    () => mentors.find((mentor) => mentor.profile === viewer.id),
    [mentors, viewer.id]
  );

  useEffect(() => {
    if (!myMentorProfile) {
      setMentorForm(defaultMentorForm);
      return;
    }
    setMentorForm({
      expertise: myMentorProfile.expertise || '',
      bio: myMentorProfile.bio || '',
      availability: myMentorProfile.availability || '',
      is_active: myMentorProfile.is_active,
    });
  }, [myMentorProfile]);

  const incomingRequests = useMemo(
    () => requests.filter((request) => request.mentor_detail?.profile === viewer.id),
    [requests, viewer.id]
  );

  const outgoingRequests = useMemo(
    () => requests.filter((request) => request.mentee === viewer.id),
    [requests, viewer.id]
  );

  const outgoingByMentor = useMemo(() => {
    const map: Record<number, MentorshipRequest> = {};
    outgoingRequests.forEach((request) => {
      if (!map[request.mentor]) map[request.mentor] = request;
    });
    return map;
  }, [outgoingRequests]);

  const discoverPool = useMemo(
    () => mentors.filter((mentor) => mentor.profile !== viewer.id),
    [mentors, viewer.id]
  );

  const discoverMentors = useMemo(() => {
    const keyword = normalize(activeKeyword);
    const activeFilterKeys = FILTER_LABELS.filter((chip) => filters[chip.key]).map(
      (chip) => chip.key
    );

    return discoverPool
      .filter((mentor) => {
        const searchable = normalize(
          `${formatName(mentor.profile_detail)} ${mentor.profile_detail.current_occupation || ''} ${mentor.expertise} ${mentor.bio} ${mentor.availability}`
        );
        if (keyword && !searchable.includes(keyword)) return false;
        return activeFilterKeys.every((key) => matchesFilter(mentor, key));
      })
      .sort((left, right) => {
        if (left.is_active !== right.is_active) return left.is_active ? -1 : 1;
        return formatName(left.profile_detail).localeCompare(formatName(right.profile_detail));
      });
  }, [activeKeyword, discoverPool, filters]);

  const suggestedMentors = useMemo(
    () =>
      discoverPool
        .filter((mentor) => mentor.is_active)
        .filter((mentor) => {
          const request = outgoingByMentor[mentor.id];
          if (!request) return true;
          return request.status === 'declined' || request.status === 'completed';
        })
        .slice(0, 3),
    [discoverPool, outgoingByMentor]
  );

  const incomingPreview = showAllIncoming ? incomingRequests : incomingRequests.slice(0, 3);
  const activeFilterCount = Object.values(filters).filter(Boolean).length;

  const saveMentorProfile = async (nextForm: MentorFormState, message: string) => {
    setIsSavingProfile(true);
    setActionError('');
    setActionMessage('');
    try {
      if (myMentorProfile) {
        const response = await api.patch(`/mentors/${myMentorProfile.id}/`, nextForm);
        setMentors((previous) =>
          previous.map((mentor) => (mentor.id === myMentorProfile.id ? response.data : mentor))
        );
      } else {
        const response = await api.post('/mentors/', nextForm);
        setMentors((previous) => [response.data, ...previous]);
      }
      setActionMessage(message);
      return true;
    } catch (error) {
      let text = 'Unable to save mentor profile.';
      if (axios.isAxiosError(error)) {
        text = error.response?.data?.detail || error.response?.data?.error || text;
      }
      setActionError(text);
      return false;
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleProfileSave = async () => {
    const ok = await saveMentorProfile(mentorForm, 'Mentor profile updated.');
    if (ok) {
      setIsProfileEditorOpen(false);
      setIsProfileSheetOpen(false);
    }
  };

  const handleToggleAccepting = async () => {
    const previous = mentorForm;
    const next = { ...mentorForm, is_active: !mentorForm.is_active };
    setMentorForm(next);
    const ok = await saveMentorProfile(
      next,
      next.is_active
        ? 'You are now accepting mentorship requests.'
        : 'You are no longer accepting mentorship requests.'
    );
    if (!ok) {
      setMentorForm(previous);
    }
  };

  const handleRequestMentor = async (mentorId: number) => {
    setIsSendingRequestId(mentorId);
    setActionError('');
    setActionMessage('');
    try {
      const response = await api.post('/mentorship-requests/', {
        mentor: mentorId,
        message: '',
      });
      setRequests((previous) => [response.data, ...previous]);
      setActionMessage('Mentorship request sent.');
    } catch (error) {
      let message = 'Unable to send mentorship request.';
      if (axios.isAxiosError(error)) {
        message = error.response?.data?.detail || error.response?.data?.error || message;
      }
      setActionError(message);
    } finally {
      setIsSendingRequestId(null);
    }
  };

  const handleIncomingStatus = async (
    requestId: number,
    status: 'approved' | 'declined'
  ) => {
    setIsUpdatingRequestId(requestId);
    setActionError('');
    setActionMessage('');
    try {
      const response = await api.patch(`/mentorship-requests/${requestId}/`, { status });
      setRequests((previous) =>
        previous.map((request) => (request.id === requestId ? response.data : request))
      );
      setActionMessage(status === 'approved' ? 'Request accepted.' : 'Request declined.');
    } catch (error) {
      let message = 'Unable to update mentorship request.';
      if (axios.isAxiosError(error)) {
        message = error.response?.data?.detail || error.response?.data?.error || message;
      }
      setActionError(message);
    } finally {
      setIsUpdatingRequestId(null);
    }
  };

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setActiveKeyword(keywordInput.trim());
  };

  const clearFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setKeywordInput('');
    setActiveKeyword('');
  };

  const openProfileEditor = () => {
    if (isMobileViewport) {
      setIsProfileSheetOpen(true);
      return;
    }
    setIsProfileEditorOpen(true);
    window.requestAnimationFrame(() => {
      profileRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const scrollToSection = (section: 'discover' | 'incoming' | 'profile') => {
    const target =
      section === 'discover'
        ? discoverRef.current
        : section === 'incoming'
          ? incomingRef.current
          : profileRef.current;
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setIsLeftRailOpen(false);
  };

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
          <CardTitle className="text-base font-semibold text-slate-900">Mentorship menu</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pt-0">
          <button
            type="button"
            onClick={() => scrollToSection('discover')}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-100"
          >
            <span className="inline-flex items-center gap-2">
              <Search className="h-4 w-4 text-slate-500" />
              Discover mentors
            </span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
              {discoverMentors.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('incoming')}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-100"
          >
            <span className="inline-flex items-center gap-2">
              <Users className="h-4 w-4 text-slate-500" />
              Incoming requests
            </span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
              {incomingRequests.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('profile')}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-100"
          >
            <span className="inline-flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-slate-500" />
              Your mentor profile
            </span>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </button>
        </CardContent>
      </Card>
    </div>
  );

  const rightRailContent = (
    <>
      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">Suggested mentors</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 pt-0">
          {suggestedMentors.length === 0 ? (
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 text-center">
              <p className="text-sm font-medium text-slate-900">No suggestions yet</p>
              <p className="mt-1 text-xs text-slate-500">Check back soon for new mentors.</p>
            </div>
          ) : (
            <>
              {suggestedMentors.map((mentor) => (
                <button
                  key={`suggested-mentor-${mentor.id}`}
                  type="button"
                  onClick={() => scrollToSection('discover')}
                  className="flex w-full items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2 text-left transition-colors hover:bg-slate-50"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Image
                      src={getAvatarSrc(
                        mentor.profile_detail.profile_picture_url || null,
                        mentor.profile_detail.avatar_version || null
                      )}
                      alt={`${formatName(mentor.profile_detail)} profile`}
                      width={32}
                      height={32}
                      className="h-8 w-8 rounded-full border border-[#E5E7EB] object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {formatName(mentor.profile_detail)}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {mentor.profile_detail.current_occupation || 'Alumni mentor'}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                </button>
              ))}
              <button
                type="button"
                onClick={() => scrollToSection('discover')}
                className="text-sm font-medium text-primary-700 hover:underline"
              >
                View all mentors
              </button>
            </>
          )}
        </CardContent>
      </Card>

      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">Mentorship tips</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pt-0 text-sm text-slate-600">
          <p>Set one clear goal before your first mentorship session.</p>
          <p>Share context early so mentors can give practical guidance faster.</p>
          <p>Follow up with a summary and next steps within 24 hours.</p>
        </CardContent>
      </Card>

      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">Your activity</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pt-0 text-sm text-slate-600">
          <div className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2">
            <span>Requests sent</span>
            <span className="font-semibold text-slate-900">{outgoingRequests.length}</span>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2">
            <span>Requests received</span>
            <span className="font-semibold text-slate-900">{incomingRequests.length}</span>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2">
            <span>Accepting requests</span>
            <span className="font-semibold text-slate-900">
              {mentorForm.is_active ? 'Yes' : 'No'}
            </span>
          </div>
        </CardContent>
      </Card>
    </>
  );

  return (
    <AppShell title="Mentorship">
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
                      <h1 className="text-[20px] font-semibold text-slate-900">Mentorship</h1>
                      <p className="mt-1 text-sm text-slate-500">
                        Find mentors, request guidance, and manage your mentorship profile.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="h-10 rounded-full border-[#E5E7EB] text-slate-700 xl:hidden"
                        onClick={() => setIsLeftRailOpen(true)}
                      >
                        Mentorship menu
                        <ChevronRight className="ml-1 h-4 w-4" />
                      </Button>
                      {myMentorProfile ? (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            className="h-10 rounded-full border-[#E5E7EB]"
                            onClick={openProfileEditor}
                          >
                            Edit mentor profile
                          </Button>
                          <button
                            type="button"
                            onClick={() => scrollToSection('incoming')}
                            className="text-sm font-medium text-primary-700 hover:underline"
                          >
                            View requests
                          </button>
                        </>
                      ) : (
                        <Button
                          type="button"
                          className="h-10 rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900"
                          onClick={openProfileEditor}
                        >
                          Become a mentor
                        </Button>
                      )}
                    </div>
                  </div>

                  <form
                    className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto_auto]"
                    onSubmit={submitSearch}
                  >
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <Input
                        value={keywordInput}
                        onChange={(event) => setKeywordInput(event.target.value)}
                        placeholder="Search mentors by name, skill, industry"
                        aria-label="Search mentors by name, skill, industry"
                        className="h-10 rounded-full border-[#E5E7EB] bg-white pl-9 pr-9"
                      />
                      {keywordInput ? (
                        <button
                          type="button"
                          aria-label="Clear mentor search"
                          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                          onClick={() => {
                            setKeywordInput('');
                            setActiveKeyword('');
                          }}
                        >
                          <X className="h-4 w-4" />
                        </button>
                      ) : null}
                    </div>

                    <div className="relative">
                      <Button
                        ref={filtersTriggerRef}
                        type="button"
                        variant="outline"
                        className="h-10 rounded-full border-[#E5E7EB]"
                        aria-label="Open mentor filters"
                        aria-haspopup="dialog"
                        aria-expanded={isFiltersOpen}
                        aria-controls="mentorship-filters-panel"
                        onClick={() => {
                          if (isFiltersOpen) {
                            closeFiltersPanel(false);
                            return;
                          }
                          setIsFiltersOpen(true);
                        }}
                      >
                        <Filter className="mr-2 h-4 w-4" />
                        Filters
                        {activeFilterCount ? (
                          <span className="ml-2 rounded-full bg-primary-50 px-2 py-0.5 text-xs text-primary-700">
                            {activeFilterCount}
                          </span>
                        ) : null}
                      </Button>

                      {isFiltersOpen && !isMobileViewport ? (
                        <section
                          id="mentorship-filters-panel"
                          ref={filtersPanelRef}
                          role="dialog"
                          aria-modal="false"
                          aria-label="Mentor filters"
                          className={cn(
                            'absolute right-0 z-40 w-[340px] max-w-[calc(100vw-2rem)] rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-[0_18px_40px_rgba(15,23,42,0.14)]',
                            openFiltersAbove ? 'bottom-[calc(100%+8px)]' : 'top-[calc(100%+8px)]'
                          )}
                        >
                          <div className="mb-4 flex items-center justify-between">
                            <h2 className="text-base font-semibold text-slate-900">Mentor filters</h2>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label="Close mentor filters"
                              onClick={() => closeFiltersPanel()}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>

                          <div className="space-y-3">
                            {FILTER_LABELS.map((chip) => (
                              <label
                                key={`desktop-mentor-filter-${chip.key}`}
                                className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-slate-700"
                              >
                                <span>{chip.label}</span>
                                <input
                                  type="checkbox"
                                  checked={filters[chip.key]}
                                  onChange={() =>
                                    setFilters((previous) => ({
                                      ...previous,
                                      [chip.key]: !previous[chip.key],
                                    }))
                                  }
                                  className="h-4 w-4 accent-[#003366]"
                                />
                              </label>
                            ))}
                          </div>

                          <div className="mt-5 flex gap-2">
                            <Button
                              type="button"
                              className="h-10 flex-1 rounded-full bg-primary-800 text-white hover:bg-primary-900"
                              onClick={() => closeFiltersPanel()}
                            >
                              Apply filters
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              className="h-10 flex-1 rounded-full border-[#E5E7EB]"
                              onClick={clearFilters}
                            >
                              Reset
                            </Button>
                          </div>
                        </section>
                      ) : null}
                    </div>

                    <Button
                      type="submit"
                      className="h-10 rounded-full bg-primary-800 text-white hover:bg-primary-900"
                    >
                      Search
                    </Button>
                  </form>

                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {FILTER_LABELS.map((chip) => (
                      <button
                        key={`chip-${chip.key}`}
                        type="button"
                        aria-pressed={filters[chip.key]}
                        onClick={() =>
                          setFilters((previous) => ({
                            ...previous,
                            [chip.key]: !previous[chip.key],
                          }))
                        }
                        className={cn(
                          'whitespace-nowrap rounded-full border px-3 py-1.5 text-sm transition-colors',
                          filters[chip.key]
                            ? 'border-primary-200 bg-primary-50 text-primary-800'
                            : 'border-[#E5E7EB] bg-white text-slate-600 hover:border-slate-300'
                        )}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {loadError ? (
                <Card
                  role="alert"
                  aria-live="polite"
                  className="rounded-xl border border-red-200 bg-red-50/70 shadow-none"
                >
                  <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 h-4 w-4 text-red-700" />
                      <div>
                        <p className="text-sm font-semibold text-red-800">Unable to load mentors</p>
                        <p className="text-sm text-red-700">{loadError}</p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      className="h-9 rounded-full border-red-200 bg-white text-red-700 hover:bg-red-50"
                      onClick={() => {
                        setIsRetrying(true);
                        void loadData();
                      }}
                      disabled={isRetrying}
                    >
                      {isRetrying ? 'Retrying...' : 'Retry'}
                    </Button>
                  </CardContent>
                </Card>
              ) : null}

              {actionError ? (
                <Card
                  role="alert"
                  aria-live="polite"
                  className="rounded-xl border border-red-200 bg-red-50/70 shadow-none"
                >
                  <CardContent className="p-4 text-sm text-red-700">{actionError}</CardContent>
                </Card>
              ) : null}

              {actionMessage ? (
                <Card
                  role="status"
                  aria-live="polite"
                  className="rounded-xl border border-emerald-200 bg-emerald-50 shadow-none"
                >
                  <CardContent className="p-4 text-sm text-emerald-800">{actionMessage}</CardContent>
                </Card>
              ) : null}

              <Card ref={discoverRef} className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-3">
                    <CardTitle className="text-[18px] font-semibold text-slate-900">
                      Discover mentors
                    </CardTitle>
                    <span className="text-sm text-slate-500">{discoverMentors.length} results</span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 pt-0">
                  {isLoading ? (
                    <>
                      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                        <CardContent className="h-24 animate-pulse rounded-xl bg-slate-100" />
                      </Card>
                      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                        <CardContent className="h-24 animate-pulse rounded-xl bg-slate-100" />
                      </Card>
                      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                        <CardContent className="h-24 animate-pulse rounded-xl bg-slate-100" />
                      </Card>
                    </>
                  ) : discoverPool.length === 0 ? (
                    <Card className="rounded-xl border border-[#E5E7EB] bg-white shadow-none">
                      <CardContent className="space-y-3 p-6 text-center">
                        <Sparkles className="mx-auto h-5 w-5 text-slate-400" />
                        <div>
                          <p className="text-base font-semibold text-slate-900">
                            No mentors available right now
                          </p>
                          <p className="mt-1 text-sm text-slate-500">
                            Check back soon as alumni mentors join.
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          className="h-10 rounded-full border-primary-200 text-primary-800 hover:bg-primary-50"
                          onClick={() => void loadData()}
                        >
                          Check back soon
                        </Button>
                      </CardContent>
                    </Card>
                  ) : discoverMentors.length === 0 ? (
                    <Card className="rounded-xl border border-[#E5E7EB] bg-white shadow-none">
                      <CardContent className="space-y-3 p-6 text-center">
                        <p className="text-base font-semibold text-slate-900">
                          No mentors match your filters
                        </p>
                        <p className="text-sm text-slate-500">
                          Try clearing filters to see more mentor profiles.
                        </p>
                        <Button
                          type="button"
                          variant="outline"
                          className="h-10 rounded-full border-primary-200 text-primary-800 hover:bg-primary-50"
                          onClick={clearFilters}
                        >
                          Clear filters
                        </Button>
                      </CardContent>
                    </Card>
                  ) : (
                    discoverMentors.map((mentor) => {
                      const outgoingRequest = outgoingByMentor[mentor.id];
                      const status = outgoingRequest?.status;
                      const canRequestAgain = status === 'declined' || status === 'completed';
                      const canRequest = !outgoingRequest || canRequestAgain;
                      const tags = mentorTags(mentor);

                      return (
                        <Card
                          key={mentor.id}
                          className="rounded-xl border border-[#E5E7EB] shadow-none transition-shadow hover:shadow-[0_6px_20px_rgba(15,23,42,0.06)]"
                        >
                          <CardContent className="p-5">
                            <div className="flex gap-4">
                              <Image
                                src={getAvatarSrc(
                                  mentor.profile_detail.profile_picture_url || null,
                                  mentor.profile_detail.avatar_version || null
                                )}
                                alt={`${formatName(mentor.profile_detail)} profile`}
                                width={48}
                                height={48}
                                className="h-12 w-12 rounded-full border border-[#E5E7EB] object-cover"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <p className="truncate text-base font-semibold text-slate-900">
                                      {formatName(mentor.profile_detail)}
                                    </p>
                                    <p className="mt-1 text-sm text-slate-600">
                                      {mentor.profile_detail.current_occupation || 'Alumni mentor'}
                                    </p>
                                    <p className="mt-1 text-xs text-slate-500">
                                      {mentor.is_active ? 'Accepting requests' : 'Not accepting requests'}
                                      {mentor.availability ? ` | ${mentor.availability}` : ''}
                                    </p>
                                  </div>
                                  {status && !canRequest ? (
                                    <span className="rounded-full border border-[#E5E7EB] bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600">
                                      {requestStatusLabel(status)}
                                    </span>
                                  ) : null}
                                </div>

                                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                                  {tags.length ? (
                                    tags.map((tag) => (
                                      <span
                                        key={`${mentor.id}-${tag}`}
                                        className="rounded-full border border-[#E5E7EB] bg-slate-50 px-2 py-0.5 text-slate-600"
                                      >
                                        {tag}
                                      </span>
                                    ))
                                  ) : (
                                    <span className="rounded-full border border-[#E5E7EB] bg-slate-50 px-2 py-0.5 text-slate-600">
                                      General guidance
                                    </span>
                                  )}
                                </div>

                                {mentor.bio ? (
                                  <p className="mt-3 text-sm text-slate-600">
                                    {mentor.bio.length > 160
                                      ? `${mentor.bio.slice(0, 160)}...`
                                      : mentor.bio}
                                  </p>
                                ) : null}

                                <div className="mt-4 flex flex-wrap gap-2">
                                  <Button
                                    type="button"
                                    className="h-9 w-full rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900 sm:w-auto"
                                    onClick={() => void handleRequestMentor(mentor.id)}
                                    disabled={
                                      isSendingRequestId === mentor.id ||
                                      !mentor.is_active ||
                                      !canRequest
                                    }
                                  >
                                    {isSendingRequestId === mentor.id
                                      ? 'Sending...'
                                      : canRequestAgain
                                        ? 'Request again'
                                        : 'Request mentorship'}
                                  </Button>
                                  <Link href={`/u/${mentor.profile_detail.user.username}`}>
                                    <Button
                                      type="button"
                                      variant="outline"
                                      className="h-9 w-full rounded-full border-[#E5E7EB] px-4 sm:w-auto"
                                    >
                                      View profile
                                    </Button>
                                  </Link>
                                </div>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })
                  )}
                </CardContent>
              </Card>

              <Card ref={incomingRef} className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-3">
                    <CardTitle className="text-[18px] font-semibold text-slate-900">
                      Incoming requests
                    </CardTitle>
                    <span className="text-sm text-slate-500">{incomingRequests.length}</span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 pt-0">
                  {isLoading ? (
                    <>
                      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                        <CardContent className="h-20 animate-pulse rounded-xl bg-slate-100" />
                      </Card>
                      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                        <CardContent className="h-20 animate-pulse rounded-xl bg-slate-100" />
                      </Card>
                    </>
                  ) : incomingRequests.length === 0 ? (
                    <Card className="rounded-xl border border-[#E5E7EB] bg-white shadow-none">
                      <CardContent className="space-y-2 p-6 text-center">
                        <p className="text-base font-semibold text-slate-900">No incoming requests</p>
                        <p className="text-sm text-slate-500">
                          When alumni request mentorship, they will appear here.
                        </p>
                      </CardContent>
                    </Card>
                  ) : (
                    <>
                      {incomingPreview.map((request) => (
                        <div
                          key={request.id}
                          className="flex flex-col gap-3 rounded-xl border border-[#E5E7EB] p-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <Image
                              src={getAvatarSrc(
                                request.mentee_detail.profile_picture_url || null,
                                request.mentee_detail.avatar_version || null
                              )}
                              alt={`${formatName(request.mentee_detail)} profile`}
                              width={44}
                              height={44}
                              className="h-11 w-11 rounded-full border border-[#E5E7EB] object-cover"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-slate-900">
                                {formatName(request.mentee_detail)}
                              </p>
                              <p className="truncate text-sm text-slate-600">
                                {request.mentee_detail.current_occupation || 'Alumni member'}
                              </p>
                              <p className="truncate text-xs text-slate-500">
                                {request.message || 'Requested mentorship support.'}
                              </p>
                            </div>
                          </div>

                          {request.status === 'pending' ? (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => void handleIncomingStatus(request.id, 'declined')}
                                disabled={isUpdatingRequestId === request.id}
                                className="h-9 px-3 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 disabled:opacity-60"
                              >
                                Decline
                              </button>
                              <Button
                                type="button"
                                className="h-9 rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900"
                                onClick={() => void handleIncomingStatus(request.id, 'approved')}
                                disabled={isUpdatingRequestId === request.id}
                              >
                                {isUpdatingRequestId === request.id ? 'Updating...' : 'Accept'}
                              </Button>
                            </div>
                          ) : (
                            <span className="rounded-full border border-[#E5E7EB] bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600">
                              {requestStatusLabel(request.status)}
                            </span>
                          )}
                        </div>
                      ))}

                      {incomingRequests.length > 3 ? (
                        <button
                          type="button"
                          onClick={() => setShowAllIncoming((previous) => !previous)}
                          className="text-sm font-medium text-primary-700 hover:underline"
                        >
                          {showAllIncoming ? 'Show fewer' : 'Show all'}
                        </button>
                      ) : null}
                    </>
                  )}
                </CardContent>
              </Card>

              <Card ref={profileRef} className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardHeader className="pb-3">
                  <CardTitle className="text-[18px] font-semibold text-slate-900">
                    Your mentor profile
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 pt-0">
                  <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-2">
                        <span
                          className={cn(
                            'inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold',
                            mentorForm.is_active
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-[#E5E7EB] bg-slate-50 text-slate-600'
                          )}
                        >
                          {mentorForm.is_active ? 'Accepting requests' : 'Not accepting'}
                        </span>
                        <p className="text-sm text-slate-700">
                          <span className="font-medium text-slate-900">Expertise:</span>{' '}
                          {mentorForm.expertise || 'Add expertise areas to help mentees find you.'}
                        </p>
                        <p className="text-sm text-slate-700">
                          <span className="font-medium text-slate-900">Availability:</span>{' '}
                          {mentorForm.availability || 'Set your preferred availability.'}
                        </p>
                        <p className="text-sm text-slate-600">
                          {mentorForm.bio || 'Add a short mentor bio for context.'}
                        </p>
                      </div>

                      <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                        <Button
                          type="button"
                          className="h-10 w-full rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900 sm:w-auto"
                          onClick={openProfileEditor}
                        >
                          {myMentorProfile ? 'Edit profile' : 'Create profile'}
                        </Button>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={mentorForm.is_active}
                          onClick={() => void handleToggleAccepting()}
                          disabled={isSavingProfile}
                          className="inline-flex h-10 items-center gap-2 rounded-full border border-[#E5E7EB] px-3 text-sm text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
                        >
                          <span
                            className={cn(
                              'relative inline-flex h-5 w-9 items-center rounded-full transition-colors',
                              mentorForm.is_active ? 'bg-primary-700' : 'bg-slate-300'
                            )}
                          >
                            <span
                              className={cn(
                                'inline-block h-4 w-4 rounded-full bg-white transition-transform',
                                mentorForm.is_active ? 'translate-x-4' : 'translate-x-0.5'
                              )}
                            />
                          </span>
                          Accept requests
                        </button>
                      </div>
                    </div>
                  </div>

                  {isProfileEditorOpen && !isMobileViewport ? (
                    <div className="space-y-3 rounded-xl border border-[#E5E7EB] bg-white p-4">
                      <div className="space-y-2">
                        <label className="text-sm font-medium text-slate-700">Expertise</label>
                        <Input
                          value={mentorForm.expertise}
                          onChange={(event) =>
                            setMentorForm((previous) => ({
                              ...previous,
                              expertise: event.target.value,
                            }))
                          }
                          placeholder="e.g. Product strategy, software engineering"
                          className="h-10 rounded-xl border-[#E5E7EB]"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium text-slate-700">Availability</label>
                        <Input
                          value={mentorForm.availability}
                          onChange={(event) =>
                            setMentorForm((previous) => ({
                              ...previous,
                              availability: event.target.value,
                            }))
                          }
                          placeholder="e.g. Weekdays after 6pm"
                          className="h-10 rounded-xl border-[#E5E7EB]"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium text-slate-700">Bio</label>
                        <textarea
                          value={mentorForm.bio}
                          onChange={(event) =>
                            setMentorForm((previous) => ({
                              ...previous,
                              bio: event.target.value,
                            }))
                          }
                          placeholder="Share how you support mentees."
                          className="min-h-[110px] w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-sm text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700"
                        />
                      </div>
                      <div className="flex justify-end">
                        <Button
                          type="button"
                          className="h-10 rounded-full bg-primary-800 px-5 text-white hover:bg-primary-900"
                          onClick={() => void handleProfileSave()}
                          disabled={isSavingProfile}
                        >
                          {isSavingProfile ? 'Saving...' : 'Save changes'}
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </CardContent>
              </Card>

              <div className="space-y-4 md:hidden">
                {isLoading ? (
                  <>
                    <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                      <CardContent className="h-20 animate-pulse rounded-xl bg-slate-100" />
                    </Card>
                    <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                      <CardContent className="h-20 animate-pulse rounded-xl bg-slate-100" />
                    </Card>
                    <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                      <CardContent className="h-20 animate-pulse rounded-xl bg-slate-100" />
                    </Card>
                  </>
                ) : (
                  rightRailContent
                )}
              </div>
            </main>

            <aside className="hidden xl:block">
              <div className="sticky top-20 space-y-4">
                {isLoading ? (
                  <>
                    <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                      <CardContent className="h-24 animate-pulse rounded-xl bg-slate-100" />
                    </Card>
                    <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                      <CardContent className="h-24 animate-pulse rounded-xl bg-slate-100" />
                    </Card>
                    <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                      <CardContent className="h-24 animate-pulse rounded-xl bg-slate-100" />
                    </Card>
                  </>
                ) : (
                  rightRailContent
                )}
              </div>
            </aside>
          </div>
        </div>
      </div>

      <div className="sr-only" aria-live="polite">
        {actionMessage || actionError || ''}
      </div>

      {isLeftRailOpen ? (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 xl:hidden"
          role="presentation"
          onClick={() => setIsLeftRailOpen(false)}
        />
      ) : null}
      <aside
        aria-label="Mentorship navigation"
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-[320px] max-w-[88vw] overflow-y-auto border-r border-[#E5E7EB] bg-white p-4 transition-transform xl:hidden',
          isLeftRailOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-semibold text-slate-900">Mentorship navigation</p>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Close mentorship navigation"
            onClick={() => setIsLeftRailOpen(false)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
        {leftRail}
      </aside>

      {isFiltersOpen && isMobileViewport ? (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 md:hidden"
          role="presentation"
          onClick={() => closeFiltersPanel()}
        />
      ) : null}
      {isFiltersOpen && isMobileViewport ? (
        <section
          id="mentorship-filters-panel"
          ref={filtersMobileSheetRef}
          role="dialog"
          aria-modal="true"
          aria-label="Mentor filters"
          tabIndex={-1}
          className="fixed inset-x-0 bottom-0 z-[60] max-h-[85vh] overflow-y-auto rounded-t-2xl border border-[#E5E7EB] bg-white p-5 md:hidden"
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Mentor filters</h2>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Close mentor filters"
              onClick={() => closeFiltersPanel()}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="space-y-3">
            {FILTER_LABELS.map((chip) => (
              <label
                key={`mobile-mentor-filter-${chip.key}`}
                className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-slate-700"
              >
                <span>{chip.label}</span>
                <input
                  type="checkbox"
                  checked={filters[chip.key]}
                  onChange={() =>
                    setFilters((previous) => ({
                      ...previous,
                      [chip.key]: !previous[chip.key],
                    }))
                  }
                  className="h-4 w-4 accent-[#003366]"
                />
              </label>
            ))}
          </div>
          <div className="mt-5 flex gap-2">
            <Button
              type="button"
              className="h-10 flex-1 rounded-full bg-primary-800 text-white hover:bg-primary-900"
              onClick={() => closeFiltersPanel()}
            >
              Apply filters
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-10 flex-1 rounded-full border-[#E5E7EB]"
              onClick={clearFilters}
            >
              Reset
            </Button>
          </div>
        </section>
      ) : null}

      {isProfileSheetOpen ? (
        <div
          className="fixed inset-0 z-[70] bg-slate-900/40 md:hidden"
          role="presentation"
          onClick={() => setIsProfileSheetOpen(false)}
        />
      ) : null}
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Edit mentor profile"
        className={cn(
          'fixed inset-0 z-[75] overflow-y-auto border-l border-[#E5E7EB] bg-white p-5 transition-transform md:hidden',
          isProfileSheetOpen ? 'translate-y-0' : 'translate-y-full'
        )}
      >
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Edit mentor profile</h2>
            <p className="mt-1 text-sm text-slate-500">
              Share your expertise and availability for mentees.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Close mentor profile editor"
            onClick={() => setIsProfileSheetOpen(false)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="space-y-3">
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">Expertise</label>
            <Input
              value={mentorForm.expertise}
              onChange={(event) =>
                setMentorForm((previous) => ({
                  ...previous,
                  expertise: event.target.value,
                }))
              }
              placeholder="e.g. Product strategy, software engineering"
              className="h-10 rounded-xl border-[#E5E7EB]"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">Availability</label>
            <Input
              value={mentorForm.availability}
              onChange={(event) =>
                setMentorForm((previous) => ({
                  ...previous,
                  availability: event.target.value,
                }))
              }
              placeholder="e.g. Weekdays after 6pm"
              className="h-10 rounded-xl border-[#E5E7EB]"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">Bio</label>
            <textarea
              value={mentorForm.bio}
              onChange={(event) =>
                setMentorForm((previous) => ({
                  ...previous,
                  bio: event.target.value,
                }))
              }
              placeholder="Share how you support mentees."
              className="min-h-[120px] w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-sm text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700"
            />
          </div>

          <div className="pt-2">
            <Button
              type="button"
              className="h-10 w-full rounded-full bg-primary-800 text-white hover:bg-primary-900"
              onClick={() => void handleProfileSave()}
              disabled={isSavingProfile}
            >
              {isSavingProfile ? 'Saving...' : 'Save changes'}
            </Button>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
