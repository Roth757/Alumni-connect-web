'use client';

import React from 'react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import { CalendarDays, MessageCircle, Search, Star, UserCheck, Users } from 'lucide-react';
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

type MentorshipRequestStatus =
  | 'pending'
  | 'approved'
  | 'declined'
  | 'scheduled'
  | 'completed';

type MentorshipRequest = {
  id: number;
  mentor: number;
  mentor_detail: MentorProfile;
  mentee: number;
  mentee_detail: Profile;
  message: string;
  status: MentorshipRequestStatus;
  scheduled_at: string | null;
  scheduled_timezone: string;
  scheduled_location: string;
  session_duration_minutes: number | null;
  schedule_note: string;
  approved_at: string | null;
  completed_at: string | null;
  connection_id: number | null;
  conversation_id: string | null;
  is_active: boolean;
  has_feedback: boolean;
  created_at: string;
  updated_at: string;
};

type MentorshipFeedback = {
  id: number;
  mentorship: number;
  author: number;
  rating: number;
  notes: string;
  created_at: string;
};

type MentorshipDashboard = {
  stats: {
    active_total: number;
    active_as_mentor: number;
    active_as_mentee: number;
    pending_incoming: number;
    pending_outgoing: number;
    completed_total: number;
  };
  active_mentorships: MentorshipRequest[];
  upcoming_sessions: MentorshipRequest[];
};

type ViewerState = {
  id: number | null;
  name: string;
  role: string | null;
  headline: string;
  avatarUrl: string | null;
  avatarVersion: number | null;
};

type MentorFormState = {
  expertise: string;
  bio: string;
  availability: string;
  is_active: boolean;
};

type ScheduleDraft = {
  scheduledAtLocal: string;
  timezone: string;
  location: string;
  durationMinutes: string;
  note: string;
};

type RatingDraft = {
  rating: string;
  notes: string;
};

type MentorSearchFilters = {
  q?: string;
  field_of_study?: string;
  industry?: string;
  available?: boolean;
};

const DEFAULT_MENTOR_FORM: MentorFormState = {
  expertise: '',
  bio: '',
  availability: '',
  is_active: true,
};

const DEFAULT_VIEWER: ViewerState = {
  id: null,
  name: 'Alumni member',
  role: null,
  headline: 'Alumni member',
  avatarUrl: null,
  avatarVersion: null,
};

const requestStatusLabel = (status: MentorshipRequestStatus) => {
  if (status === 'approved') return 'Approved';
  if (status === 'declined') return 'Declined';
  if (status === 'scheduled') return 'Scheduled';
  if (status === 'completed') return 'Completed';
  return 'Pending';
};

const getErrorMessage = (error: unknown, fallback: string) => {
  if (!axios.isAxiosError(error)) return fallback;
  const detail = error.response?.data?.detail;
  if (typeof detail === 'string' && detail) return detail;
  const customError = error.response?.data?.error;
  if (typeof customError === 'string' && customError) return customError;
  if (error.response?.data && typeof error.response.data === 'object') {
    const first = Object.values(error.response.data)[0];
    if (typeof first === 'string' && first) return first;
    if (Array.isArray(first) && typeof first[0] === 'string') return first[0];
  }
  return fallback;
};

const formatName = (profile: Profile) => {
  const fullName = `${profile.user.first_name} ${profile.user.last_name}`.trim();
  return fullName || profile.user.username;
};

const formatDateTime = (isoValue?: string | null) => {
  if (!isoValue) return 'Not scheduled';
  const parsed = new Date(isoValue);
  if (Number.isNaN(parsed.getTime())) return 'Not scheduled';
  return parsed.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
};

