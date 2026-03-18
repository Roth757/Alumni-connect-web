'use client';

import React, { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Image from 'next/image';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { isAxiosError } from 'axios';
import type { JSONContent } from '@tiptap/react';
import { useQueryClient } from '@tanstack/react-query';
import {
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  MapPin,
  PencilLine,
  Plus,
  Search,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { EventsDiscountsQuickLinksCard } from '@/components/events-discounts/quick-links-card';
import { RichTextContent } from '@/components/rich-text/rich-text-content';
import { RichTextInput } from '@/components/rich-text/rich-text-input';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { extractTextFromTiptap } from '@/lib/article';
import api from '@/lib/api';
import {
  createEvent,
  deleteEvent,
  EVENTS_QUERY_KEY,
  type EventCategory,
  type EventItem,
  type EventStatus,
  type EventTimeframe,
  updateEvent,
  useEvents,
} from '@/lib/hooks/use-api';
import { useProfileMe } from '@/lib/hooks/use-profile-me';
import { getAvatarSrc } from '@/lib/identity';
import { hasRichTextContent, richTextFromPlainText } from '@/lib/rich-text';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 6;

type CategoryFilter = 'all' | EventCategory;
type StatusFilter = 'all' | EventStatus;
type ComposerMode = 'create' | 'edit';

type EventDraft = {
  title: string;
  descriptionRich: JSONContent;
  location: string;
  startAt: string;
  endAt: string;
  category: EventCategory;
  capacity: string;
  registrationFee: string;
  registrationCurrency: string;
  status: EventStatus;
};

const CATEGORY_OPTIONS: Array<{ value: CategoryFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'general', label: 'General' },
  { value: 'reunion', label: 'Reunion' },
  { value: 'networking', label: 'Networking' },
  { value: 'workshop', label: 'Workshop' },
  { value: 'social', label: 'Social' },
];

const STATUS_OPTIONS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'All statuses' },
  { value: 'live', label: 'Live' },
  { value: 'draft', label: 'Draft' },
  { value: 'completed', label: 'Completed' },
  { value: 'canceled', label: 'Canceled' },
];

const CATEGORY_LABELS: Record<EventCategory, string> = {
  general: 'General',
  reunion: 'Reunion',
  networking: 'Networking',
  workshop: 'Workshop',
  social: 'Social',
};

const ROLE_LABELS: Record<string, string> = {
  admin: 'Admin',
  moderator: 'Moderator',
  staff: 'Faculty/Staff',
};

const initialDraft: EventDraft = {
  title: '',
  descriptionRich: richTextFromPlainText(''),
  location: '',
  startAt: '',
  endAt: '',
  category: 'general',
  capacity: '',
  registrationFee: '0',
  registrationCurrency: 'USD',
  status: 'live',
};

const parseTimeframe = (value: string | null): EventTimeframe =>
  value === 'past' ? 'past' : 'upcoming';

const parseCategory = (value: string | null): CategoryFilter => {
  if (!value) return 'all';
  if (['general', 'reunion', 'networking', 'workshop', 'social'].includes(value)) {
    return value as EventCategory;
  }
  return 'all';
};

const parseStatus = (value: string | null): StatusFilter => {
  if (!value) return 'all';
  if (['draft', 'live', 'completed', 'canceled'].includes(value)) {
    return value as EventStatus;
  }
  return 'all';
};

const parsePage = (value: string | null): number => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return Math.floor(parsed);
};

const parseRegistered = (value: string | null): boolean => {
  if (!value) return false;
  return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
};

const toLabel = (value?: string | null) => {
  if (!value) return '';
  return value
    .replaceAll('_', ' ')
    .split(' ')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
};

