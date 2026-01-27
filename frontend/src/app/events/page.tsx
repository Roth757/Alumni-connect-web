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

export default function EventsPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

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

  return (
    <AppShell title="Events">
      <DashboardLayout
        rightSidebar={
          <div className="space-y-6">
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
                  <CardTitle className="text-lg text-primary-800">
                    {event.title}
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">
                    {new Date(event.start_at).toLocaleString()}
                    {event.end_at
                      ? ` - ${new Date(event.end_at).toLocaleString()}`
                      : ''}
                  </p>
                </CardHeader>
                <CardContent className="flex h-full flex-col gap-4">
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
                        {isUpdating === event.id ? 'Registering...' : 'Register'}
                      </PrimaryButton>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </DashboardLayout>
    </AppShell>
  );
}
