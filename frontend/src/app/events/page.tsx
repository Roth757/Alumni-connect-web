'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { isAxiosError } from 'axios';
import {
  AlertCircle,
  Bookmark,
  CalendarDays,
  ChevronRight,
  Clock3,
  MapPin,
  PencilLine,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { type ProfileMeResponse } from '@/lib/feed';
import { getAvatarSrc } from '@/lib/identity';
import api from '@/lib/api';
import { cn } from '@/lib/utils';
import { useProfileMe } from '@/lib/hooks/use-profile-me';
import { useEvents, useInvalidateEvents, EVENTS_QUERY_KEY } from '@/lib/hooks/use-api';
import { useQueryClient } from '@tanstack/react-query';

type Event = {
  id: number;
  title: string;
  description: string;
  location: string;
  start_at: string;
  end_at: string | null;
  capacity: number | null;
  status: string;
  registration_count: number;
  is_registered: boolean;
  spots_remaining: number | null;
  created_by_detail?: {
    user?: {
      first_name?: string;
      last_name?: string;
      username?: string;
    };
  };
};

type ViewerState = {
  name: string;
  role: string | null;
  headline: string;
  location: string;
  avatarUrl: string | null;
  avatarVersion: number | null;
};

type EventTab = 'upcoming' | 'past';
type EventCategory = 'all' | 'reunions' | 'networking' | 'workshops';
type ComposerMode = 'create' | 'edit';

type EventDraft = {
  title: string;
  description: string;
  location: string;
  start_at: string;
  end_at: string;
  capacity: string;
  status: string;
};

const SAVED_EVENTS_KEY = 'events:saved:v1';
const FILTER_CHIPS: Array<{ key: EventCategory; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'reunions', label: 'Reunions' },
  { key: 'networking', label: 'Networking' },
  { key: 'workshops', label: 'Workshops' },
];

const DEFAULT_DRAFT: EventDraft = {
  title: '',
  description: '',
  location: '',
  start_at: '',
  end_at: '',
  capacity: '',
  status: 'live',
};

const normalize = (value?: string | null) => String(value || '').trim().toLowerCase();
const canManageEvents = (role?: string | null) =>
  ['staff', 'admin', 'moderator'].includes(role || '');

const viewerFromPayload = (payload: ProfileMeResponse): ViewerState => {
  const fullName = `${payload.user?.first_name || ''} ${payload.user?.last_name || ''}`.trim();
  const role = payload.profile?.role || null;
  return {
    name: fullName || payload.user?.username || 'Alumni member',
    role,
    headline:
      payload.profile?.current_occupation || (role ? role.replace('_', ' ') : 'Alumni member'),
    location: payload.profile?.location || 'Location not set',
    avatarUrl: payload.profile?.profile_picture_url || null,
    avatarVersion: payload.profile?.avatar_version ?? null,
  };
};

const toDateTimeLocal = (value?: string | null) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (num: number) => String(num).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const formatHost = (event: Event) => {
  const user = event.created_by_detail?.user;
  if (!user) return 'Hosted by AUPP Alumni';
  const fullName = `${user.first_name || ''} ${user.last_name || ''}`.trim();
  return `Hosted by ${fullName || user.username || 'AUPP Alumni'}`;
};

const formatDateBadge = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return { month: 'TBD', day: '--' };
  }
  return {
    month: date.toLocaleDateString(undefined, { month: 'short' }).toUpperCase(),
    day: date.toLocaleDateString(undefined, { day: '2-digit' }),
  };
};

const formatDateTimeRange = (startAt: string, endAt?: string | null) => {
  const start = new Date(startAt);
  if (Number.isNaN(start.getTime())) return 'Date to be announced';
  const startLabel = start.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
  if (!endAt) return startLabel;
  const end = new Date(endAt);
  if (Number.isNaN(end.getTime())) return startLabel;
  return `${startLabel} - ${end.toLocaleString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  })}`;
};

