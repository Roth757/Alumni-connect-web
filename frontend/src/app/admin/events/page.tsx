'use client';

import Link from 'next/link';
import { useState } from 'react';
import { isAxiosError } from 'axios';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminPageShell } from '@/components/admin/admin-page-shell';
import { formatDateTime } from '@/components/admin/admin-utils';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SectionCard } from '@/components/ui/section-card';
import {
  deleteAdminEvent,
  getAdminEvents,
  publishAdminEvent,
} from '@/lib/admin-api';

export default function EventsManagementPage() {
  const queryClient = useQueryClient();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );

  const { data: events = [], isLoading, error } = useQuery({
    queryKey: ['admin', 'events', { query, statusFilter }],
    queryFn: () =>
      getAdminEvents({ q: query || undefined, status: statusFilter || undefined }),
  });

  const publishMutation = useMutation({
    mutationFn: (id: number) => publishAdminEvent(id),
    onSuccess: () => {
      setMessage({ type: 'success', text: 'Event published.' });
      queryClient.invalidateQueries({ queryKey: ['admin', 'events'] });
    },
    onError: (error) => {
      setMessage({ type: 'error', text: extractError(error, 'Unable to publish event.') });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteAdminEvent(id),
    onSuccess: () => {
      setMessage({ type: 'success', text: 'Event deleted.' });
      queryClient.invalidateQueries({ queryKey: ['admin', 'events'] });
    },
    onError: (error) => {
      setMessage({ type: 'error', text: extractError(error, 'Unable to delete event.') });
    },
  });

  return (
    <AdminPageShell
      title="Events Management"
      subtitle="Create, edit, publish, and remove events from the platform."
      actions={
        <Link href="/admin/events/new">
          <Button>Create Event</Button>
        </Link>
      }
      sideContent={
        <SectionCard title="Event Totals">
          <p className="text-sm text-muted-foreground">Loaded events: {events.length}</p>
        </SectionCard>
      }
    >
      <div className="space-y-4">
        {message ? (
          <AlertBanner variant={message.type === 'error' ? 'error' : 'success'}>
            {message.text}
          </AlertBanner>
        ) : null}

        {error ? (
          <AlertBanner variant="error" title="Unable to load events">
            {extractError(error, 'Unable to fetch events list.')}
          </AlertBanner>
        ) : null}

        <SectionCard title="Filters">
          <div className="grid gap-3 md:grid-cols-[1fr_220px]">
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search title, location, description"
            />
            <select
              className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="">All statuses</option>
              <option value="draft">Draft</option>
              <option value="live">Live</option>
              <option value="completed">Completed</option>
              <option value="canceled">Canceled</option>
            </select>
          </div>
        </SectionCard>

        <SectionCard title="Events">
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading events...</p>
          ) : events.length === 0 ? (
            <p className="text-sm text-muted-foreground">No events found for current filters.</p>
          ) : (
            <div className="space-y-3">
              {events.map((event) => (
                <article key={event.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">{event.title}</p>
                      <p className="text-xs text-slate-500">
                        Status: {event.status} | Category: {event.category}
                      </p>
                      <p className="text-xs text-slate-500">
                        Start: {formatDateTime(event.start_at)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Link href={`/admin/events/${event.id}/edit`}>
                        <Button size="sm" variant="outline">
                          Edit
                        </Button>
                      </Link>
                      {event.status !== 'live' ? (
                        <Button
                          size="sm"
                          onClick={() => publishMutation.mutate(event.id)}
                          disabled={publishMutation.isPending}
                        >
                          Publish
                        </Button>
                      ) : null}
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => deleteMutation.mutate(event.id)}
                        disabled={deleteMutation.isPending}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </AdminPageShell>
  );
}

function extractError(error: unknown, fallback: string) {
  if (isAxiosError(error)) {
    return error.response?.data?.detail || error.response?.data?.error || fallback;
  }
  return fallback;
}
