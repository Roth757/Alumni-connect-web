'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, QrCode } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { EventsDiscountsQuickLinksCard } from '@/components/events-discounts/quick-links-card';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import api from '@/lib/api';
import { useProfileMe } from '@/lib/hooks/use-profile-me';

type RegistrationItem = {
  id: number;
  status: 'registered' | 'canceled' | 'attended' | 'waitlisted' | string;
  confirmation_code: string | null;
  qr_token: string | null;
  checked_in_at: string | null;
  created_at: string;
  event_detail?: {
    id: number;
    title: string;
    start_at: string;
    location: string;
  };
};

const statusClass = (status: RegistrationItem['status']) => {
  if (status === 'attended')
    return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  if (status === 'canceled') return 'border-rose-200 bg-rose-50 text-rose-700';
  if (status === 'waitlisted')
    return 'border-amber-200 bg-amber-50 text-amber-700';
  return 'border-sky-200 bg-sky-50 text-sky-700';
};

const toStatusLabel = (status: string) =>
  status
    .replaceAll('_', ' ')
    .split(' ')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');

export default function EventRegistrationsPage() {
  const { data: profileMe } = useProfileMe();
  const [isLoading, setIsLoading] = useState(true);
  const [registrations, setRegistrations] = useState<RegistrationItem[]>([]);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let active = true;

    const load = async () => {
      setIsLoading(true);
      try {
        const response = await api.get('/event-registrations/');
        if (!active) return;
        setRegistrations(Array.isArray(response.data) ? response.data : []);
        setErrorMessage('');
      } catch {
        if (!active) return;
        setErrorMessage('Unable to load your event confirmations.');
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, []);

  const role = profileMe?.profile?.role || null;

  return (
    <AppShell title="Event confirmations">
      <div className="min-h-full bg-[#F3F4F6] px-4 pb-10 md:px-6 xl:px-8">
        <div className="mx-auto mt-6 grid w-full max-w-[1280px] gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <main className="space-y-4">
            <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
              <CardContent className="p-6">
                <h1 className="text-2xl font-semibold text-slate-900">
                  My event confirmations
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  Use confirmation details or QR token for event check-in.
                </p>
              </CardContent>
            </Card>

            {errorMessage ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {errorMessage}
              </div>
            ) : null}

            {isLoading ? (
              <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardContent className="p-6 text-sm text-slate-500">
                  Loading confirmations...
                </CardContent>
              </Card>
            ) : registrations.length === 0 ? (
              <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardContent className="flex flex-col items-center gap-3 p-6 text-center">
                  <AlertCircle className="h-5 w-5 text-slate-400" />
                  <div>
                    <p className="text-base font-semibold text-slate-900">
                      No event registrations yet
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      Register for an event to receive check-in confirmation.
                    </p>
                  </div>
                  <Link href="/news?style=event">
                    <Button className="h-10 rounded-full bg-primary-800 px-5 text-white hover:bg-primary-900">
                      Browse events
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            ) : (
              registrations.map((registration) => (
                <Card
                  key={registration.id}
                  className="rounded-xl border border-[#E5E7EB] shadow-none"
                >
                  <CardHeader className="pb-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <CardTitle className="text-base font-semibold text-slate-900">
                        {registration.event_detail?.title ||
                          'Event registration'}
                      </CardTitle>
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusClass(
                          registration.status
                        )}`}
                      >
                        {toStatusLabel(registration.status)}
                      </span>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3 pt-0">
                    <p className="text-sm text-slate-600">
                      {registration.event_detail?.start_at
                        ? new Date(
                            registration.event_detail.start_at
                          ).toLocaleString()
                        : 'Date pending'}
                      {' • '}
                      {registration.event_detail?.location ||
                        'Location announced soon'}
                    </p>
                    <div className="rounded-lg border border-[#E5E7EB] bg-slate-50 px-3 py-2">
                      <p className="text-xs uppercase tracking-wide text-slate-500">
                        Confirmation code
                      </p>
                      <p className="mt-1 text-base font-semibold text-slate-900">
                        {registration.confirmation_code || 'Pending'}
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#E5E7EB] bg-slate-50 px-3 py-2">
                      <p className="text-xs uppercase tracking-wide text-slate-500">
                        QR token
                      </p>
                      <p className="mt-1 break-all font-mono text-xs text-slate-700">
                        {registration.qr_token || 'Pending'}
                      </p>
                    </div>
                    {registration.checked_in_at ? (
                      <p className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" />
                        Checked in at{' '}
                        {new Date(registration.checked_in_at).toLocaleString()}
                      </p>
                    ) : null}
                    <Link
                      href={`/events/registrations/${registration.id}/confirmation`}
                    >
                      <Button
                        variant="outline"
                        className="h-9 rounded-full border-[#D1D5DB]"
                      >
                        <QrCode className="mr-2 h-4 w-4" />
                        Open confirmation card
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              ))
            )}
          </main>

          <aside className="space-y-4">
            <EventsDiscountsQuickLinksCard role={role} />
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
