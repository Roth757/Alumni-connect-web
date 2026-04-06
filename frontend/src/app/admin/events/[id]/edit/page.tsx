'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { isAxiosError } from 'axios';
import { useMutation, useQuery } from '@tanstack/react-query';
import { AdminPageShell } from '@/components/admin/admin-page-shell';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SectionCard } from '@/components/ui/section-card';
import { getAdminEvent, publishAdminEvent, updateAdminEvent } from '@/lib/admin-api';

export default function EditEventPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const eventId = Number(params?.id || 0);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');
  const [category, setCategory] = useState<'general' | 'reunion' | 'networking' | 'workshop'>('general');
  const [capacity, setCapacity] = useState('');
  const [fee, setFee] = useState('0');
  const [currency, setCurrency] = useState('USD');
  const [status, setStatus] = useState<'draft' | 'live' | 'completed' | 'canceled'>('draft');
  const [error, setError] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'events', eventId, 'detail'],
    queryFn: () => getAdminEvent(eventId),
    enabled: Number.isFinite(eventId) && eventId > 0,
  });

  useEffect(() => {
    if (!data) return;
    setTitle(data.title || '');
    setDescription(data.description || '');
    setLocation(data.location || '');
    setStartAt(toLocalInputDateTime(data.start_at));
    setEndAt(toLocalInputDateTime(data.end_at));
    setCategory(data.category || 'general');
    setCapacity(data.capacity != null ? String(data.capacity) : '');
    setFee(String(data.registration_fee || '0'));
    setCurrency(data.registration_currency || 'USD');
    setStatus(data.status || 'draft');
  }, [data]);

  const updateMutation = useMutation({
    mutationFn: () =>
      updateAdminEvent(eventId, {
        title,
        description,
        location,
        start_at: startAt ? new Date(startAt).toISOString() : undefined,
        end_at: endAt ? new Date(endAt).toISOString() : null,
        category,
        capacity: capacity ? Number(capacity) : null,
        registration_fee: fee,
        registration_currency: currency,
        status,
      }),
    onSuccess: () => {
      router.push('/admin/events');
    },
    onError: (error) => {
      setError(extractError(error, 'Unable to update event.'));
    },
  });

  const publishMutation = useMutation({
    mutationFn: () => publishAdminEvent(eventId),
    onSuccess: () => {
      router.push('/admin/events');
    },
    onError: (error) => {
      setError(extractError(error, 'Unable to publish event.'));
    },
  });

  return (
    <AdminPageShell
      title="Edit Event"
      subtitle="Update an existing event and control publication status."
      actions={
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => publishMutation.mutate()}>
            Publish
          </Button>
          <Button
            onClick={() => updateMutation.mutate()}
            disabled={!title.trim() || !startAt || updateMutation.isPending}
          >
            {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      }
    >
      <SectionCard>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading event...</p>
        ) : (
          <div className="space-y-4">
            {error ? <AlertBanner variant="error">{error}</AlertBanner> : null}

            <div>
              <label className="text-sm font-medium text-slate-700">Title</label>
              <Input value={title} onChange={(event) => setTitle(event.target.value)} />
            </div>

            <div>
              <label className="text-sm font-medium text-slate-700">Description</label>
              <textarea
                className="mt-1 min-h-[180px] w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </div>

            <div>
              <label className="text-sm font-medium text-slate-700">Location</label>
              <Input value={location} onChange={(event) => setLocation(event.target.value)} />
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label className="text-sm font-medium text-slate-700">Start</label>
                <Input
                  type="datetime-local"
                  value={startAt}
                  onChange={(event) => setStartAt(event.target.value)}
                />
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700">End</label>
                <Input
                  type="datetime-local"
                  value={endAt}
                  onChange={(event) => setEndAt(event.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              <div>
                <label className="text-sm font-medium text-slate-700">Category</label>
                <select
                  className="mt-1 h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                  value={category}
                  onChange={(event) =>
                    setCategory(
                      event.target.value as 'general' | 'reunion' | 'networking' | 'workshop'
                    )
                  }
                >
                  <option value="general">General</option>
                  <option value="reunion">Reunion</option>
                  <option value="networking">Networking</option>
                  <option value="workshop">Workshop</option>
                </select>
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700">Capacity</label>
                <Input
                  type="number"
                  value={capacity}
                  onChange={(event) => setCapacity(event.target.value)}
                />
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700">Status</label>
                <select
                  className="mt-1 h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                  value={status}
                  onChange={(event) =>
                    setStatus(
                      event.target.value as 'draft' | 'live' | 'completed' | 'canceled'
                    )
                  }
                >
                  <option value="draft">Draft</option>
                  <option value="live">Live</option>
                  <option value="completed">Completed</option>
                  <option value="canceled">Canceled</option>
                </select>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label className="text-sm font-medium text-slate-700">Registration Fee</label>
                <Input value={fee} onChange={(event) => setFee(event.target.value)} />
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700">Currency</label>
                <Input
                  value={currency}
                  onChange={(event) => setCurrency(event.target.value.toUpperCase())}
                />
              </div>
            </div>
          </div>
        )}
      </SectionCard>
    </AdminPageShell>
  );
}

function toLocalInputDateTime(value?: string | null) {
  if (!value) return '';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';
  const offset = parsed.getTimezoneOffset();
  const local = new Date(parsed.getTime() - offset * 60 * 1000);
  return local.toISOString().slice(0, 16);
}

function extractError(error: unknown, fallback: string) {
  if (isAxiosError(error)) {
    return error.response?.data?.detail || error.response?.data?.error || fallback;
  }
  return fallback;
}