const toLocalDateTimeInput = (isoValue?: string | null) => {
  if (!isoValue) return '';
  const parsed = new Date(isoValue);
  if (Number.isNaN(parsed.getTime())) return '';
  const local = new Date(parsed.getTime() - parsed.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
};

const viewerFromPayload = (payload: ProfileMeResponse): ViewerState => {
  const fullName = `${payload.user?.first_name || ''} ${payload.user?.last_name || ''}`.trim();
  const role = payload.profile?.role || null;
  return {
    id: payload.profile?.id ?? null,
    name: fullName || payload.user?.username || 'Alumni member',
    role,
    headline: payload.profile?.current_occupation || (role ? role.replace('_', ' ') : 'Alumni member'),
    avatarUrl: payload.profile?.profile_picture_url || null,
    avatarVersion: payload.profile?.avatar_version ?? null,
  };
};

const getCounterpart = (request: MentorshipRequest, viewerId: number | null) => {
  if (viewerId && request.mentor_detail.profile === viewerId) {
    return request.mentee_detail;
  }
  return request.mentor_detail.profile_detail;
};

export default function MentorshipPage() {
  const router = useRouter();

  const [viewer, setViewer] = useState<ViewerState>(DEFAULT_VIEWER);
  const [mentors, setMentors] = useState<MentorProfile[]>([]);
  const [requests, setRequests] = useState<MentorshipRequest[]>([]);
  const [feedback, setFeedback] = useState<MentorshipFeedback[]>([]);
  const [dashboard, setDashboard] = useState<MentorshipDashboard | null>(null);

  const [mentorForm, setMentorForm] = useState<MentorFormState>(DEFAULT_MENTOR_FORM);
  const [requestMessageByMentor, setRequestMessageByMentor] = useState<Record<number, string>>(
    {}
  );
  const [scheduleDraftByRequest, setScheduleDraftByRequest] = useState<
    Record<number, ScheduleDraft>
  >({});
  const [ratingDraftByRequest, setRatingDraftByRequest] = useState<Record<number, RatingDraft>>(
    {}
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [fieldOfStudy, setFieldOfStudy] = useState('');
  const [industry, setIndustry] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  const [activeScheduleRequestId, setActiveScheduleRequestId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMentors, setIsLoadingMentors] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  const myMentorProfile = useMemo(
    () => mentors.find((mentor) => mentor.profile === viewer.id),
    [mentors, viewer.id]
  );
  const canManageMentorProfile = useMemo(() => {
    if (!viewer.role) return false;
    return ['alumni', 'admin', 'moderator'].includes(viewer.role);
  }, [viewer.role]);

  useEffect(() => {
    if (!myMentorProfile) {
      setMentorForm(DEFAULT_MENTOR_FORM);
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
    () =>
      requests.filter(
        (request) => request.mentor_detail?.profile === viewer.id && request.status === 'pending'
      ),
    [requests, viewer.id]
  );

  const outgoingRequests = useMemo(
    () => requests.filter((request) => request.mentee === viewer.id),
    [requests, viewer.id]
  );

  const activeMentorships = useMemo(() => {
    if (dashboard?.active_mentorships) return dashboard.active_mentorships;
    return requests.filter(
      (request) =>
        request.status === 'approved' ||
        request.status === 'scheduled'
    );
  }, [dashboard, requests]);

  const completedMentorships = useMemo(
    () =>
      requests.filter(
        (request) =>
          request.status === 'completed' &&
          (request.mentee === viewer.id || request.mentor_detail?.profile === viewer.id)
      ),
    [requests, viewer.id]
  );

  const outgoingByMentor = useMemo(() => {
    const mapped: Record<number, MentorshipRequest> = {};
    outgoingRequests.forEach((request) => {
      if (!mapped[request.mentor]) mapped[request.mentor] = request;
    });
    return mapped;
  }, [outgoingRequests]);

  const feedbackByMentorship = useMemo(() => {
    const mapped: Record<number, MentorshipFeedback[]> = {};
    feedback.forEach((item) => {
      if (!mapped[item.mentorship]) mapped[item.mentorship] = [];
      mapped[item.mentorship].push(item);
    });
    return mapped;
  }, [feedback]);

  const loadViewer = useCallback(async () => {
    try {
      const response = await fetchProfileMe();
      setViewer(viewerFromPayload(response));
    } catch {
      setViewer(DEFAULT_VIEWER);
    }
  }, []);

  const loadMentorshipData = useCallback(async () => {
    const [requestsResponse, dashboardResponse, feedbackResponse] = await Promise.all([
      api.get('/mentorship-requests/'),
      api.get('/mentorship-requests/dashboard/').catch(() => ({ data: null })),
      api.get('/mentorship-feedback/').catch(() => ({ data: [] })),
    ]);
    setRequests(Array.isArray(requestsResponse.data) ? requestsResponse.data : []);
    setDashboard(dashboardResponse.data || null);
    setFeedback(Array.isArray(feedbackResponse.data) ? feedbackResponse.data : []);
  }, []);

  const loadMentors = useCallback(async (filters?: MentorSearchFilters) => {
    setIsLoadingMentors(true);
    try {
      const params = {
        q: (filters?.q || '').trim() || undefined,
        field_of_study: (filters?.field_of_study || '').trim() || undefined,
        industry: (filters?.industry || '').trim() || undefined,
        available: filters?.available ? 'true' : undefined,
      };
      const response = await api.get('/mentors/', { params });
      setMentors(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      setLoadError(getErrorMessage(error, 'Unable to load mentors.'));
    } finally {
      setIsLoadingMentors(false);
    }
  }, []);

  const loadAll = useCallback(async (filters?: MentorSearchFilters) => {
    setIsLoading(true);
    setLoadError('');
    try {
      await Promise.all([
        loadViewer(),
        loadMentors(filters),
        loadMentorshipData(),
      ]);
    } catch (error) {
      setLoadError(getErrorMessage(error, 'Unable to load mentorship data.'));
    } finally {
      setIsLoading(false);
    }
  }, [loadMentorshipData, loadMentors, loadViewer]);

  useEffect(() => {
    void loadAll({ available: onlyAvailable });
  }, [loadAll]);

  useEffect(() => {
    if (!actionError && !actionMessage) return;
    const timeout = window.setTimeout(() => {
      setActionError('');
      setActionMessage('');
    }, 4200);
    return () => window.clearTimeout(timeout);
  }, [actionError, actionMessage]);

  const refreshMentorshipData = useCallback(async () => {
    await loadMentorshipData();
  }, [loadMentorshipData]);

  const handleSearch = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await loadMentors({
      q: searchQuery,
      field_of_study: fieldOfStudy,
      industry,
      available: onlyAvailable,
    });
  };

  const saveMentorProfile = async () => {
    if (!canManageMentorProfile) {
      setActionError('Only alumni, admins, and moderators can create mentor profiles.');
      setActionMessage('');
      return;
    }

    setIsSavingProfile(true);
    setActionError('');
    setActionMessage('');
    try {
      if (myMentorProfile) {
        await api.patch(`/mentors/${myMentorProfile.id}/`, mentorForm);
      } else {
        await api.post('/mentors/', mentorForm);
      }
      await loadMentors();
      setActionMessage('Mentor profile saved.');
    } catch (error) {
      setActionError(getErrorMessage(error, 'Unable to save mentor profile.'));
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleRequestMentor = async (mentorId: number) => {
    setPendingAction(`request-${mentorId}`);
    setActionError('');
    setActionMessage('');
    try {
      await api.post('/mentorship-requests/', {
        mentor: mentorId,
        message: requestMessageByMentor[mentorId] || '',
      });
      setRequestMessageByMentor((previous) => ({ ...previous, [mentorId]: '' }));
      await refreshMentorshipData();
      setActionMessage('Mentorship request sent.');
    } catch (error) {
      setActionError(getErrorMessage(error, 'Unable to send mentorship request.'));
    } finally {
      setPendingAction(null);
    }
  };

  const handleIncomingDecision = async (
    requestId: number,
    decision: 'approve' | 'decline'
  ) => {
    setPendingAction(`${decision}-${requestId}`);
    setActionError('');
    setActionMessage('');
    try {
      await api.post(`/mentorship-requests/${requestId}/${decision}/`, {});
      await refreshMentorshipData();
      setActionMessage(decision === 'approve' ? 'Mentorship approved.' : 'Mentorship declined.');
    } catch (error) {
      setActionError(getErrorMessage(error, 'Unable to update mentorship request.'));
    } finally {
      setPendingAction(null);
    }
  };

  const openScheduleEditor = (request: MentorshipRequest) => {
    setActiveScheduleRequestId(request.id);
    setScheduleDraftByRequest((previous) => ({
      ...previous,
      [request.id]: previous[request.id] || {
        scheduledAtLocal: toLocalDateTimeInput(request.scheduled_at),
        timezone:
          request.scheduled_timezone ||
          Intl.DateTimeFormat().resolvedOptions().timeZone ||
          '',
        location: request.scheduled_location || '',
        durationMinutes:
          request.session_duration_minutes != null
            ? String(request.session_duration_minutes)
            : '',
        note: request.schedule_note || '',
      },
    }));
  };

  const scheduleMentorship = async (requestId: number) => {
    const draft = scheduleDraftByRequest[requestId];
    if (!draft?.scheduledAtLocal) {
      setActionError('Scheduled date and time are required.');
      return;
    }
    const parsedLocal = new Date(draft.scheduledAtLocal);
    if (Number.isNaN(parsedLocal.getTime())) {
      setActionError('Invalid scheduled date and time.');
      return;
    }

    setPendingAction(`schedule-${requestId}`);
    setActionError('');
    setActionMessage('');
    try {
      await api.post(`/mentorship-requests/${requestId}/schedule/`, {
        scheduled_at: parsedLocal.toISOString(),
        scheduled_timezone: draft.timezone,
        scheduled_location: draft.location,
        session_duration_minutes: draft.durationMinutes ? Number(draft.durationMinutes) : null,
        schedule_note: draft.note,
      });
      setActiveScheduleRequestId(null);
      await refreshMentorshipData();
      setActionMessage('Session scheduled.');
    } catch (error) {
      setActionError(getErrorMessage(error, 'Unable to schedule mentorship session.'));
    } finally {
      setPendingAction(null);
    }
  };

  const completeMentorship = async (requestId: number) => {
    setPendingAction(`complete-${requestId}`);
    setActionError('');
    setActionMessage('');
    try {
      await api.post(`/mentorship-requests/${requestId}/complete/`, {});
      await refreshMentorshipData();
      setActionMessage('Mentorship marked as completed.');
    } catch (error) {
      setActionError(getErrorMessage(error, 'Unable to complete mentorship.'));
    } finally {
      setPendingAction(null);
    }
  };

  const openChat = async (request: MentorshipRequest) => {
    setPendingAction(`chat-${request.id}`);
    setActionError('');
    try {
      const response = await api.post(`/mentorship-requests/${request.id}/open-chat/`, {});
      const messagingUrl = response.data?.messaging_url;
      if (typeof messagingUrl === 'string' && messagingUrl) {
        router.push(messagingUrl);
        return;
      }
      const conversationId = response.data?.conversation_id;
      if (typeof conversationId === 'string' && conversationId) {
        router.push(`/messaging/${conversationId}`);
        return;
      }
      const counterpart = getCounterpart(request, viewer.id);
      router.push(`/messaging?userId=${counterpart.id}`);
    } catch (error) {
      setActionError(getErrorMessage(error, 'Unable to open mentorship chat.'));
    } finally {
      setPendingAction(null);
    }
  };

  const submitFeedback = async (requestId: number) => {
    const draft = ratingDraftByRequest[requestId];
    const rating = Number(draft?.rating || 0);
    if (!rating || rating < 1 || rating > 5) {
      setActionError('Choose a rating between 1 and 5.');
      return;
    }

    setPendingAction(`feedback-${requestId}`);
    setActionError('');
    setActionMessage('');
    try {
      await api.post('/mentorship-feedback/', {
        mentorship: requestId,
        rating,
        notes: draft?.notes || '',
      });
      await refreshMentorshipData();
      setRatingDraftByRequest((previous) => ({
        ...previous,
        [requestId]: { rating: '', notes: '' },
      }));
      setActionMessage('Feedback submitted.');
    } catch (error) {
      setActionError(getErrorMessage(error, 'Unable to submit feedback.'));
    } finally {
      setPendingAction(null);
    }
  };

  const mentorCards = mentors.filter((mentor) => mentor.profile !== viewer.id);

  return (
    <AppShell title="Mentorship">
      <div className="min-h-full bg-[#F3F4F6] px-4 pb-10 md:px-6 xl:px-8">
        <div className="mx-auto mt-6 w-full max-w-[1320px] space-y-6">
          <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
            <CardContent className="space-y-4 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h1 className="text-[20px] font-semibold text-slate-900">Mentorship Matching</h1>
                  <p className="mt-1 text-sm text-slate-600">
                    Discover alumni mentors, request mentorship, schedule sessions, and track
                    active mentorships.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 rounded-full border-[#E5E7EB]"
                  onClick={() =>
                    void loadAll({
                      q: searchQuery,
                      field_of_study: fieldOfStudy,
                      industry,
                      available: onlyAvailable,
                    })
                  }
                  disabled={isLoading}
                >
                  Refresh
                </Button>
              </div>

              <form
                className="grid gap-2 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
                onSubmit={(event) => void handleSearch(event)}
              >
                <Input
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search mentors by keyword"
                  className="h-10 rounded-xl border-[#E5E7EB]"
                />
                <Input
                  value={fieldOfStudy}
                  onChange={(event) => setFieldOfStudy(event.target.value)}
                  placeholder="Field of study"
                  className="h-10 rounded-xl border-[#E5E7EB]"
                />
                <Input
                  value={industry}
                  onChange={(event) => setIndustry(event.target.value)}
                  placeholder="Industry"
                  className="h-10 rounded-xl border-[#E5E7EB]"
                />
                <Button
                  type="submit"
                  className="h-10 rounded-xl bg-primary-800 text-white hover:bg-primary-900"
                  disabled={isLoadingMentors}
                >
                  <Search className="mr-2 h-4 w-4" />
                  {isLoadingMentors ? 'Searching...' : 'Search'}
                </Button>
              </form>

              <label className="inline-flex items-center gap-2 text-sm text-slate-600">
                <input
                  type="checkbox"
                  checked={onlyAvailable}
                  onChange={(event) => setOnlyAvailable(event.target.checked)}
                  className="h-4 w-4 accent-[#003366]"
                />
                Only show mentors currently accepting requests
              </label>
            </CardContent>
          </Card>

          {loadError ? (
            <Card className="rounded-xl border border-red-200 bg-red-50/70 shadow-none">
              <CardContent className="p-4 text-sm text-red-700">{loadError}</CardContent>
            </Card>
          ) : null}

          {actionError ? (
            <Card className="rounded-xl border border-red-200 bg-red-50/70 shadow-none">
              <CardContent className="p-4 text-sm text-red-700">{actionError}</CardContent>
            </Card>
          ) : null}

          {actionMessage ? (
            <Card className="rounded-xl border border-emerald-200 bg-emerald-50 shadow-none">
              <CardContent className="p-4 text-sm text-emerald-800">{actionMessage}</CardContent>
            </Card>
          ) : null}

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
            <div className="space-y-6">
              <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardHeader className="pb-3">
                  <CardTitle className="text-[18px] font-semibold text-slate-900">
                    Discover mentors
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 pt-0">
                  {isLoading ? (
                    <div className="rounded-xl border border-[#E5E7EB] bg-slate-50 p-5 text-sm text-slate-500">
                      Loading mentors...
                    </div>
                  ) : mentorCards.length === 0 ? (
                    <div className="rounded-xl border border-[#E5E7EB] bg-slate-50 p-5 text-sm text-slate-500">
                      No mentors match your search filters.
                    </div>
                  ) : (
                    mentorCards.map((mentor) => {
                      const request = outgoingByMentor[mentor.id];
                      const canRequest =
                        !request ||
                        request.status === 'declined' ||
                        request.status === 'completed';
                      const isRequesting = pendingAction === `request-${mentor.id}`;

                      return (
                        <div
                          key={mentor.id}
                          className="rounded-xl border border-[#E5E7EB] bg-white p-4"
                        >
                          <div className="flex gap-3">
                            <Image
                              src={getAvatarSrc(
                                mentor.profile_detail.profile_picture_url || null,
                                mentor.profile_detail.avatar_version || null
                              )}
                              alt={`${formatName(mentor.profile_detail)} profile`}
                              width={44}
                              height={44}
                              className="h-11 w-11 rounded-full border border-[#E5E7EB] object-cover"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="truncate text-base font-semibold text-slate-900">
                                  {formatName(mentor.profile_detail)}
                                </p>
                                {request ? (
                                  <span className="rounded-full border border-[#E5E7EB] bg-slate-50 px-2 py-1 text-xs font-medium text-slate-600">
                                    {requestStatusLabel(request.status)}
                                  </span>
                                ) : null}
                              </div>
                              <p className="mt-1 text-sm text-slate-600">
                                {mentor.profile_detail.current_occupation || 'Alumni mentor'}
                              </p>
                              <p className="mt-1 text-xs text-slate-500">
                                Program: {mentor.profile_detail.program || 'Not provided'}
                              </p>
                              <p className="mt-1 text-xs text-slate-500">
                                Availability: {mentor.availability || 'Not provided'}
                              </p>
                              <p className="mt-2 text-sm text-slate-700">
                                {mentor.bio || 'No mentor bio available yet.'}
                              </p>
                              <p className="mt-2 text-sm text-slate-700">
                                <span className="font-medium text-slate-900">Expertise:</span>{' '}
                                {mentor.expertise || 'General mentorship support'}
                              </p>
                            </div>
                          </div>

                          <div className="mt-4 space-y-2">
                            <Input
                              value={requestMessageByMentor[mentor.id] || ''}
                              onChange={(event) =>
                                setRequestMessageByMentor((previous) => ({
                                  ...previous,
                                  [mentor.id]: event.target.value,
                                }))
                              }
                              placeholder="Add a short request message (optional)"
                              className="h-10 rounded-xl border-[#E5E7EB]"
                              disabled={!canRequest}
                            />
                            <div className="flex flex-wrap gap-2">
                              <Button
                                type="button"
                                className="h-9 rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900"
                                onClick={() => void handleRequestMentor(mentor.id)}
                                disabled={
                                  !mentor.is_active ||
                                  !canRequest ||
                                  viewer.role !== 'student' ||
                                  isRequesting
                                }
                              >
                                {isRequesting
                                  ? 'Sending...'
                                  : canRequest
                                    ? 'Request mentorship'
                                    : 'Request unavailable'}
                              </Button>
                              <Link href={`/u/${mentor.profile_detail.user.username}`}>
                                <Button
                                  type="button"
                                  variant="outline"
                                  className="h-9 rounded-full border-[#E5E7EB]"
                                >
                                  View profile
                                </Button>
                              </Link>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </CardContent>
              </Card>

              <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardHeader className="pb-3">
                  <CardTitle className="text-[18px] font-semibold text-slate-900">
                    Incoming mentorship requests
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 pt-0">
                  {incomingRequests.length === 0 ? (
                    <div className="rounded-xl border border-[#E5E7EB] bg-slate-50 p-5 text-sm text-slate-500">
                      No pending incoming mentorship requests.
                    </div>
                  ) : (
                    incomingRequests.map((request) => {
                      const approving = pendingAction === `approve-${request.id}`;
                      const declining = pendingAction === `decline-${request.id}`;
                      return (
                        <div
                          key={request.id}
                          className="rounded-xl border border-[#E5E7EB] bg-white p-4"
                        >
                          <div className="flex items-start gap-3">
                            <Image
                              src={getAvatarSrc(
                                request.mentee_detail.profile_picture_url || null,
                                request.mentee_detail.avatar_version || null
                              )}
                              alt={`${formatName(request.mentee_detail)} profile`}
                              width={40}
                              height={40}
                              className="h-10 w-10 rounded-full border border-[#E5E7EB] object-cover"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-slate-900">
                                {formatName(request.mentee_detail)}
                              </p>
                              <p className="text-xs text-slate-500">
                                {request.message || 'Requested mentorship support.'}
                              </p>
                            </div>
                          </div>
                          <div className="mt-3 flex gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              className="h-9 rounded-full border-[#E5E7EB]"
                              onClick={() => void handleIncomingDecision(request.id, 'decline')}
                              disabled={approving || declining}
                            >
                              {declining ? 'Declining...' : 'Decline'}
                            </Button>
                            <Button
                              type="button"
                              className="h-9 rounded-full bg-primary-800 text-white hover:bg-primary-900"
                              onClick={() => void handleIncomingDecision(request.id, 'approve')}
                              disabled={approving || declining}
                            >
                              {approving ? 'Approving...' : 'Approve'}
                            </Button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </CardContent>
              </Card>

              <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardHeader className="pb-3">
                  <CardTitle className="text-[18px] font-semibold text-slate-900">
                    Active mentorship dashboard
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 pt-0">
                  {activeMentorships.length === 0 ? (
                    <div className="rounded-xl border border-[#E5E7EB] bg-slate-50 p-5 text-sm text-slate-500">
                      No active mentorships yet.
                    </div>
                  ) : (
                    activeMentorships.map((request) => {
                      const counterpart = getCounterpart(request, viewer.id);
                      const scheduleDraft = scheduleDraftByRequest[request.id] || {
                        scheduledAtLocal: toLocalDateTimeInput(request.scheduled_at),
                        timezone:
                          request.scheduled_timezone ||
                          Intl.DateTimeFormat().resolvedOptions().timeZone ||
                          '',
                        location: request.scheduled_location || '',
                        durationMinutes:
                          request.session_duration_minutes != null
                            ? String(request.session_duration_minutes)
                            : '',
                        note: request.schedule_note || '',
                      };
                      const isScheduling = pendingAction === `schedule-${request.id}`;
                      const isCompleting = pendingAction === `complete-${request.id}`;
                      const isOpeningChat = pendingAction === `chat-${request.id}`;

                      return (
                        <div
                          key={`active-${request.id}`}
                          className="rounded-xl border border-[#E5E7EB] bg-white p-4"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <Image
                                src={getAvatarSrc(
                                  counterpart.profile_picture_url || null,
                                  counterpart.avatar_version || null
                                )}
                                alt={`${formatName(counterpart)} profile`}
                                width={40}
                                height={40}
                                className="h-10 w-10 rounded-full border border-[#E5E7EB] object-cover"
                              />
                              <div>
                                <p className="text-sm font-semibold text-slate-900">
                                  {formatName(counterpart)}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {requestStatusLabel(request.status)}
                                </p>
                              </div>
                            </div>
                            <span
                              className={cn(
                                'rounded-full border px-2.5 py-1 text-xs font-medium',
                                request.status === 'scheduled'
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                  : 'border-[#E5E7EB] bg-slate-50 text-slate-600'
                              )}
                            >
                              {requestStatusLabel(request.status)}
                            </span>
                          </div>

                          <div className="mt-3 space-y-1 text-sm text-slate-600">
                            <p className="inline-flex items-center gap-2">
                              <CalendarDays className="h-4 w-4 text-slate-500" />
                              {formatDateTime(request.scheduled_at)}
                            </p>
                            {request.scheduled_location ? (
                              <p>Location: {request.scheduled_location}</p>
                            ) : null}
                            {request.session_duration_minutes ? (
                              <p>Duration: {request.session_duration_minutes} minutes</p>
                            ) : null}
                            {request.schedule_note ? <p>Note: {request.schedule_note}</p> : null}
                          </div>

                          <div className="mt-3 flex flex-wrap gap-2">
                            <Button
                              type="button"
                              className="h-9 rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900"
                              onClick={() => void openChat(request)}
                              disabled={isOpeningChat}
                            >
                              <MessageCircle className="mr-2 h-4 w-4" />
                              {isOpeningChat ? 'Opening...' : 'Open chat'}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              className="h-9 rounded-full border-[#E5E7EB]"
                              onClick={() => openScheduleEditor(request)}
                            >
                              Schedule session
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              className="h-9 rounded-full border-[#E5E7EB]"
                              onClick={() => void completeMentorship(request.id)}
                              disabled={isCompleting}
                            >
                              {isCompleting ? 'Completing...' : 'Mark complete'}
                            </Button>
                          </div>

                          {activeScheduleRequestId === request.id ? (
                            <div className="mt-4 grid gap-2 rounded-xl border border-[#E5E7EB] bg-slate-50 p-3">
                              <Input
                                type="datetime-local"
                                value={scheduleDraft.scheduledAtLocal}
                                onChange={(event) =>
                                  setScheduleDraftByRequest((previous) => ({
                                    ...previous,
                                    [request.id]: {
                                      ...scheduleDraft,
                                      scheduledAtLocal: event.target.value,
                                    },
                                  }))
                                }
                                className="h-10 rounded-xl border-[#E5E7EB]"
                              />
                              <Input
                                value={scheduleDraft.timezone}
                                onChange={(event) =>
                                  setScheduleDraftByRequest((previous) => ({
                                    ...previous,
                                    [request.id]: {
                                      ...scheduleDraft,
                                      timezone: event.target.value,
                                    },
                                  }))
                                }
                                placeholder="Timezone (e.g. Asia/Phnom_Penh)"
                                className="h-10 rounded-xl border-[#E5E7EB]"
                              />
                              <Input
                                value={scheduleDraft.location}
                                onChange={(event) =>
                                  setScheduleDraftByRequest((previous) => ({
                                    ...previous,
                                    [request.id]: {
                                      ...scheduleDraft,
                                      location: event.target.value,
                                    },
                                  }))
                                }
                                placeholder="Meeting location or link"
                                className="h-10 rounded-xl border-[#E5E7EB]"
                              />
                              <Input
                                value={scheduleDraft.durationMinutes}
                                onChange={(event) =>
                                  setScheduleDraftByRequest((previous) => ({
                                    ...previous,
                                    [request.id]: {
                                      ...scheduleDraft,
                                      durationMinutes: event.target.value,
                                    },
                                  }))
                                }
                                placeholder="Duration in minutes"
                                className="h-10 rounded-xl border-[#E5E7EB]"
                              />
                              <textarea
                                value={scheduleDraft.note}
                                onChange={(event) =>
                                  setScheduleDraftByRequest((previous) => ({
                                    ...previous,
                                    [request.id]: {
                                      ...scheduleDraft,
                                      note: event.target.value,
                                    },
                                  }))
                                }
                                placeholder="Session note"
                                className="min-h-[80px] w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-sm text-slate-700"
                              />
                              <div className="flex flex-wrap gap-2">
                                <Button
                                  type="button"
                                  className="h-9 rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900"
                                  onClick={() => void scheduleMentorship(request.id)}
                                  disabled={isScheduling}
                                >
                                  {isScheduling ? 'Scheduling...' : 'Save schedule'}
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  className="h-9 rounded-full border-[#E5E7EB]"
                                  onClick={() => setActiveScheduleRequestId(null)}
                                >
                                  Cancel
                                </Button>
                              </div>
                            </div>
                          ) : null}
                        </div>
                      );
                    })
                  )}
                </CardContent>
              </Card>

              <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardHeader className="pb-3">
                  <CardTitle className="text-[18px] font-semibold text-slate-900">
                    Completed mentorships and ratings
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 pt-0">
                  {completedMentorships.length === 0 ? (
                    <div className="rounded-xl border border-[#E5E7EB] bg-slate-50 p-5 text-sm text-slate-500">
                      No completed mentorships yet.
                    </div>
                  ) : (
                    completedMentorships.map((request) => {
                      const counterpart = getCounterpart(request, viewer.id);
                      const draft = ratingDraftByRequest[request.id] || { rating: '', notes: '' };
                      const existingFeedback = feedbackByMentorship[request.id] || [];
                      const isSubmittingFeedback = pendingAction === `feedback-${request.id}`;

                      return (
                        <div
                          key={`completed-${request.id}`}
                          className="rounded-xl border border-[#E5E7EB] bg-white p-4"
                        >
                          <p className="text-sm font-semibold text-slate-900">
                            Completed with {formatName(counterpart)}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            Completed on {formatDateTime(request.completed_at)}
                          </p>

                          {existingFeedback.length > 0 ? (
                            <div className="mt-3 space-y-2">
                              {existingFeedback.map((entry) => (
                                <div
                                  key={entry.id}
                                  className="rounded-lg border border-[#E5E7EB] bg-slate-50 p-3"
                                >
                                  <p className="text-sm font-medium text-slate-800">
                                    Rating: {entry.rating}/5
                                  </p>
                                  {entry.notes ? (
                                    <p className="text-sm text-slate-600">{entry.notes}</p>
                                  ) : null}
                                </div>
                              ))}
                            </div>
                          ) : null}

                          {!request.has_feedback ? (
                            <div className="mt-3 grid gap-2 rounded-xl border border-[#E5E7EB] bg-slate-50 p-3">
                              <div className="flex items-center gap-2 text-sm font-medium text-slate-800">
                                <Star className="h-4 w-4 text-amber-500" />
                                Rate mentorship experience
                              </div>
                              <select
                                value={draft.rating}
                                onChange={(event) =>
                                  setRatingDraftByRequest((previous) => ({
                                    ...previous,
                                    [request.id]: { ...draft, rating: event.target.value },
                                  }))
                                }
                                className="h-10 rounded-xl border border-[#E5E7EB] bg-white px-3 text-sm text-slate-700"
                              >
                                <option value="">Select rating</option>
                                <option value="5">5 - Excellent</option>
                                <option value="4">4 - Good</option>
                                <option value="3">3 - Average</option>
                                <option value="2">2 - Needs improvement</option>
                                <option value="1">1 - Poor</option>
                              </select>
                              <textarea
                                value={draft.notes}
                                onChange={(event) =>
                                  setRatingDraftByRequest((previous) => ({
                                    ...previous,
                                    [request.id]: { ...draft, notes: event.target.value },
                                  }))
                                }
                                placeholder="Optional feedback notes"
                                className="min-h-[80px] w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-sm text-slate-700"
                              />
                              <Button
                                type="button"
                                className="h-9 rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900"
                                onClick={() => void submitFeedback(request.id)}
                                disabled={isSubmittingFeedback}
                              >
                                {isSubmittingFeedback ? 'Submitting...' : 'Submit rating'}
                              </Button>
                            </div>
                          ) : null}
                        </div>
                      );
                    })
                  )}
                </CardContent>
              </Card>
            </div>

            <aside className="space-y-6">
              <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base font-semibold text-slate-900">
                    Your mentor profile
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 pt-0">
                  <div className="flex items-center gap-3 rounded-lg border border-[#E5E7EB] p-3">
                    <Image
                      src={getAvatarSrc(viewer.avatarUrl, viewer.avatarVersion)}
                      alt={`${viewer.name} profile`}
                      width={44}
                      height={44}
                      className="h-11 w-11 rounded-full border border-[#E5E7EB] object-cover"
                    />
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{viewer.name}</p>
                      <p className="text-xs text-slate-500">{viewer.headline}</p>
                    </div>
                  </div>

                  {canManageMentorProfile ? (
                    <>
                      <Input
                        value={mentorForm.expertise}
                        onChange={(event) =>
                          setMentorForm((previous) => ({ ...previous, expertise: event.target.value }))
                        }
                        placeholder="Expertise (comma separated)"
                        className="h-10 rounded-xl border-[#E5E7EB]"
                      />
                      <Input
                        value={mentorForm.availability}
                        onChange={(event) =>
                          setMentorForm((previous) => ({
                            ...previous,
                            availability: event.target.value,
                          }))
                        }
                        placeholder="Availability"
                        className="h-10 rounded-xl border-[#E5E7EB]"
                      />
                      <textarea
                        value={mentorForm.bio}
                        onChange={(event) =>
                          setMentorForm((previous) => ({ ...previous, bio: event.target.value }))
                        }
                        placeholder="Mentor bio"
                        className="min-h-[110px] w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-sm text-slate-700"
                      />

                      <label className="inline-flex items-center gap-2 text-sm text-slate-600">
                        <input
                          type="checkbox"
                          checked={mentorForm.is_active}
                          onChange={(event) =>
                            setMentorForm((previous) => ({
                              ...previous,
                              is_active: event.target.checked,
                            }))
                          }
                          className="h-4 w-4 accent-[#003366]"
                        />
                        Accepting mentorship requests
                      </label>

                      <Button
                        type="button"
                        className="h-10 w-full rounded-full bg-primary-800 text-white hover:bg-primary-900"
                        onClick={() => void saveMentorProfile()}
                        disabled={isSavingProfile}
                      >
                        <UserCheck className="mr-2 h-4 w-4" />
                        {isSavingProfile ? 'Saving...' : 'Save mentor profile'}
                      </Button>
                    </>
                  ) : (
                    <div className="rounded-xl border border-[#E5E7EB] bg-slate-50 p-4 text-sm text-slate-600">
                      Mentor profiles are available only to alumni, admins, and moderators.
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base font-semibold text-slate-900">
                    Mentorship tracking
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 pt-0 text-sm text-slate-600">
                  <div className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2">
                    <span>Active mentorships</span>
                    <span className="font-semibold text-slate-900">
                      {dashboard?.stats?.active_total ?? activeMentorships.length}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2">
                    <span>Pending incoming</span>
                    <span className="font-semibold text-slate-900">
                      {dashboard?.stats?.pending_incoming ?? incomingRequests.length}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2">
                    <span>Pending outgoing</span>
                    <span className="font-semibold text-slate-900">
                      {dashboard?.stats?.pending_outgoing ?? outgoingRequests.length}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2">
                    <span>Completed mentorships</span>
                    <span className="font-semibold text-slate-900">
                      {dashboard?.stats?.completed_total ?? completedMentorships.length}
                    </span>
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base font-semibold text-slate-900">
                    Your outgoing requests
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 pt-0">
                  {outgoingRequests.length === 0 ? (
                    <p className="text-sm text-slate-500">No outgoing mentorship requests.</p>
                  ) : (
                    outgoingRequests.slice(0, 8).map((request) => (
                      <div
                        key={`outgoing-${request.id}`}
                        className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">
                            {formatName(request.mentor_detail.profile_detail)}
                          </p>
                          <p className="text-xs text-slate-500">
                            {requestStatusLabel(request.status)}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          className="h-8 px-2 text-primary-700 hover:bg-primary-50"
                          onClick={() => void openChat(request)}
                          disabled={
                            !['approved', 'scheduled', 'completed'].includes(request.status)
                          }
                        >
                          <Users className="mr-1 h-4 w-4" />
                          Chat
                        </Button>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </aside>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
