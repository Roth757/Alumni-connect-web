'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { AppShell } from '@/components/layout/app-shell';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { PrimaryButton, SecondaryButton } from '@/components/ui/action-button';
import { AlertBanner } from '@/components/ui/alert-banner';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { SectionCard } from '@/components/ui/section-card';
import { SkeletonLoader } from '@/components/ui/skeleton-loader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import api from '@/lib/api';

type Event = {
  id: number;
  title: string;
  description: string;
  location: string;
  start_at: string;
  end_at: string | null;
  status: string;
  registration_count: number;
  is_registered: boolean;
  spots_remaining: number | null;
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

export default function EventsPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [viewerRole, setViewerRole] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [createErrorMessage, setCreateErrorMessage] = useState('');
  const [createSuccessMessage, setCreateSuccessMessage] = useState('');
  const [isSubmittingEvent, setIsSubmittingEvent] = useState(false);
  const [editingEventId, setEditingEventId] = useState<number | null>(null);
  const [isSavingEvent, setIsSavingEvent] = useState(false);
  const [editDraft, setEditDraft] = useState({
    title: '',
    description: '',
    location: '',
    start_at: '',
    end_at: '',
    capacity: '',
    status: 'live',
  });
  const [eventDraft, setEventDraft] = useState({
    title: '',
    description: '',
    location: '',
    start_at: '',
    end_at: '',
    capacity: '',
    status: 'live',
  });

  const canManageContent =
    viewerRole === 'staff' || viewerRole === 'admin' || viewerRole === 'moderator';

  const loadEvents = async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const response = await api.get('/events/');
      setEvents(response.data || []);
    } catch (error) {
      let message = 'Unable to load events.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
    const loadViewerRole = async () => {
      try {
        const response = await api.get('/profile/me/');
        setViewerRole(response.data?.profile?.role || null);
      } catch (error) {
        setViewerRole(null);
      }
    };
    loadViewerRole();
  }, []);

  const registeredEvents = events.filter((event) => event.is_registered);

  const updateEventState = (eventId: number, isRegistered: boolean) => {
    setEvents((prev) =>
      prev.map((event) => {
        if (event.id !== eventId) {
          return event;
        }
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
    setIsUpdating(eventId);
    setErrorMessage('');
    try {
      await api.post('/event-registrations/', { event: eventId });
      updateEventState(eventId, true);
    } catch (error) {
      let message = 'Unable to register for event.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setIsUpdating(null);
    }
  };

  const handleCancel = async (eventId: number) => {
    setIsUpdating(eventId);
    setErrorMessage('');
    try {
      const response = await api.get('/event-registrations/', {
        params: { event: eventId },
      });
      const registration = response.data?.[0];
      if (registration?.id) {
        await api.patch(`/event-registrations/${registration.id}/`, {
          status: 'canceled',
        });
      }
      updateEventState(eventId, false);
    } catch (error) {
      let message = 'Unable to update registration.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setIsUpdating(null);
    }
  };

  const handleCreateEvent = async () => {
    const title = eventDraft.title.trim();
    const startAt = eventDraft.start_at.trim();
    if (!title || !startAt) {
      setCreateErrorMessage('Title and start time are required.');
      setCreateSuccessMessage('');
      return;
    }
    setIsSubmittingEvent(true);
    setCreateErrorMessage('');
    setCreateSuccessMessage('');
    try {
      const payload: Record<string, unknown> = {
        title,
        description: eventDraft.description.trim(),
        location: eventDraft.location.trim(),
        start_at: new Date(startAt).toISOString(),
        status: eventDraft.status,
      };
      if (eventDraft.end_at.trim()) {
        payload.end_at = new Date(eventDraft.end_at).toISOString();
      }
      if (eventDraft.capacity.trim()) {
        const capacityValue = Number(eventDraft.capacity);
        if (!Number.isNaN(capacityValue)) {
          payload.capacity = capacityValue;
        }
      }
      await api.post('/events/', payload);
      setCreateSuccessMessage('Event created.');
      setEventDraft({
        title: '',
        description: '',
        location: '',
        start_at: '',
        end_at: '',
        capacity: '',
        status: 'live',
      });
      await loadEvents();
    } catch (error) {
      let message = 'Unable to create event.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setCreateErrorMessage(message);
    } finally {
      setIsSubmittingEvent(false);
    }
  };

  const startEditEvent = (event: Event) => {
    const capacity =
      event.spots_remaining === null
        ? ''
        : String(event.registration_count + event.spots_remaining);
    setEditingEventId(event.id);
    setEditDraft({
      title: event.title,
      description: event.description,
      location: event.location,
      start_at: toDateTimeLocal(event.start_at),
      end_at: toDateTimeLocal(event.end_at),
      capacity,
      status: event.status,
    });
  };

  const cancelEditEvent = () => {
    setEditingEventId(null);
    setEditDraft({
      title: '',
      description: '',
      location: '',
      start_at: '',
      end_at: '',
      capacity: '',
      status: 'live',
    });
  };

  const handleUpdateEvent = async (eventId: number) => {
    const title = editDraft.title.trim();
    const startAt = editDraft.start_at.trim();
    if (!title || !startAt) {
      setCreateErrorMessage('Title and start time are required.');
      return;
    }
    setIsSavingEvent(true);
    setCreateErrorMessage('');
    setCreateSuccessMessage('');
    try {
      const payload: Record<string, unknown> = {
        title,
        description: editDraft.description.trim(),
        location: editDraft.location.trim(),
        start_at: new Date(startAt).toISOString(),
        status: editDraft.status,
      };
      if (editDraft.end_at.trim()) {
        payload.end_at = new Date(editDraft.end_at).toISOString();
      }
      if (editDraft.capacity.trim()) {
        const capacityValue = Number(editDraft.capacity);
        if (!Number.isNaN(capacityValue)) {
          payload.capacity = capacityValue;
        }
      }
      await api.patch(`/events/${eventId}/`, payload);
      setCreateSuccessMessage('Event updated.');
      cancelEditEvent();
      await loadEvents();
    } catch (error) {
      let message = 'Unable to update event.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setCreateErrorMessage(message);
    } finally {
      setIsSavingEvent(false);
    }
  };

  const handleDeleteEvent = async (eventId: number) => {
    setCreateErrorMessage('');
    setCreateSuccessMessage('');
    try {
      await api.delete(`/events/${eventId}/`);
      setCreateSuccessMessage('Event deleted.');
      await loadEvents();
    } catch (error) {
      let message = 'Unable to delete event.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setCreateErrorMessage(message);
    }
  };

  return (
    <AppShell title="Events">
      <DashboardLayout
        rightSidebar={
          <div className="space-y-6">
            {canManageContent ? (
              <SectionCard title="Create event">
                <div className="space-y-3">
                  {createErrorMessage ? (
                    <AlertBanner variant="error">{createErrorMessage}</AlertBanner>
                  ) : null}
                  {createSuccessMessage ? (
                    <AlertBanner variant="success">{createSuccessMessage}</AlertBanner>
                  ) : null}
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">
                      Title
                    </label>
                    <Input
                      value={eventDraft.title}
                      onChange={(event) =>
                        setEventDraft((prev) => ({
                          ...prev,
                          title: event.target.value,
                        }))
                      }
                      placeholder="Event name"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">
                      Description
                    </label>
                    <textarea
                      className="min-h-[100px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      value={eventDraft.description}
                      onChange={(event) =>
                        setEventDraft((prev) => ({
                          ...prev,
                          description: event.target.value,
                        }))
                      }
                      placeholder="Event details"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">
                      Location
                    </label>
                    <Input
                      value={eventDraft.location}
                      onChange={(event) =>
                        setEventDraft((prev) => ({
                          ...prev,
                          location: event.target.value,
                        }))
                      }
                      placeholder="AUPP campus"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">
                      Start time
                    </label>
                    <Input
                      type="datetime-local"
                      value={eventDraft.start_at}
                      onChange={(event) =>
                        setEventDraft((prev) => ({
                          ...prev,
                          start_at: event.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">
                      End time
                    </label>
                    <Input
                      type="datetime-local"
                      value={eventDraft.end_at}
                      onChange={(event) =>
                        setEventDraft((prev) => ({
                          ...prev,
                          end_at: event.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">
                      Capacity
                    </label>
                    <Input
                      type="number"
                      value={eventDraft.capacity}
                      onChange={(event) =>
                        setEventDraft((prev) => ({
                          ...prev,
                          capacity: event.target.value,
                        }))
                      }
                      placeholder="Optional"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">
                      Status
                    </label>
                    <select
                      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      value={eventDraft.status}
                      onChange={(event) =>
                        setEventDraft((prev) => ({
                          ...prev,
                          status: event.target.value,
                        }))
                      }
                    >
                      <option value="live">Publish now</option>
                      <option value="draft">Save as draft</option>
                    </select>
                  </div>
                  <PrimaryButton
                    onClick={handleCreateEvent}
                    disabled={isSubmittingEvent}
                  >
                    {isSubmittingEvent ? 'Publishing...' : 'Publish event'}
                  </PrimaryButton>
                </div>
              </SectionCard>
            ) : null}
            <SectionCard title="Your registrations">
              <div className="space-y-3">
                {registeredEvents.length === 0 ? (
                  <EmptyState
                    title="No registrations yet"
                    description="Register for an event to see it here."
                  />
                ) : (
                  registeredEvents.map((event) => (
                    <div
                      key={event.id}
                      className="rounded-lg border border-border p-3"
                    >
                      <p className="text-sm font-medium text-foreground">
                        {event.title}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(event.start_at).toLocaleString()}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </SectionCard>

            <SectionCard title="Event tips">
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>Add events to your calendar after registering.</li>
                <li>Check location details before you arrive.</li>
                <li>Invite a classmate to attend with you.</li>
              </ul>
            </SectionCard>
          </div>
        }
      >
        <PageHeader
          title="Events"
          subtitle="Register for alumni events, reunions, and networking sessions."
          actions={
            <Link href="/news">
              <SecondaryButton>Back to news</SecondaryButton>
            </Link>
          }
        />

        {errorMessage ? (
          <AlertBanner variant="error" title="Unable to load events">
            {errorMessage}
          </AlertBanner>
        ) : null}

        {isLoading ? (
          <SkeletonLoader rows={4} />
        ) : events.length === 0 ? (
          <EmptyState
            title="No events are scheduled at the moment"
            description="Check back for upcoming reunions and alumni meetups."
          />
        ) : (
          <div className="space-y-4">
            {events.map((event) => (
              <Card key={event.id} className="flex h-full flex-col">
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <CardTitle className="text-lg text-primary-800">
                        {event.title}
                      </CardTitle>
                      <p className="text-xs text-muted-foreground">
                        {new Date(event.start_at).toLocaleString()}
                        {event.end_at
                          ? ` - ${new Date(event.end_at).toLocaleString()}`
                          : ''}
                      </p>
                    </div>
                    {canManageContent ? (
                      <div className="flex items-center gap-2">
                        {editingEventId === event.id ? (
                          <SecondaryButton size="sm" onClick={cancelEditEvent}>
                            Cancel
                          </SecondaryButton>
                        ) : (
                          <SecondaryButton
                            size="sm"
                            onClick={() => startEditEvent(event)}
                          >
                            Edit
                          </SecondaryButton>
                        )}
                        <SecondaryButton
                          size="sm"
                          onClick={() => handleDeleteEvent(event.id)}
                        >
                          Delete
                        </SecondaryButton>
                      </div>
                    ) : null}
                  </div>
                </CardHeader>
                <CardContent className="flex h-full flex-col gap-4">
                  {editingEventId === event.id ? (
                    <div className="space-y-3">
                      <Input
                        value={editDraft.title}
                        onChange={(event) =>
                          setEditDraft((prev) => ({
                            ...prev,
                            title: event.target.value,
                          }))
                        }
                      />
                      <textarea
                        className="min-h-[120px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        value={editDraft.description}
                        onChange={(event) =>
                          setEditDraft((prev) => ({
                            ...prev,
                            description: event.target.value,
                          }))
                        }
                      />
                      <Input
                        value={editDraft.location}
                        onChange={(event) =>
                          setEditDraft((prev) => ({
                            ...prev,
                            location: event.target.value,
                          }))
                        }
                        placeholder="Location"
                      />
                      <Input
                        type="datetime-local"
                        value={editDraft.start_at}
                        onChange={(event) =>
                          setEditDraft((prev) => ({
                            ...prev,
                            start_at: event.target.value,
                          }))
                        }
                      />
                      <Input
                        type="datetime-local"
                        value={editDraft.end_at}
                        onChange={(event) =>
                          setEditDraft((prev) => ({
                            ...prev,
                            end_at: event.target.value,
                          }))
                        }
                      />
                      <Input
                        type="number"
                        value={editDraft.capacity}
                        onChange={(event) =>
                          setEditDraft((prev) => ({
                            ...prev,
                            capacity: event.target.value,
                          }))
                        }
                        placeholder="Capacity"
                      />
                      <select
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        value={editDraft.status}
                        onChange={(event) =>
                          setEditDraft((prev) => ({
                            ...prev,
                            status: event.target.value,
                          }))
                        }
                      >
                        <option value="live">Live</option>
                        <option value="draft">Draft</option>
                        <option value="completed">Completed</option>
                        <option value="canceled">Canceled</option>
                      </select>
                      <PrimaryButton
                        onClick={() => handleUpdateEvent(event.id)}
                        disabled={isSavingEvent}
                      >
                        {isSavingEvent ? 'Saving...' : 'Save changes'}
                      </PrimaryButton>
                    </div>
                  ) : (
                    <>
                      <p className="text-sm text-muted-foreground">
                        {event.description || 'No event description provided.'}
                      </p>
                      <div className="text-sm text-muted-foreground">
                        <p>
                          Location:{' '}
                          <span className="font-medium text-foreground">
                            {event.location || 'AUPP campus'}
                          </span>
                        </p>
                        <p>
                          Registered:{' '}
                          <span className="font-medium text-foreground">
                            {event.registration_count}
                          </span>
                        </p>
                        {event.spots_remaining !== null ? (
                          <p>
                            Spots remaining:{' '}
                            <span className="font-medium text-foreground">
                              {event.spots_remaining}
                            </span>
                          </p>
                        ) : null}
                      </div>
                      <div className="mt-auto">
                        {event.is_registered ? (
                          <SecondaryButton
                            onClick={() => handleCancel(event.id)}
                            disabled={isUpdating === event.id}
                          >
                            {isUpdating === event.id
                              ? 'Updating...'
                              : 'Cancel registration'}
                          </SecondaryButton>
                        ) : (
                          <PrimaryButton
                            onClick={() => handleRegister(event.id)}
                            disabled={isUpdating === event.id}
                          >
                            {isUpdating === event.id
                              ? 'Registering...'
                              : 'Register'}
                          </PrimaryButton>
                        )}
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </DashboardLayout>
    </AppShell>
  );
}