const toDateTimeLocal = (value?: string | null) => {
  if (!value) return '';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';
  const pad = (num: number) => String(num).padStart(2, '0');
  return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}T${pad(
    parsed.getHours()
  )}:${pad(parsed.getMinutes())}`;
};

const formatDateTime = (value?: string | null) => {
  if (!value) return 'Time not available';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return 'Time not available';
  return parsed.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

const formatDateTimeRange = (startAt: string, endAt?: string | null) => {
  const start = formatDateTime(startAt);
  if (!endAt) return start;
  const end = formatDateTime(endAt);
  if (end === 'Time not available') return start;
  return `${start} - ${end}`;
};

const formatFee = (event: EventItem) => {
  const amount = Number(event.registration_fee || 0);
  if (!Number.isFinite(amount) || amount <= 0) {
    return 'Free';
  }
  const currency = (event.registration_currency || 'USD').toUpperCase();
  return `${currency} ${amount.toFixed(2)}`;
};

const isPastEvent = (event: EventItem) => {
  const timestamp = Date.parse(event.start_at);
  if (!Number.isFinite(timestamp)) return false;
  return timestamp < Date.now();
};

const canRegisterForEvent = (event: EventItem) => {
  if (event.status !== 'live') return false;
  if (isPastEvent(event)) return false;
  if (event.spots_remaining === null) return true;
  return event.spots_remaining > 0;
};

const roleCanManageEvents = (role?: string | null) =>
  ['staff', 'admin', 'moderator'].includes(role || '');

const statusBadgeClass = (status: EventStatus) => {
  if (status === 'live') return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  if (status === 'draft') return 'border-slate-200 bg-slate-100 text-slate-700';
  if (status === 'completed') return 'border-blue-200 bg-blue-50 text-blue-700';
  return 'border-rose-200 bg-rose-50 text-rose-700';
};

const getOrganizerLabel = (event: EventItem) => {
  const organizer = event.created_by_detail?.user;
  if (!organizer) return 'Alumni Connect';
  const fullName = `${organizer.first_name} ${organizer.last_name}`.trim();
  return fullName || organizer.username || 'Alumni Connect';
};

const normalizePayloadError = (error: unknown, fallback: string) => {
  if (!isAxiosError(error)) return fallback;
  const payload = error.response?.data as
    | { detail?: unknown; error?: unknown; [key: string]: unknown }
    | undefined;
  if (typeof payload?.detail === 'string' && payload.detail.trim()) {
    return payload.detail;
  }
  if (typeof payload?.error === 'string' && payload.error.trim()) {
    return payload.error;
  }
  const entries = payload ? Object.entries(payload) : [];
  const [firstKey, firstValue] = entries[0] || [];
  if (typeof firstValue === 'string') {
    return firstKey ? `${firstKey}: ${firstValue}` : firstValue;
  }
  if (Array.isArray(firstValue) && firstValue.length > 0) {
    return firstKey ? `${firstKey}: ${String(firstValue[0])}` : String(firstValue[0]);
  }
  return fallback;
};

export default function EventsPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { data: profileMe } = useProfileMe();
  const eventsRef = useRef<HTMLDivElement | null>(null);

  const [activeTab, setActiveTab] = useState<EventTimeframe>(
    parseTimeframe(searchParams.get('tab'))
  );
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>(
    parseCategory(searchParams.get('category'))
  );
  const [activeStatus, setActiveStatus] = useState<StatusFilter>(
    parseStatus(searchParams.get('status'))
  );
  const [searchQuery, setSearchQuery] = useState((searchParams.get('q') || '').trim());
  const [registeredOnly, setRegisteredOnly] = useState(
    parseRegistered(searchParams.get('registered'))
  );
  const [currentPage, setCurrentPage] = useState(parsePage(searchParams.get('page')));
  const [draftCategory, setDraftCategory] = useState<CategoryFilter>(
    parseCategory(searchParams.get('category'))
  );
  const [draftStatus, setDraftStatus] = useState<StatusFilter>(
    parseStatus(searchParams.get('status'))
  );
  const [draftSearchQuery, setDraftSearchQuery] = useState((searchParams.get('q') || '').trim());
  const [draftRegisteredOnly, setDraftRegisteredOnly] = useState(
    parseRegistered(searchParams.get('registered'))
  );

  const [selectedEventId, setSelectedEventId] = useState<number | null>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);

  const [composerMode, setComposerMode] = useState<ComposerMode>('create');
  const [editingEventId, setEditingEventId] = useState<number | null>(null);
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [draft, setDraft] = useState<EventDraft>(initialDraft);
  const [composerError, setComposerError] = useState('');
  const [composerSuccess, setComposerSuccess] = useState('');

  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');
  const [isSubmittingComposer, setIsSubmittingComposer] = useState(false);
  const [isDeletingEventId, setIsDeletingEventId] = useState<number | null>(null);
  const [isUpdatingEventId, setIsUpdatingEventId] = useState<number | null>(null);

  const viewerRole = profileMe?.profile?.role || '';
  const canManageContent = roleCanManageEvents(viewerRole);
  const isLoggedIn = Boolean(profileMe?.profile?.id);
  const viewerName = useMemo(() => {
    const firstName = profileMe?.user?.first_name || '';
    const lastName = profileMe?.user?.last_name || '';
    const fullName = `${firstName} ${lastName}`.trim();
    return fullName || profileMe?.user?.username || 'Alumni member';
  }, [profileMe]);
  const viewerHeadline =
    profileMe?.profile?.current_occupation || toLabel(viewerRole) || 'Alumni member';
  const viewerLocation = profileMe?.profile?.location || 'Location not set';
  const viewerRoleLabel = ROLE_LABELS[viewerRole] || toLabel(viewerRole) || 'Member';

  useEffect(() => {
    const nextTab = parseTimeframe(searchParams.get('tab'));
    const nextCategory = parseCategory(searchParams.get('category'));
    const nextStatus = parseStatus(searchParams.get('status'));
    const nextQuery = (searchParams.get('q') || '').trim();
    const nextRegistered = parseRegistered(searchParams.get('registered'));
    const nextPage = parsePage(searchParams.get('page'));

    setActiveTab(nextTab);
    setActiveCategory(nextCategory);
    setActiveStatus(nextStatus);
    setSearchQuery(nextQuery);
    setRegisteredOnly(nextRegistered);
    setCurrentPage(nextPage);
    setDraftCategory(nextCategory);
    setDraftStatus(nextStatus);
    setDraftSearchQuery(nextQuery);
    setDraftRegisteredOnly(nextRegistered);
  }, [searchParams]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (activeTab !== 'upcoming') params.set('tab', activeTab);
    if (activeCategory !== 'all') params.set('category', activeCategory);
    if (activeStatus !== 'all') params.set('status', activeStatus);
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    if (registeredOnly) params.set('registered', '1');
    if (currentPage > 1) params.set('page', String(currentPage));

    const nextQuery = params.toString();
    const currentQuery = searchParams.toString();
    if (nextQuery === currentQuery) {
      return;
    }

    const href = nextQuery ? `${pathname}?${nextQuery}` : pathname;
    router.replace(href, { scroll: false });
  }, [
    activeCategory,
    activeStatus,
    activeTab,
    currentPage,
    pathname,
    registeredOnly,
    router,
    searchParams,
    searchQuery,
  ]);

  const eventFilters = useMemo(
    () => ({
      timeframe: activeTab,
      category: activeCategory === 'all' ? undefined : activeCategory,
      status: activeStatus === 'all' ? undefined : activeStatus,
      q: searchQuery.trim() || undefined,
      registered: registeredOnly || undefined,
    }),
    [activeCategory, activeStatus, activeTab, registeredOnly, searchQuery]
  );

  const {
    data: filteredEvents = [],
    isLoading,
    error,
    isFetching,
  } = useEvents(eventFilters);
  const { data: allEvents = [] } = useEvents({}, true);

  const selectedEvent = useMemo(
    () => allEvents.find((event) => event.id === selectedEventId) || null,
    [allEvents, selectedEventId]
  );

  useEffect(() => {
    if (!selectedEventId) return;
    if (allEvents.some((event) => event.id === selectedEventId)) return;
    setSelectedEventId(null);
    setIsDetailsOpen(false);
  }, [allEvents, selectedEventId]);

  const upcomingCount = useMemo(
    () => allEvents.filter((event) => !isPastEvent(event)).length,
    [allEvents]
  );
  const pastCount = useMemo(
    () => allEvents.filter((event) => isPastEvent(event)).length,
    [allEvents]
  );
  const registeredCount = useMemo(
    () => allEvents.filter((event) => event.is_registered).length,
    [allEvents]
  );
  const openRegistrationCount = useMemo(
    () => allEvents.filter((event) => canRegisterForEvent(event)).length,
    [allEvents]
  );
  const hasActiveFilters = Boolean(
    activeTab !== 'upcoming' ||
      activeCategory !== 'all' ||
      activeStatus !== 'all' ||
      searchQuery.trim() ||
      registeredOnly
  );
  const activeFilterChips = useMemo(
    () =>
      [
        activeTab === 'past' ? { key: 'tab', label: 'Timeframe', value: 'Past' } : null,
        activeCategory !== 'all'
          ? {
              key: 'category',
              label: 'Category',
              value: CATEGORY_LABELS[activeCategory as EventCategory] || activeCategory,
            }
          : null,
        activeStatus !== 'all'
          ? { key: 'status', label: 'Status', value: toLabel(activeStatus) || activeStatus }
          : null,
        searchQuery.trim() ? { key: 'q', label: 'Search', value: searchQuery.trim() } : null,
        registeredOnly ? { key: 'registered', label: 'Audience', value: 'Registered only' } : null,
      ].filter(
        (
          chip
        ): chip is {
          key: string;
          label: string;
          value: string;
        } => Boolean(chip?.value)
      ),
    [activeCategory, activeStatus, activeTab, registeredOnly, searchQuery]
  );

  const totalPages = useMemo(
    () => Math.max(1, Math.ceil(filteredEvents.length / PAGE_SIZE)),
    [filteredEvents.length]
  );

  useEffect(() => {
    if (currentPage <= totalPages) return;
    setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const pageStart = (currentPage - 1) * PAGE_SIZE;
  const pagedEvents = useMemo(
    () => filteredEvents.slice(pageStart, pageStart + PAGE_SIZE),
    [filteredEvents, pageStart]
  );

  const updateEventCache = (eventId: number, isRegistered: boolean) => {
    queryClient.setQueriesData<EventItem[]>({ queryKey: EVENTS_QUERY_KEY }, (previous) => {
      if (!Array.isArray(previous)) {
        return previous;
      }
      return previous.map((event) => {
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
      });
    });
  };

  const handleRegister = async (eventId: number) => {
    setActionError('');
    setActionSuccess('');
    setIsUpdatingEventId(eventId);
    try {
      const response = await api.post('/event-registrations/', { event: eventId });
      const registrationId = Number(response.data?.id || 0);
      const confirmationCode = response.data?.confirmation_code as string | undefined;

      updateEventCache(eventId, true);
      setActionSuccess(
        confirmationCode
          ? `Registration confirmed. Confirmation code: ${confirmationCode}`
          : 'Registration confirmed.'
      );

      if (registrationId > 0) {
        router.push(`/events/registrations/${registrationId}/confirmation`);
      }
    } catch (nextError) {
      setActionError(normalizePayloadError(nextError, 'Unable to register for this event.'));
    } finally {
      setIsUpdatingEventId(null);
    }
  };

  const handleViewConfirmation = async (eventId: number) => {
    setActionError('');
    setActionSuccess('');
    setIsUpdatingEventId(eventId);
    try {
      const response = await api.get('/event-registrations/', { params: { event: eventId } });
      const registrations = Array.isArray(response.data)
        ? (response.data as Array<{ id?: number; status?: string }>)
        : [];
      const registration =
        registrations.find((item) => item.status !== 'canceled') || registrations[0];
      const registrationId = Number(registration?.id || 0);

      if (!registrationId) {
        setActionError('No active registration found for this event.');
        return;
      }

      router.push(`/events/registrations/${registrationId}/confirmation`);
    } catch (nextError) {
      setActionError(normalizePayloadError(nextError, 'Unable to load event confirmation.'));
    } finally {
      setIsUpdatingEventId(null);
    }
  };

  const handleCancelRegistration = async (eventId: number) => {
    setActionError('');
    setActionSuccess('');
    setIsUpdatingEventId(eventId);
    try {
      const response = await api.get('/event-registrations/', { params: { event: eventId } });
      const registration = response.data?.[0];
      if (registration?.id) {
        await api.patch(`/event-registrations/${registration.id}/`, { status: 'canceled' });
      }
      updateEventCache(eventId, false);
      setActionSuccess('Registration canceled.');
    } catch (nextError) {
      setActionError(normalizePayloadError(nextError, 'Unable to update registration.'));
    } finally {
      setIsUpdatingEventId(null);
    }
  };

  const openComposerCreate = () => {
    setComposerMode('create');
    setEditingEventId(null);
    setDraft(initialDraft);
    setComposerError('');
    setComposerSuccess('');
    setIsComposerOpen(true);
  };

  const openComposerEdit = (event: EventItem) => {
    setComposerMode('edit');
    setEditingEventId(event.id);
    setDraft({
      title: event.title,
      descriptionRich: (event.description_rich as JSONContent) || richTextFromPlainText(event.description),
      location: event.location || '',
      startAt: toDateTimeLocal(event.start_at),
      endAt: toDateTimeLocal(event.end_at),
      category: event.category,
      capacity: event.capacity === null ? '' : String(event.capacity),
      registrationFee: String(event.registration_fee || 0),
      registrationCurrency: (event.registration_currency || 'USD').toUpperCase(),
      status: event.status,
    });
    setComposerError('');
    setComposerSuccess('');
    setIsComposerOpen(true);
  };

  const validateDraft = () => {
    const title = draft.title.trim();
    const startAt = draft.startAt.trim();
    if (!title) return 'Title is required.';
    if (!startAt) return 'Start time is required.';
    if (!hasRichTextContent(draft.descriptionRich)) {
      return 'Description is required.';
    }

    const startTs = Date.parse(startAt);
    if (!Number.isFinite(startTs)) {
      return 'Start time is invalid.';
    }

    if (draft.endAt.trim()) {
      const endTs = Date.parse(draft.endAt);
      if (!Number.isFinite(endTs)) {
        return 'End time is invalid.';
      }
      if (endTs < startTs) {
        return 'End time must be after the start time.';
      }
    }

    if (draft.capacity.trim()) {
      const capacity = Number(draft.capacity);
      if (!Number.isFinite(capacity) || capacity < 0 || !Number.isInteger(capacity)) {
        return 'Capacity must be a whole number greater than or equal to 0.';
      }
    }

    const fee = Number(draft.registrationFee || 0);
    if (!Number.isFinite(fee) || fee < 0) {
      return 'Registration fee must be 0 or greater.';
    }

    const currency = draft.registrationCurrency.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(currency)) {
      return 'Currency must be a 3-letter code (for example USD).';
    }

    return '';
  };

  const persistEvent = async () => {
    const validationMessage = validateDraft();
    setComposerError('');
    setComposerSuccess('');
    if (validationMessage) {
      setComposerError(validationMessage);
      return;
    }

    const description = extractTextFromTiptap(draft.descriptionRich).trim();
    const payload = {
      title: draft.title.trim(),
      description,
      description_rich: hasRichTextContent(draft.descriptionRich)
        ? draft.descriptionRich
        : richTextFromPlainText(description),
      location: draft.location.trim(),
      start_at: new Date(draft.startAt).toISOString(),
      end_at: draft.endAt.trim() ? new Date(draft.endAt).toISOString() : null,
      category: draft.category,
      capacity: draft.capacity.trim() ? Number(draft.capacity) : null,
      registration_fee: Number(draft.registrationFee || 0).toFixed(2),
      registration_currency: draft.registrationCurrency.trim().toUpperCase(),
      status: draft.status,
    };

    setIsSubmittingComposer(true);
    try {
      if (composerMode === 'create') {
        await createEvent(payload);
        setComposerSuccess('Event created successfully.');
        setDraft(initialDraft);
      } else if (editingEventId) {
        await updateEvent(editingEventId, payload);
        setComposerSuccess('Event updated successfully.');
      }
      await queryClient.invalidateQueries({ queryKey: EVENTS_QUERY_KEY });
      setCurrentPage(1);
    } catch (nextError) {
      setComposerError(normalizePayloadError(nextError, 'Unable to save this event.'));
    } finally {
      setIsSubmittingComposer(false);
    }
  };

  const removeEvent = async (eventId: number) => {
    if (typeof window !== 'undefined') {
      const shouldDelete = window.confirm('Delete this event? This action cannot be undone.');
      if (!shouldDelete) return;
    }

    setComposerError('');
    setComposerSuccess('');
    setIsDeletingEventId(eventId);
    try {
      await deleteEvent(eventId);
      setComposerSuccess('Event deleted successfully.');
      await queryClient.invalidateQueries({ queryKey: EVENTS_QUERY_KEY });
      if (selectedEventId === eventId) {
        setSelectedEventId(null);
        setIsDetailsOpen(false);
      }
      if (editingEventId === eventId) {
        setEditingEventId(null);
        setComposerMode('create');
        setDraft(initialDraft);
      }
    } catch (nextError) {
      setComposerError(normalizePayloadError(nextError, 'Unable to delete this event.'));
    } finally {
      setIsDeletingEventId(null);
    }
  };

  const setTimeframe = (nextTab: EventTimeframe) => {
    setActiveTab(nextTab);
    setCurrentPage(1);
  };

  const handleFilterSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setActiveCategory(draftCategory);
    setActiveStatus(draftStatus);
    setSearchQuery(draftSearchQuery.trim());
    setRegisteredOnly(draftRegisteredOnly);
    setCurrentPage(1);
  };

  const clearFilters = () => {
    setActiveTab('upcoming');
    setActiveCategory('all');
    setActiveStatus('all');
    setSearchQuery('');
    setRegisteredOnly(false);
    setCurrentPage(1);

    setDraftCategory('all');
    setDraftStatus('all');
    setDraftSearchQuery('');
    setDraftRegisteredOnly(false);
  };

  const showRegisteredEvents = () => {
    setDraftRegisteredOnly(true);
    setRegisteredOnly(true);
    setCurrentPage(1);
  };

  const filterControlClass =
    'h-11 w-full rounded-xl border border-[#D1D5DB] bg-white px-3.5 text-sm text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.04)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700 focus-visible:ring-offset-1';
  const filterLabelClass =
    'mb-1.5 block text-xs font-semibold uppercase tracking-[0.02em] text-slate-500';

  const leftRail = (
    <div className="space-y-4">
      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardContent className="p-5">
          <div className="flex items-center gap-3">
            <Image
              src={getAvatarSrc(
                profileMe?.profile?.profile_picture_url || null,
                profileMe?.profile?.avatar_version ?? null
              )}
              alt={`${viewerName} profile`}
              width={48}
              height={48}
              className="h-12 w-12 rounded-full border border-[#E5E7EB] object-cover"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">{viewerName}</p>
              <p className="truncate text-xs text-slate-500">{viewerHeadline}</p>
              <p className="truncate text-xs text-slate-500">{viewerLocation}</p>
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
            onClick={() => eventsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-100"
          >
            <span className="inline-flex items-center gap-2">
              <Search className="h-4 w-4 text-slate-500" />
              Browse events
            </span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
              {filteredEvents.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTimeframe('upcoming')}
            className={cn(
              'flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors',
              activeTab === 'upcoming'
                ? 'bg-primary-50 text-primary-800'
                : 'text-slate-700 hover:bg-slate-100'
            )}
          >
            <span className="inline-flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-slate-500" />
              Upcoming
            </span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
              {upcomingCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTimeframe('past')}
            className={cn(
              'flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors',
              activeTab === 'past'
                ? 'bg-primary-50 text-primary-800'
                : 'text-slate-700 hover:bg-slate-100'
            )}
          >
            <span className="inline-flex items-center gap-2">
              <Clock3 className="h-4 w-4 text-slate-500" />
              Past events
            </span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
              {pastCount}
            </span>
          </button>

          {isLoggedIn ? (
            <button
              type="button"
              onClick={showRegisteredEvents}
              className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-100"
            >
              <span className="inline-flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-slate-500" />
                My registrations
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </button>
          ) : null}

          {canManageContent ? (
            <button
              type="button"
              onClick={openComposerCreate}
              className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-100"
            >
              <span className="inline-flex items-center gap-2">
                <Plus className="h-4 w-4 text-slate-500" />
                Create event
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </button>
          ) : null}
        </CardContent>
      </Card>

      <EventsDiscountsQuickLinksCard role={viewerRole || null} />

      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">Event tips</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pt-0 text-sm text-slate-600">
          <p>Review the event timeline before registering.</p>
          <p>Use the details panel for venue and capacity updates.</p>
          <p>Hosts can keep status current to avoid confusion.</p>
        </CardContent>
      </Card>
    </div>
  );

  const rightRailContent = (
    <>
      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">Events summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pt-0 text-sm text-slate-600">
          <div className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2">
            <span>Upcoming events</span>
            <span className="font-semibold text-slate-900">{upcomingCount}</span>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2">
            <span>Past events</span>
            <span className="font-semibold text-slate-900">{pastCount}</span>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2">
            <span>Open registration</span>
            <span className="font-semibold text-slate-900">{openRegistrationCount}</span>
          </div>
          {isLoggedIn ? (
            <div className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2">
              <span>Your registrations</span>
              <span className="font-semibold text-slate-900">{registeredCount}</span>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">Hosting tips</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pt-0 text-sm text-slate-600">
          <p>Publish complete location details early.</p>
          <p>Keep attendee capacity and status updated.</p>
          <p>Share event edits promptly with registrants.</p>
        </CardContent>
      </Card>

      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">Access</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 pt-0 text-sm text-slate-600">
          <p>
            Signed in as <span className="font-semibold text-slate-900">{viewerRoleLabel}</span>
          </p>
          <button
            type="button"
            onClick={showRegisteredEvents}
            className="inline-flex w-full items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-50"
          >
            <span className="inline-flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-slate-500" />
              My registrations
            </span>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </button>
          {canManageContent ? (
            <button
              type="button"
              onClick={openComposerCreate}
              className="inline-flex w-full items-center justify-between rounded-lg border border-primary-200 bg-primary-50 px-3 py-2 text-left text-sm font-medium text-primary-800 transition-colors hover:bg-primary-100"
            >
              <span className="inline-flex items-center gap-2">
                <UserRound className="h-4 w-4" />
                Create or manage events
              </span>
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <p>Event creation tools are available to staff, admins, and moderators.</p>
          )}
        </CardContent>
      </Card>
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
              <div className="xl:hidden">{leftRail}</div>

              <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardContent className="space-y-6 p-5 sm:p-6">
                  <div className="space-y-2">
                    <h1 className="text-[20px] font-semibold text-slate-900">Events</h1>
                    <p className="text-sm text-slate-500">
                      Discover alumni events, register early, and keep track of upcoming sessions.
                    </p>
                  </div>

                  <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
                    {canManageContent ? (
                      <Button
                        type="button"
                        className="h-10 w-full rounded-xl bg-primary-800 px-4 text-white hover:bg-primary-900 sm:w-auto"
                        onClick={openComposerCreate}
                      >
                        <Plus className="mr-2 h-4 w-4" />
                        Create event
                      </Button>
                    ) : null}
                    {isLoggedIn ? (
                      <Button
                        type="button"
                        variant="outline"
                        className="h-10 w-full rounded-xl border-[#D1D5DB] px-4 sm:w-auto"
                        onClick={showRegisteredEvents}
                      >
                        <ClipboardCheck className="mr-2 h-4 w-4" />
                        My registrations
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      variant="outline"
                      className="h-10 w-full rounded-xl border-[#D1D5DB] px-4 sm:w-auto"
                      onClick={() => eventsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                    >
                      Browse events
                    </Button>
                  </div>

                  {!canManageContent ? (
                    <p className="text-sm text-slate-500">
                      Only staff, moderators, and admins can create or edit events.
                    </p>
                  ) : null}

                  <div className="space-y-3 border-t border-[#E5E7EB] pt-5">
                    <p className="text-xs font-semibold uppercase tracking-[0.02em] text-slate-500">
                      Timeframe
                    </p>
                    <div className="inline-flex w-full max-w-[360px] rounded-xl bg-slate-100 p-1">
                      <button
                        type="button"
                        onClick={() => setTimeframe('upcoming')}
                        className={cn(
                          'flex-1 rounded-lg px-4 py-2 text-sm font-medium transition-colors',
                          activeTab === 'upcoming'
                            ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                            : 'text-slate-600 hover:text-slate-900'
                        )}
                      >
                        Upcoming ({upcomingCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setTimeframe('past')}
                        className={cn(
                          'flex-1 rounded-lg px-4 py-2 text-sm font-medium transition-colors',
                          activeTab === 'past'
                            ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                            : 'text-slate-600 hover:text-slate-900'
                        )}
                      >
                        Past ({pastCount})
                      </button>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#E5E7EB] bg-slate-50/70 p-4 sm:p-5">
                    <div className="mb-4">
                      <h2 className="text-sm font-semibold text-slate-900">Filters</h2>
                      <p className="mt-1 text-xs text-slate-500">
                        Refine events by keyword, category, status, and registration.
                      </p>
                    </div>

                    <form className="space-y-4" onSubmit={handleFilterSubmit}>
                      <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.95fr)]">
                        <div className="md:col-span-3 xl:col-span-1">
                          <label htmlFor="events-filter-search" className={filterLabelClass}>
                            Search
                          </label>
                          <div className="relative">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <Input
                              id="events-filter-search"
                              value={draftSearchQuery}
                              onChange={(event) => setDraftSearchQuery(event.target.value)}
                              placeholder="Search title, description, or location"
                              className={cn(filterControlClass, 'pl-9 pr-9 placeholder:text-slate-400')}
                            />
                            {draftSearchQuery ? (
                              <button
                                type="button"
                                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
                                onClick={() => setDraftSearchQuery('')}
                                aria-label="Clear search"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            ) : null}
                          </div>
                        </div>

                        <div>
                          <label htmlFor="events-filter-category" className={filterLabelClass}>
                            Category
                          </label>
                          <select
                            id="events-filter-category"
                            value={draftCategory}
                            onChange={(event) => setDraftCategory(event.target.value as CategoryFilter)}
                            className={filterControlClass}
                          >
                            {CATEGORY_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.value === 'all' ? 'All categories' : option.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label htmlFor="events-filter-status" className={filterLabelClass}>
                            Status
                          </label>
                          <select
                            id="events-filter-status"
                            value={draftStatus}
                            onChange={(event) => setDraftStatus(event.target.value as StatusFilter)}
                            className={filterControlClass}
                          >
                            {STATUS_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <span className={filterLabelClass}>Registration</span>
                          <label
                            htmlFor="events-filter-registered"
                            className={cn(filterControlClass, 'inline-flex cursor-pointer items-center gap-2.5')}
                          >
                            <input
                              id="events-filter-registered"
                              type="checkbox"
                              checked={draftRegisteredOnly}
                              onChange={(event) => setDraftRegisteredOnly(event.target.checked)}
                              className="h-4 w-4 rounded border-[#94A3B8] text-primary-700 focus-visible:ring-primary-700"
                            />
                            Registered only
                          </label>
                        </div>
                      </div>

                      <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-end">
                        <Button
                          type="submit"
                          className="h-11 w-full rounded-xl bg-primary-800 px-5 text-sm font-semibold text-white hover:bg-primary-900 sm:w-auto"
                        >
                          Apply filters
                        </Button>

                        <Button
                          type="button"
                          variant="ghost"
                          className="h-11 w-full rounded-xl px-4 text-sm text-slate-700 hover:bg-slate-100 sm:w-auto"
                          onClick={clearFilters}
                        >
                          Clear
                        </Button>
                      </div>
                    </form>
                  </div>

                  {activeFilterChips.length ? (
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="text-slate-500">Active filters:</span>
                      {activeFilterChips.map((chip) => (
                        <span
                          key={`${chip.key}-${chip.value}`}
                          className="rounded-full border border-primary-200 bg-primary-50 px-3 py-1 font-medium text-primary-800"
                        >
                          {chip.label}: {chip.value}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </CardContent>
              </Card>

              {error ? (
                <AlertBanner variant="error" title="Unable to load events">
                  {normalizePayloadError(error, 'Unable to load events.')}
                </AlertBanner>
              ) : null}

              {actionError ? (
                <AlertBanner variant="error" title="Action failed">
                  {actionError}
                </AlertBanner>
              ) : null}
              {actionSuccess ? (
                <AlertBanner variant="success" title="Updated">
                  {actionSuccess}
                </AlertBanner>
              ) : null}

              <Card ref={eventsRef} className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-3">
                    <CardTitle className="text-[18px] font-semibold text-slate-900">
                      {activeTab === 'upcoming' ? 'Upcoming events' : 'Past events'}
                    </CardTitle>
                    <span className="text-sm text-slate-500">
                      {filteredEvents.length} result{filteredEvents.length === 1 ? '' : 's'}
                      {isFetching ? ' • updating...' : ''}
                    </span>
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
                  ) : pagedEvents.length === 0 ? (
                    <Card className="rounded-xl border border-[#E5E7EB] bg-white shadow-none">
                      <CardContent className="p-6">
                        <EmptyState
                          variant="panel"
                          title="No events match this filter"
                          description={
                            hasActiveFilters
                              ? 'Try adjusting the active filters to broaden your results.'
                              : 'Check back soon for newly scheduled alumni events.'
                          }
                          action={
                            hasActiveFilters ? (
                              <Button
                                type="button"
                                variant="outline"
                                className="h-10 rounded-full border-primary-200 text-primary-800 hover:bg-primary-50"
                                onClick={clearFilters}
                              >
                                Reset filters
                              </Button>
                            ) : canManageContent ? (
                              <Button
                                type="button"
                                className="h-10 rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900"
                                onClick={openComposerCreate}
                              >
                                Create event
                              </Button>
                            ) : null
                          }
                        />
                      </CardContent>
                    </Card>
                  ) : (
                    pagedEvents.map((event) => (
                      <Card
                        key={event.id}
                        className="rounded-xl border border-[#E5E7EB] shadow-none transition-shadow hover:shadow-[0_6px_20px_rgba(15,23,42,0.06)]"
                      >
                        <CardContent className="p-5">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0">
                              <h2 className="truncate text-base font-semibold text-slate-900">{event.title}</h2>
                              <p className="mt-1 text-sm font-medium text-slate-700">
                                Hosted by {getOrganizerLabel(event)}
                              </p>
                              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                                <span className="rounded-full border border-[#D1D5DB] px-2 py-1 text-slate-700">
                                  {CATEGORY_LABELS[event.category] || toLabel(event.category)}
                                </span>
                                <span className="rounded-full border border-[#D1D5DB] px-2 py-1 text-slate-700">
                                  {formatFee(event)}
                                </span>
                                <span
                                  className={cn(
                                    'rounded-full border px-2 py-1 font-medium',
                                    statusBadgeClass(event.status)
                                  )}
                                >
                                  {toLabel(event.status)}
                                </span>
                                <span className="inline-flex items-center gap-1 text-slate-500">
                                  <MapPin className="h-3.5 w-3.5" />
                                  {event.location || 'Location to be announced'}
                                </span>
                                <span className="inline-flex items-center gap-1 text-slate-500">
                                  <CalendarDays className="h-3.5 w-3.5" />
                                  {formatDateTimeRange(event.start_at, event.end_at)}
                                </span>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              {event.is_registered ? (
                                <>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    className="h-9 rounded-full border-[#E5E7EB]"
                                    disabled={isUpdatingEventId === event.id}
                                    onClick={() => void handleViewConfirmation(event.id)}
                                  >
                                    Confirmation
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    className="h-9 rounded-full border-[#E5E7EB]"
                                    disabled={isUpdatingEventId === event.id}
                                    onClick={() => void handleCancelRegistration(event.id)}
                                  >
                                    {isUpdatingEventId === event.id ? 'Updating...' : 'Cancel registration'}
                                  </Button>
                                </>
                              ) : (
                                <Button
                                  type="button"
                                  className="h-9 rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900"
                                  disabled={isUpdatingEventId === event.id || !canRegisterForEvent(event)}
                                  onClick={() => void handleRegister(event.id)}
                                >
                                  {isUpdatingEventId === event.id
                                    ? 'Registering...'
                                    : canRegisterForEvent(event)
                                      ? 'Register'
                                      : 'Unavailable'}
                                </Button>
                              )}

                              <Button
                                type="button"
                                variant="outline"
                                className="h-9 rounded-full border-[#E5E7EB]"
                                onClick={() => {
                                  setSelectedEventId(event.id);
                                  setIsDetailsOpen(true);
                                }}
                              >
                                Details
                              </Button>

                              {canManageContent ? (
                                <Button
                                  type="button"
                                  variant="outline"
                                  className="h-9 rounded-full border-[#E5E7EB]"
                                  onClick={() => openComposerEdit(event)}
                                >
                                  <PencilLine className="mr-2 h-4 w-4" />
                                  Edit
                                </Button>
                              ) : null}
                            </div>
                          </div>

                          {event.description_rich ? (
                            <div className="mt-3">
                              <RichTextContent
                                content={event.description_rich as JSONContent}
                                className="border-[#E5E7EB] bg-slate-50"
                              />
                            </div>
                          ) : (
                            <p className="mt-3 whitespace-pre-line text-sm text-slate-600">
                              {event.description || 'No event description provided.'}
                            </p>
                          )}

                          <div className="mt-3 text-xs text-slate-500">
                            {event.registration_count} registered
                            {event.spots_remaining !== null
                              ? ` • ${event.spots_remaining} spots remaining`
                              : ' • Unlimited spots'}
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  )}

                  {filteredEvents.length > PAGE_SIZE ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] pt-3">
                      <p className="text-xs text-slate-500">
                        Page {currentPage} of {totalPages}
                      </p>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          className="h-9 rounded-full border-[#E5E7EB]"
                          disabled={currentPage <= 1}
                          onClick={() => setCurrentPage((previous) => Math.max(previous - 1, 1))}
                        >
                          Previous
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          className="h-9 rounded-full border-[#E5E7EB]"
                          disabled={currentPage >= totalPages}
                          onClick={() =>
                            setCurrentPage((previous) => Math.min(previous + 1, totalPages))
                          }
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </CardContent>
              </Card>

              <div className="space-y-4 xl:hidden">{rightRailContent}</div>
            </main>

            <aside className="hidden xl:block">
              <div className="sticky top-20 space-y-4">{rightRailContent}</div>
            </aside>
          </div>
        </div>
      </div>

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
              Registration and event status are controlled by the organizer and moderators.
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
              <div className="mt-2 flex flex-wrap gap-2 text-xs">
                <span className="rounded-full border border-[#E5E7EB] bg-white px-2 py-1 text-slate-700">
                  {CATEGORY_LABELS[selectedEvent.category] || toLabel(selectedEvent.category)}
                </span>
                <span className="rounded-full border border-[#E5E7EB] bg-white px-2 py-1 text-slate-700">
                  {formatFee(selectedEvent)}
                </span>
                <span
                  className={cn(
                    'rounded-full border px-2 py-1 font-medium',
                    statusBadgeClass(selectedEvent.status)
                  )}
                >
                  {toLabel(selectedEvent.status)}
                </span>
              </div>
              <p className="mt-2 inline-flex items-center gap-1 text-sm text-slate-600">
                <Clock3 className="h-4 w-4 text-slate-400" />
                {formatDateTimeRange(selectedEvent.start_at, selectedEvent.end_at)}
              </p>
              <p className="mt-1 inline-flex items-center gap-1 text-sm text-slate-600">
                <MapPin className="h-4 w-4 text-slate-400" />
                {selectedEvent.location || 'Location to be announced'}
              </p>
            </div>

            {selectedEvent.description_rich ? (
              <RichTextContent
                content={selectedEvent.description_rich as JSONContent}
                className="border-[#E5E7EB] bg-white"
              />
            ) : (
              <p className="whitespace-pre-line text-sm text-slate-600">
                {selectedEvent.description || 'No event description provided.'}
              </p>
            )}

            <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 text-sm text-slate-600">
              <p>
                Registered:{' '}
                <span className="font-semibold text-slate-900">
                  {selectedEvent.registration_count}
                </span>
              </p>
              <p className="mt-1">
                Spots:{' '}
                <span className="font-semibold text-slate-900">
                  {selectedEvent.spots_remaining === null
                    ? 'Unlimited'
                    : selectedEvent.spots_remaining}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {selectedEvent.is_registered ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 rounded-full border-[#E5E7EB]"
                    disabled={isUpdatingEventId === selectedEvent.id}
                    onClick={() => void handleViewConfirmation(selectedEvent.id)}
                  >
                    Confirmation
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 rounded-full border-[#E5E7EB]"
                    disabled={isUpdatingEventId === selectedEvent.id}
                    onClick={() => void handleCancelRegistration(selectedEvent.id)}
                  >
                    {isUpdatingEventId === selectedEvent.id ? 'Updating...' : 'Cancel registration'}
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  className="h-10 rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900"
                  disabled={isUpdatingEventId === selectedEvent.id || !canRegisterForEvent(selectedEvent)}
                  onClick={() => void handleRegister(selectedEvent.id)}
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
                    onClick={() => openComposerEdit(selectedEvent)}
                  >
                    <PencilLine className="mr-2 h-4 w-4" />
                    Edit event
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 rounded-full border-red-200 text-red-700 hover:bg-red-50"
                    disabled={isDeletingEventId === selectedEvent.id}
                    onClick={() => void removeEvent(selectedEvent.id)}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    {isDeletingEventId === selectedEvent.id ? 'Deleting...' : 'Delete'}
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
          'fixed inset-y-0 right-0 z-[85] w-full max-w-[620px] overflow-y-auto border-l border-[#E5E7EB] bg-white p-5 transition-transform',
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
                ? 'Share rich details, category, and fee settings before publishing.'
                : 'Update details and keep attendees informed.'}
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

        <div className="space-y-4">
          {composerError ? (
            <AlertBanner variant="error" title="Unable to save">
              {composerError}
            </AlertBanner>
          ) : null}
          {composerSuccess ? (
            <AlertBanner variant="success" title="Saved">
              {composerSuccess}
            </AlertBanner>
          ) : null}

          <div className="space-y-1">
            <label className="text-sm font-medium text-slate-700">Title</label>
            <Input
              value={draft.title}
              onChange={(event) =>
                setDraft((previous) => ({ ...previous, title: event.target.value }))
              }
              placeholder="Event title"
              className="h-10 rounded-xl border-[#E5E7EB]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium text-slate-700">Description</label>
            <RichTextInput
              value={draft.descriptionRich}
              onChange={(nextValue) =>
                setDraft((previous) => ({ ...previous, descriptionRich: nextValue }))
              }
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Category</label>
              <select
                value={draft.category}
                onChange={(event) =>
                  setDraft((previous) => ({
                    ...previous,
                    category: event.target.value as EventCategory,
                  }))
                }
                className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-sm"
              >
                <option value="general">General</option>
                <option value="reunion">Reunion</option>
                <option value="networking">Networking</option>
                <option value="workshop">Workshop</option>
                <option value="social">Social</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Location</label>
              <Input
                value={draft.location}
                onChange={(event) =>
                  setDraft((previous) => ({ ...previous, location: event.target.value }))
                }
                placeholder="On-campus / online"
                className="h-10 rounded-xl border-[#E5E7EB]"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Start time</label>
              <Input
                type="datetime-local"
                value={draft.startAt}
                onChange={(event) =>
                  setDraft((previous) => ({ ...previous, startAt: event.target.value }))
                }
                className="h-10 rounded-xl border-[#E5E7EB]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">End time</label>
              <Input
                type="datetime-local"
                value={draft.endAt}
                onChange={(event) =>
                  setDraft((previous) => ({ ...previous, endAt: event.target.value }))
                }
                className="h-10 rounded-xl border-[#E5E7EB]"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Capacity</label>
              <Input
                type="number"
                min={0}
                value={draft.capacity}
                onChange={(event) =>
                  setDraft((previous) => ({ ...previous, capacity: event.target.value }))
                }
                placeholder="Optional"
                className="h-10 rounded-xl border-[#E5E7EB]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Registration fee</label>
              <Input
                type="number"
                min={0}
                step="0.01"
                value={draft.registrationFee}
                onChange={(event) =>
                  setDraft((previous) => ({ ...previous, registrationFee: event.target.value }))
                }
                className="h-10 rounded-xl border-[#E5E7EB]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Currency</label>
              <Input
                value={draft.registrationCurrency}
                onChange={(event) =>
                  setDraft((previous) => ({
                    ...previous,
                    registrationCurrency: event.target.value.toUpperCase(),
                  }))
                }
                placeholder="USD"
                maxLength={3}
                className="h-10 rounded-xl border-[#E5E7EB] uppercase"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium text-slate-700">Status</label>
            <select
              value={draft.status}
              onChange={(event) =>
                setDraft((previous) => ({ ...previous, status: event.target.value as EventStatus }))
              }
              className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-sm"
            >
              <option value="live">Live</option>
              <option value="draft">Draft</option>
              <option value="completed">Completed</option>
              <option value="canceled">Canceled</option>
            </select>
          </div>

          <div className="flex gap-2 pt-1">
            <Button
              type="button"
              className="h-10 flex-1 rounded-full bg-primary-800 text-white hover:bg-primary-900"
              disabled={isSubmittingComposer}
              onClick={() => void persistEvent()}
            >
              {isSubmittingComposer ? 'Saving...' : composerMode === 'create' ? 'Publish event' : 'Save changes'}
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

          {composerMode === 'edit' && editingEventId ? (
            <Button
              type="button"
              variant="outline"
              className="h-10 w-full rounded-full border-red-200 text-red-700 hover:bg-red-50"
              disabled={isDeletingEventId === editingEventId}
              onClick={() => void removeEvent(editingEventId)}
            >
              {isDeletingEventId === editingEventId ? 'Deleting...' : 'Delete event'}
            </Button>
          ) : null}
        </div>
      </aside>
    </AppShell>
  );
}
