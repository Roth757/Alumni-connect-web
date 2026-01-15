'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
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
      <section className="container mx-auto px-4 pb-12">
        <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Events</h2>
            <p className="mt-2 text-sm text-slate-600">
              Register for alumni events, reunions, and networking sessions.
            </p>
          </div>
          <Link href="/news">
            <Button variant="outline">Back to news</Button>
          </Link>
        </div>

        {errorMessage ? (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {errorMessage}
          </div>
        ) : null}

        {isLoading ? (
          <div className="rounded-lg border border-gray-200 bg-white p-6 text-sm text-gray-600">
            Loading events...
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {events.length === 0 ? (
              <Card>
                <CardContent className="p-6 text-sm text-gray-600">
                  No events are scheduled at the moment.
                </CardContent>
              </Card>
            ) : (
              events.map((event) => (
                <Card key={event.id} className="flex h-full flex-col">
                  <CardHeader>
                    <CardTitle className="text-lg text-primary-800">
                      {event.title}
                    </CardTitle>
                    <p className="text-xs text-gray-500">
                      {new Date(event.start_at).toLocaleString()}
                      {event.end_at
                        ? ` - ${new Date(event.end_at).toLocaleString()}`
                        : ''}
                    </p>
                  </CardHeader>
                  <CardContent className="flex h-full flex-col gap-4">
                    <p className="text-sm text-gray-700">
                      {event.description || 'No event description provided.'}
                    </p>
                    <div className="text-sm text-gray-600">
                      <p>
                        Location:{' '}
                        <span className="font-medium text-gray-800">
                          {event.location || 'AUPP campus'}
                        </span>
                      </p>
                      <p>
                        Registered:{' '}
                        <span className="font-medium text-gray-800">
                          {event.registration_count}
                        </span>
                      </p>
                      {event.spots_remaining !== null ? (
                        <p>
                          Spots remaining:{' '}
                          <span className="font-medium text-gray-800">
                            {event.spots_remaining}
                          </span>
                        </p>
                      ) : null}
                    </div>
                    <div className="mt-auto">
                      {event.is_registered ? (
                        <Button
                          variant="outline"
                          onClick={() => handleCancel(event.id)}
                          disabled={isUpdating === event.id}
                        >
                          {isUpdating === event.id
                            ? 'Updating...'
                            : 'Cancel registration'}
                        </Button>
                      ) : (
                        <Button
                          className="bg-primary-800 hover:bg-primary-900"
                          onClick={() => handleRegister(event.id)}
                          disabled={isUpdating === event.id}
                        >
                          {isUpdating === event.id ? 'Registering...' : 'Register'}
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        )}
      </section>
    </AppShell>
  );
}