const truncateText = (text: string, maxLength = 180) => {
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength).trim()}...`;
};

const matchesCategory = (event: Event, category: EventCategory) => {
  if (category === 'all') return true;
  const text = normalize(`${event.title} ${event.description}`);
  if (category === 'reunions') {
    return ['reunion', 'homecoming', 'class of', 'batch'].some((term) =>
      text.includes(term)
    );
  }
  if (category === 'networking') {
    return ['network', 'meetup', 'career fair', 'mixer'].some((term) =>
      text.includes(term)
    );
  }
  return ['workshop', 'bootcamp', 'training', 'masterclass', 'session'].some((term) =>
    text.includes(term)
  );
};

const eventStartsInPast = (event: Event) => {
  const timestamp = new Date(event.start_at).getTime();
  if (Number.isNaN(timestamp)) return false;
  return timestamp < Date.now();
};

const isEventRegisterable = (event: Event) => {
  if (event.status !== 'live') return false;
  if (eventStartsInPast(event)) return false;
  if (event.spots_remaining === null) return true;
  return event.spots_remaining > 0;
};

const statusLabel = (status: string) => {
  if (status === 'draft') return 'Draft';
  if (status === 'completed') return 'Completed';
  if (status === 'canceled') return 'Canceled';
  return 'Live';
};

export default function EventsPage() {
  // ---- Data hooks (replaces manual useEffect fetching) ----
  const {
    data: eventsData,
    isLoading: isEventsLoading,
    error: eventsError,
    isFetching: isRetrying,
  } = useEvents();
  const invalidateEvents = useInvalidateEvents();
  const queryClient = useQueryClient();
  const { data: profileData } = useProfileMe();

  const events = useMemo(() => (eventsData ?? []) as Event[], [eventsData]);

  const viewer = useMemo<ViewerState>(() => {
    if (!profileData) {
      return {
        name: 'Alumni member',
        role: null,
        headline: 'Alumni member',
        location: 'Location not set',
        avatarUrl: null,
        avatarVersion: null,
      };
    }
    return viewerFromPayload(profileData);
  }, [profileData]);

  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!isEventsLoading) setIsLoading(false);
  }, [isEventsLoading]);

  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (eventsError) {
      setErrorMessage(
        isAxiosError(eventsError)
          ? (eventsError.response?.data?.detail || eventsError.response?.data?.error || 'Unable to load events.')
          : 'Unable to load events.'
      );
    }
  }, [eventsError]);

  const [isUpdatingEventId, setIsUpdatingEventId] = useState<number | null>(null);

  const [activeTab, setActiveTab] = useState<EventTab>('upcoming');
  const [activeCategory, setActiveCategory] = useState<EventCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [savedEventIds, setSavedEventIds] = useState<number[]>([]);

  const [isLeftRailOpen, setIsLeftRailOpen] = useState(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState<number | null>(null);

  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [composerMode, setComposerMode] = useState<ComposerMode>('create');
  const [editingEventId, setEditingEventId] = useState<number | null>(null);
  const [draft, setDraft] = useState<EventDraft>(DEFAULT_DRAFT);
  const [composerMessage, setComposerMessage] = useState('');
  const [composerError, setComposerError] = useState('');
  const [isSubmittingEvent, setIsSubmittingEvent] = useState(false);
  const [isSavingEvent, setIsSavingEvent] = useState(false);

  const feedRef = useRef<HTMLDivElement | null>(null);
  const desktopRegistrationsRef = useRef<HTMLDivElement | null>(null);
  const mobileRegistrationsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const saved = JSON.parse(window.localStorage.getItem(SAVED_EVENTS_KEY) || '[]');
      if (Array.isArray(saved)) {
        setSavedEventIds(saved.filter((id) => Number.isFinite(id)));
      }
    } catch {
      setSavedEventIds([]);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(SAVED_EVENTS_KEY, JSON.stringify(savedEventIds));
  }, [savedEventIds]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setIsLeftRailOpen(false);
      setIsDetailsOpen(false);
      setIsComposerOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const canManageContent = canManageEvents(viewer.role);

  const selectedEvent = useMemo(
    () => events.find((event) => event.id === selectedEventId) || null,
    [events, selectedEventId]
  );

  useEffect(() => {
    if (!selectedEventId) return;
    if (events.some((event) => event.id === selectedEventId)) return;
    setSelectedEventId(null);
    setIsDetailsOpen(false);
  }, [events, selectedEventId]);

  const sortedEvents = useMemo(
    () =>
      [...events].sort(
        (left, right) =>
          new Date(left.start_at).getTime() - new Date(right.start_at).getTime()
      ),
    [events]
  );

  const tabEvents = useMemo(
    () =>
      sortedEvents.filter((event) =>
        activeTab === 'upcoming' ? !eventStartsInPast(event) : eventStartsInPast(event)
      ),
    [activeTab, sortedEvents]
  );

  const filteredEvents = useMemo(() => {
    const query = normalize(searchQuery);
    return tabEvents.filter((event) => {
      if (!matchesCategory(event, activeCategory)) return false;
      if (!query) return true;
      return normalize(`${event.title} ${event.description} ${event.location}`).includes(query);
    });
  }, [activeCategory, searchQuery, tabEvents]);

  const registeredEvents = useMemo(
    () =>
      sortedEvents
        .filter((event) => event.is_registered)
        .sort(
          (left, right) =>
            new Date(left.start_at).getTime() - new Date(right.start_at).getTime()
        ),
    [sortedEvents]
  );

  const upcomingCount = useMemo(
    () => sortedEvents.filter((event) => !eventStartsInPast(event)).length,
    [sortedEvents]
  );

  const pastCount = useMemo(
    () => sortedEvents.filter((event) => eventStartsInPast(event)).length,
    [sortedEvents]
  );

  const suggestedEvents = useMemo(
    () =>
      sortedEvents
        .filter(
          (event) =>
            !event.is_registered &&
            !eventStartsInPast(event) &&
            isEventRegisterable(event)
        )
        .slice(0, 3),
    [sortedEvents]
  );

  const updateEventState = (eventId: number, isRegistered: boolean) => {
    queryClient.setQueryData<unknown[]>(EVENTS_QUERY_KEY, (old) =>
      (old ?? []).map((item) => {
        const event = item as Event;
        if (event.id !== eventId) return event;
        const nextCount = isRegistered
          ? event.registration_count + 1
          : Math.max(event.registration_count - 1, 0);
        const nextSpots =
          event.spots_remaining === null
            ? null
            : Math.max(event.spots_remaining + (isRegistered ? -1 : 1), 0);
        return {
          ...event,
          registration_count: nextCount,
          is_registered: isRegistered,
          spots_remaining: nextSpots,
        };
      })
    );
  };

  const handleRegister = async (eventId: number) => {
    setIsUpdatingEventId(eventId);
    setErrorMessage('');
    try {
      await api.post('/event-registrations/', { event: eventId });
      updateEventState(eventId, true);
    } catch (error) {
      let message = 'Unable to register for event.';
      if (isAxiosError(error)) {
        message = error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setIsUpdatingEventId(null);
    }
  };

  const handleCancel = async (eventId: number) => {
    setIsUpdatingEventId(eventId);
    setErrorMessage('');
    try {
      const response = await api.get('/event-registrations/', { params: { event: eventId } });
      const registration = response.data?.[0];
      if (registration?.id) {
        await api.patch(`/event-registrations/${registration.id}/`, {
          status: 'canceled',
        });
      }
      updateEventState(eventId, false);
    } catch (error) {
      let message = 'Unable to update registration.';
      if (isAxiosError(error)) {
        message = error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setIsUpdatingEventId(null);
    }
  };

  const toggleSavedEvent = (eventId: number) => {
    setSavedEventIds((previous) =>
      previous.includes(eventId)
        ? previous.filter((id) => id !== eventId)
        : [eventId, ...previous]
    );
  };

  const openDetails = (eventId: number) => {
    setSelectedEventId(eventId);
    setIsDetailsOpen(true);
  };

  const openCreateComposer = () => {
    setComposerMode('create');
    setEditingEventId(null);
    setDraft(DEFAULT_DRAFT);
    setComposerError('');
    setComposerMessage('');
    setIsComposerOpen(true);
  };

  const openEditComposer = (event: Event) => {
    setComposerMode('edit');
    setEditingEventId(event.id);
    setDraft({
      title: event.title,
      description: event.description || '',
      location: event.location || '',
      start_at: toDateTimeLocal(event.start_at),
      end_at: toDateTimeLocal(event.end_at),
      capacity:
        event.capacity === null || event.capacity === undefined ? '' : String(event.capacity),
      status: event.status,
    });
    setComposerError('');
    setComposerMessage('');
    setIsComposerOpen(true);
    setIsDetailsOpen(false);
  };

  const submitComposer = async () => {
    const title = draft.title.trim();
    const startAt = draft.start_at.trim();
    if (!title || !startAt) {
      setComposerError('Title and start time are required.');
      setComposerMessage('');
      return;
    }

    const startTimestamp = new Date(startAt).getTime();
    const endTimestamp = draft.end_at ? new Date(draft.end_at).getTime() : null;
    if (draft.end_at && (!endTimestamp || endTimestamp < startTimestamp)) {
      setComposerError('End time must be after start time.');
      setComposerMessage('');
      return;
    }

    const payload: Record<string, unknown> = {
      title,
      description: draft.description.trim(),
      location: draft.location.trim(),
      start_at: new Date(startAt).toISOString(),
      status: draft.status,
    };
    if (draft.end_at.trim()) {
      payload.end_at = new Date(draft.end_at).toISOString();
    }
    if (draft.capacity.trim()) {
      const capacityValue = Number(draft.capacity);
      if (!Number.isNaN(capacityValue)) {
        payload.capacity = capacityValue;
      }
    }

    setComposerError('');
    setComposerMessage('');

    if (composerMode === 'create') {
      setIsSubmittingEvent(true);
      try {
        await api.post('/events/', payload);
        setComposerMessage('Event created.');
        setDraft(DEFAULT_DRAFT);
        invalidateEvents();
      } catch (error) {
        let message = 'Unable to create event.';
        if (isAxiosError(error)) {
          message = error.response?.data?.detail || error.response?.data?.error || message;
        }
        setComposerError(message);
      } finally {
        setIsSubmittingEvent(false);
      }
      return;
    }

    if (!editingEventId) return;

    setIsSavingEvent(true);
    try {
      await api.patch(`/events/${editingEventId}/`, payload);
      setComposerMessage('Event updated.');
      invalidateEvents();
    } catch (error) {
      let message = 'Unable to update event.';
      if (isAxiosError(error)) {
        message = error.response?.data?.detail || error.response?.data?.error || message;
      }
      setComposerError(message);
    } finally {
      setIsSavingEvent(false);
    }
  };

  const deleteEvent = async (eventId: number) => {
    setComposerError('');
    setComposerMessage('');
    try {
      await api.delete(`/events/${eventId}/`);
      invalidateEvents();
      if (selectedEventId === eventId) {
        setSelectedEventId(null);
        setIsDetailsOpen(false);
      }
      if (editingEventId === eventId) {
        setEditingEventId(null);
        setComposerMode('create');
        setDraft(DEFAULT_DRAFT);
      }
      setComposerMessage('Event deleted.');
    } catch (error) {
      let message = 'Unable to delete event.';
      if (isAxiosError(error)) {
        message = error.response?.data?.detail || error.response?.data?.error || message;
      }
      setComposerError(message);
    }
  };

  const clearFilters = () => {
    setActiveCategory('all');
    setSearchQuery('');
  };

  const scrollToRegistrations = () => {
    const isDesktopViewport =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(min-width: 1280px)').matches;

    const primaryTarget = isDesktopViewport
      ? desktopRegistrationsRef.current
      : mobileRegistrationsRef.current;

    (primaryTarget ?? mobileRegistrationsRef.current ?? desktopRegistrationsRef.current)?.scrollIntoView(
      { behavior: 'smooth', block: 'start' }
    );
    setIsLeftRailOpen(false);
  };

  const hasAppliedFilters = activeCategory !== 'all' || Boolean(searchQuery.trim());
  const hasEventsForTab = tabEvents.length > 0;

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
          <CardTitle className="text-base font-semibold text-slate-900">Events menu</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pt-0">
          <button
            type="button"
            onClick={() => {
              setActiveTab('upcoming');
              setIsLeftRailOpen(false);
              feedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className={cn(
              'relative flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors',
              activeTab === 'upcoming'
                ? 'bg-primary-50 font-medium text-primary-900'
                : 'text-slate-700 hover:bg-slate-100'
            )}
          >
            <span
              className={cn(
                'absolute left-0 top-0 h-full w-1 rounded-r bg-primary-700 transition-opacity',
                activeTab === 'upcoming' ? 'opacity-100' : 'opacity-0'
              )}
            />
            <span className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-slate-500" />
              Upcoming
            </span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
              {upcomingCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('past');
              setIsLeftRailOpen(false);
              feedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className={cn(
              'relative flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors',
              activeTab === 'past'
                ? 'bg-primary-50 font-medium text-primary-900'
                : 'text-slate-700 hover:bg-slate-100'
            )}
          >
            <span
              className={cn(
                'absolute left-0 top-0 h-full w-1 rounded-r bg-primary-700 transition-opacity',
                activeTab === 'past' ? 'opacity-100' : 'opacity-0'
              )}
            />
            <span className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-slate-500" />
              Past
            </span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
              {pastCount}
            </span>
          </button>

          <button
            type="button"
            onClick={scrollToRegistrations}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-100"
          >
            <span className="flex items-center gap-2">
              <Bookmark className="h-4 w-4 text-slate-500" />
              Registrations
            </span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
              {registeredEvents.length}
            </span>
          </button>

          <div className="rounded-lg border border-[#E5E7EB] bg-slate-50 px-3 py-2 text-xs text-slate-500">
            Saved events: {savedEventIds.length}
          </div>

          <Link
            href="/news"
            className="inline-flex w-full items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
          >
            Back to news
            <ChevronRight className="h-4 w-4" />
          </Link>
        </CardContent>
      </Card>
    </div>
  );

  const renderRightRailContent = (
    registrationsAnchorRef: React.RefObject<HTMLDivElement | null>
  ) => (
    <>
      <Card ref={registrationsAnchorRef} className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">Your registrations</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 pt-0">
          {isLoading ? (
            <>
              <div className="h-16 animate-pulse rounded-xl border border-[#E5E7EB] bg-slate-100" />
              <div className="h-16 animate-pulse rounded-xl border border-[#E5E7EB] bg-slate-100" />
            </>
          ) : registeredEvents.length === 0 ? (
            <EmptyState
              title="No registrations yet"
              description="Register for an event to see it here."
              className="rounded-xl border-[#E5E7EB] bg-white px-4 py-6"
            />
          ) : (
            registeredEvents.slice(0, 4).map((event) => {
              const badge = formatDateBadge(event.start_at);
              return (
                <button
                  key={`registered-event-${event.id}`}
                  type="button"
                  onClick={() => openDetails(event.id)}
                  className="flex w-full items-center gap-3 rounded-lg border border-[#E5E7EB] p-3 text-left transition-colors hover:bg-slate-50"
                >
                  <div className="flex w-10 shrink-0 flex-col items-center rounded-md border border-[#E5E7EB] bg-slate-50 py-1">
                    <span className="text-[10px] font-semibold text-slate-500">{badge.month}</span>
                    <span className="text-sm font-semibold text-slate-900">{badge.day}</span>
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">{event.title}</p>
                    <p className="truncate text-xs text-slate-500">
                      {new Date(event.start_at).toLocaleDateString()}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </CardContent>
      </Card>

      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">Event tips</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pt-0 text-sm text-slate-600">
          <p>Arrive 10 minutes early to check in and meet other alumni.</p>
          <p>Save event details so you can revisit time and location quickly.</p>
          <p>Bring one clear question to get better networking outcomes.</p>
        </CardContent>
      </Card>

      {suggestedEvents.length > 0 ? (
        <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-slate-900">Suggested events</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 pt-0">
            {suggestedEvents.map((event) => (
              <button
                key={`suggested-event-${event.id}`}
                type="button"
                onClick={() => openDetails(event.id)}
                className="flex w-full items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-50"
              >
                <span className="truncate">{event.title}</span>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              </button>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </>
  );

  return (
    <AppShell title="Events">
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
                      <h1 className="text-[20px] font-semibold text-slate-900">Events</h1>
                      <p className="mt-1 text-sm text-slate-500">
                        Find reunions, networking meetups, and learning sessions.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="h-10 rounded-full border-[#E5E7EB] text-slate-700 xl:hidden"
                        onClick={() => setIsLeftRailOpen(true)}
                      >
                        Events menu
                        <ChevronRight className="ml-1 h-4 w-4" />
                      </Button>
                      {canManageContent ? (
                        <Button
                          type="button"
                          className="h-10 rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900"
                          onClick={openCreateComposer}
                        >
                          <Plus className="mr-1.5 h-4 w-4" />
                          Create event
                        </Button>
                      ) : (
                        <Link href="/news">
                          <Button
                            type="button"
                            variant="outline"
                            className="h-10 rounded-full border-[#E5E7EB] text-slate-700"
                          >
                            Back to news
                          </Button>
                        </Link>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('upcoming')}
                      className={cn(
                        'h-9 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700 focus-visible:ring-offset-2',
                        activeTab === 'upcoming'
                          ? 'border-primary-200 bg-primary-50 text-primary-800'
                          : 'border-[#E5E7EB] bg-white text-slate-600 hover:border-slate-300'
                      )}
                    >
                      Upcoming
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('past')}
                      className={cn(
                        'h-9 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700 focus-visible:ring-offset-2',
                        activeTab === 'past'
                          ? 'border-primary-200 bg-primary-50 text-primary-800'
                          : 'border-[#E5E7EB] bg-white text-slate-600 hover:border-slate-300'
                      )}
                    >
                      Past
                    </button>
                  </div>

                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {FILTER_CHIPS.map((chip) => (
                      <button
                        key={chip.key}
                        type="button"
                        onClick={() => setActiveCategory(chip.key)}
                        className={cn(
                          'whitespace-nowrap rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700 focus-visible:ring-offset-2',
                          activeCategory === chip.key
                            ? 'border-primary-200 bg-primary-50 text-primary-800'
                            : 'border-[#E5E7EB] bg-white text-slate-600 hover:border-slate-300'
                        )}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>

                  <div className="relative max-w-[320px]">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <Input
                      value={searchQuery}
                      onChange={(event) => setSearchQuery(event.target.value)}
                      placeholder="Search events"
                      aria-label="Search events"
                      className="h-10 rounded-full border-[#E5E7EB] bg-white pl-9 pr-9"
                    />
                    {searchQuery ? (
                      <button
                        type="button"
                        aria-label="Clear event search"
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                        onClick={() => setSearchQuery('')}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>

              {errorMessage ? (
                <Card
                  role="alert"
                  aria-live="polite"
                  className="rounded-xl border border-red-200 bg-red-50/70 shadow-none"
                >
                  <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 h-4 w-4 text-red-700" />
                      <div>
                        <p className="text-sm font-semibold text-red-800">Unable to load events</p>
                        <p className="text-sm text-red-700">{errorMessage}</p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      className="h-9 rounded-full border-red-200 bg-white text-red-700 hover:bg-red-50"
                      onClick={() => void invalidateEvents()}
                      disabled={isRetrying}
                    >
                      {isRetrying ? 'Retrying...' : 'Retry'}
                    </Button>
                  </CardContent>
                </Card>
              ) : null}

              <Card ref={feedRef} className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-3">
                    <CardTitle className="text-[18px] font-semibold text-slate-900">
                      {activeTab === 'upcoming' ? 'Upcoming events' : 'Past events'}
                    </CardTitle>
                    <span className="text-sm text-slate-500">{filteredEvents.length} results</span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 pt-0">
                  {isLoading ? (
                    <>
                      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                        <CardContent className="h-28 animate-pulse rounded-xl bg-slate-100" />
                      </Card>
                      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                        <CardContent className="h-28 animate-pulse rounded-xl bg-slate-100" />
                      </Card>
                      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                        <CardContent className="h-28 animate-pulse rounded-xl bg-slate-100" />
                      </Card>
                    </>
                  ) : !hasEventsForTab && !hasAppliedFilters ? (
                    <Card className="rounded-xl border border-dashed border-[#CBD5E1] bg-white shadow-none">
                      <CardContent className="space-y-3 p-6 text-center">
                        <Sparkles className="mx-auto h-5 w-5 text-slate-400" />
                        <div>
                          <p className="text-base font-semibold text-slate-900">
                            {activeTab === 'upcoming'
                              ? 'No upcoming events right now'
                              : 'No past events yet'}
                          </p>
                          <p className="mt-1 text-sm text-slate-500">
                            {activeTab === 'upcoming'
                              ? 'Browse again soon for new events.'
                              : 'Completed events will appear here.'}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          className="h-10 rounded-full border-primary-200 text-primary-800 hover:bg-primary-50"
                          onClick={() => setActiveTab('upcoming')}
                        >
                          Browse upcoming events
                        </Button>
                      </CardContent>
                    </Card>
                  ) : filteredEvents.length === 0 ? (
                    <EmptyState
                      title="No results for this filter"
                      description="Try a different search or reset filters."
                      action={
                        <Button
                          type="button"
                          variant="outline"
                          className="rounded-full border-primary-200 text-primary-800 hover:bg-primary-50"
                          onClick={clearFilters}
                        >
                          Clear filters
                        </Button>
                      }
                    />
                  ) : (
                    filteredEvents.map((event) => {
                      const badge = formatDateBadge(event.start_at);
                      const isSaved = savedEventIds.includes(event.id);
                      const registerable = isEventRegisterable(event);
                      return (
                        <Card
                          key={event.id}
                          className="rounded-xl border border-[#E5E7EB] shadow-none transition-shadow hover:shadow-[0_6px_20px_rgba(15,23,42,0.06)]"
                        >
                          <CardContent className="p-5">
                            <div className="flex gap-4">
                              <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl border border-[#E5E7EB] bg-slate-50">
                                <span className="text-[10px] font-semibold text-slate-500">
                                  {badge.month}
                                </span>
                                <span className="text-lg font-semibold text-slate-900">{badge.day}</span>
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <button
                                      type="button"
                                      onClick={() => openDetails(event.id)}
                                      className="truncate text-left text-base font-semibold text-primary-800 hover:underline"
                                    >
                                      {event.title}
                                    </button>
                                    <p className="mt-1 text-sm text-slate-600">{formatHost(event)}</p>
                                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
                                      <span className="inline-flex items-center gap-1">
                                        <Clock3 className="h-4 w-4 text-slate-400" />
                                        {formatDateTimeRange(event.start_at, event.end_at)}
                                      </span>
                                      <span className="inline-flex items-center gap-1">
                                        <MapPin className="h-4 w-4 text-slate-400" />
                                        {event.location || 'Location to be announced'}
                                      </span>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2">
                                    {event.is_registered ? (
                                      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
                                        Registered
                                      </span>
                                    ) : (
                                      <Button
                                        type="button"
                                        className="h-9 rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900"
                                        onClick={() => void handleRegister(event.id)}
                                        disabled={isUpdatingEventId === event.id || !registerable}
                                      >
                                        {isUpdatingEventId === event.id
                                          ? 'Registering...'
                                          : registerable
                                            ? 'Register'
                                            : 'Unavailable'}
                                      </Button>
                                    )}

                                    <Button
                                      type="button"
                                      variant="outline"
                                      className="h-9 rounded-full border-[#E5E7EB] px-4"
                                      onClick={() => openDetails(event.id)}
                                    >
                                      Details
                                    </Button>

                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      aria-label={isSaved ? 'Unsave event' : 'Save event'}
                                      title={isSaved ? 'Unsave event' : 'Save event'}
                                      className={cn(
                                        'h-9 w-9 rounded-full border border-[#E5E7EB] bg-white',
                                        isSaved && 'border-primary-200 bg-primary-50 text-primary-800'
                                      )}
                                      onClick={() => toggleSavedEvent(event.id)}
                                    >
                                      <Bookmark className={cn('h-4 w-4', isSaved && 'fill-current')} />
                                    </Button>
                                  </div>
                                </div>

                                <p className="mt-3 text-sm text-slate-600">
                                  {event.description
                                    ? truncateText(event.description)
                                    : 'No event description provided.'}
                                </p>

                                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                                  <span className="rounded-full border border-[#E5E7EB] bg-slate-50 px-2 py-0.5 text-slate-600">
                                    {statusLabel(event.status)}
                                  </span>
                                  <span className="text-slate-500">
                                    {event.registration_count} registered
                                  </span>
                                  {event.spots_remaining !== null ? (
                                    <>
                                      <span className="text-slate-300">|</span>
                                      <span className="text-slate-500">
                                        {event.spots_remaining} spots left
                                      </span>
                                    </>
                                  ) : null}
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

              <div className="space-y-4 xl:hidden">
                {renderRightRailContent(mobileRegistrationsRef)}
              </div>
            </main>

            <aside className="hidden xl:block">
              <div className="sticky top-20 space-y-4">
                {renderRightRailContent(desktopRegistrationsRef)}
              </div>
            </aside>
          </div>
        </div>
      </div>

      {isLeftRailOpen ? (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 xl:hidden"
          role="presentation"
          onClick={() => setIsLeftRailOpen(false)}
        />
      ) : null}
      <aside
        aria-label="Events navigation"
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-[320px] max-w-[88vw] overflow-y-auto border-r border-[#E5E7EB] bg-white p-4 transition-transform xl:hidden',
          isLeftRailOpen
            ? 'pointer-events-auto translate-x-0'
            : 'pointer-events-none -translate-x-full'
        )}
      >
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-semibold text-slate-900">Events navigation</p>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Close events navigation"
            onClick={() => setIsLeftRailOpen(false)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
        {leftRail}
      </aside>

      {isDetailsOpen ? (
        <div
          className="fixed inset-0 z-[70] bg-slate-900/40"
          role="presentation"
          onClick={() => setIsDetailsOpen(false)}
        />
      ) : null}
      <aside
        aria-label="Event details"
        className={cn(
          'fixed inset-y-0 right-0 z-[75] w-full max-w-[560px] overflow-y-auto border-l border-[#E5E7EB] bg-white p-5 transition-transform',
          isDetailsOpen
            ? 'pointer-events-auto translate-x-0'
            : 'pointer-events-none translate-x-full'
        )}
      >
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Event details</h2>
            <p className="mt-1 text-sm text-slate-500">
              Review event information and registration status.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Close event details"
            onClick={() => setIsDetailsOpen(false)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {selectedEvent ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#E5E7EB] bg-slate-50 p-4">
              <p className="text-lg font-semibold text-slate-900">{selectedEvent.title}</p>
              <p className="mt-1 text-sm text-slate-600">{formatHost(selectedEvent)}</p>
              <p className="mt-2 inline-flex items-center gap-1 text-sm text-slate-600">
                <Clock3 className="h-4 w-4 text-slate-400" />
                {formatDateTimeRange(selectedEvent.start_at, selectedEvent.end_at)}
              </p>
              <p className="mt-1 inline-flex items-center gap-1 text-sm text-slate-600">
                <MapPin className="h-4 w-4 text-slate-400" />
                {selectedEvent.location || 'Location to be announced'}
              </p>
            </div>

            <p className="text-sm text-slate-600">
              {selectedEvent.description || 'No event description provided.'}
            </p>

            <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 text-sm text-slate-600">
              <p>
                Registered:{' '}
                <span className="font-semibold text-slate-900">{selectedEvent.registration_count}</span>
              </p>
              {selectedEvent.spots_remaining !== null ? (
                <p className="mt-1">
                  Spots remaining:{' '}
                  <span className="font-semibold text-slate-900">{selectedEvent.spots_remaining}</span>
                </p>
              ) : null}
              <p className="mt-1">
                Status: <span className="font-semibold text-slate-900">{statusLabel(selectedEvent.status)}</span>
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {selectedEvent.is_registered ? (
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 rounded-full border-[#E5E7EB]"
                  onClick={() => void handleCancel(selectedEvent.id)}
                  disabled={isUpdatingEventId === selectedEvent.id}
                >
                  {isUpdatingEventId === selectedEvent.id ? 'Updating...' : 'Cancel registration'}
                </Button>
              ) : (
                <Button
                  type="button"
                  className="h-10 rounded-full bg-primary-800 px-5 text-white hover:bg-primary-900"
                  onClick={() => void handleRegister(selectedEvent.id)}
                  disabled={isUpdatingEventId === selectedEvent.id || !isEventRegisterable(selectedEvent)}
                >
                  {isUpdatingEventId === selectedEvent.id ? 'Registering...' : 'Register'}
                </Button>
              )}
              {canManageContent ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 rounded-full border-[#E5E7EB]"
                    onClick={() => openEditComposer(selectedEvent)}
                  >
                    <PencilLine className="mr-2 h-4 w-4" />
                    Edit event
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 rounded-full border-red-200 text-red-700 hover:bg-red-50"
                    onClick={() => void deleteEvent(selectedEvent.id)}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete
                  </Button>
                </>
              ) : null}
            </div>
          </div>
        ) : (
          <p className="text-sm text-slate-500">Select an event to view details.</p>
        )}
      </aside>

      {isComposerOpen ? (
        <div
          className="fixed inset-0 z-[80] bg-slate-900/40"
          role="presentation"
          onClick={() => setIsComposerOpen(false)}
        />
      ) : null}
      <aside
        aria-label={composerMode === 'create' ? 'Create event' : 'Edit event'}
        className={cn(
          'fixed inset-y-0 right-0 z-[85] w-full max-w-[560px] overflow-y-auto border-l border-[#E5E7EB] bg-white p-5 transition-transform',
          isComposerOpen
            ? 'pointer-events-auto translate-x-0'
            : 'pointer-events-none translate-x-full'
        )}
      >
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {composerMode === 'create' ? 'Create event' : 'Edit event'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {composerMode === 'create'
                ? 'Share key details so alumni can register quickly.'
                : 'Update event details and publish changes.'}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Close event composer"
            onClick={() => setIsComposerOpen(false)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="space-y-3">
          {composerError ? (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {composerError}
            </div>
          ) : null}
          {composerMessage ? (
            <div
              aria-live="polite"
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
            >
              {composerMessage}
            </div>
          ) : null}

          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">Title</label>
            <Input
              value={draft.title}
              onChange={(event) =>
                setDraft((previous) => ({ ...previous, title: event.target.value }))
              }
              placeholder="Event name"
              className="h-10 rounded-xl border-[#E5E7EB]"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">Description</label>
            <textarea
              className="min-h-[110px] w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-sm text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700"
              value={draft.description}
              onChange={(event) =>
                setDraft((previous) => ({ ...previous, description: event.target.value }))
              }
              placeholder="Event details"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">Location</label>
            <Input
              value={draft.location}
              onChange={(event) =>
                setDraft((previous) => ({ ...previous, location: event.target.value }))
              }
              placeholder="AUPP campus or online"
              className="h-10 rounded-xl border-[#E5E7EB]"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Start time</label>
              <Input
                type="datetime-local"
                value={draft.start_at}
                onChange={(event) =>
                  setDraft((previous) => ({ ...previous, start_at: event.target.value }))
                }
                className="h-10 rounded-xl border-[#E5E7EB]"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">End time</label>
              <Input
                type="datetime-local"
                value={draft.end_at}
                onChange={(event) =>
                  setDraft((previous) => ({ ...previous, end_at: event.target.value }))
                }
                className="h-10 rounded-xl border-[#E5E7EB]"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Capacity</label>
              <Input
                type="number"
                value={draft.capacity}
                onChange={(event) =>
                  setDraft((previous) => ({ ...previous, capacity: event.target.value }))
                }
                placeholder="Optional"
                className="no-spinner h-10 rounded-xl border-[#E5E7EB]"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Status</label>
              <select
                value={draft.status}
                onChange={(event) =>
                  setDraft((previous) => ({ ...previous, status: event.target.value }))
                }
                className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-sm text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700"
              >
                <option value="live">Live</option>
                <option value="draft">Draft</option>
                <option value="completed">Completed</option>
                <option value="canceled">Canceled</option>
              </select>
            </div>
          </div>

          <div className="flex gap-2 pt-1">
            <Button
              type="button"
              className="h-10 flex-1 rounded-full bg-primary-800 text-white hover:bg-primary-900"
              onClick={() => void submitComposer()}
              disabled={isSubmittingEvent || isSavingEvent}
            >
              {composerMode === 'create'
                ? isSubmittingEvent
                  ? 'Publishing...'
                  : 'Publish event'
                : isSavingEvent
                  ? 'Saving...'
                  : 'Save changes'}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-10 flex-1 rounded-full border-[#E5E7EB]"
              onClick={() => setIsComposerOpen(false)}
            >
              Close
            </Button>
          </div>
        </div>
      </aside>
    </AppShell>
  );
}
