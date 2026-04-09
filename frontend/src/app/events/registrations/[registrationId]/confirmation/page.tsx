'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AlertCircle, CalendarDays, MapPin, ReceiptText } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { EventsDiscountsQuickLinksCard } from '@/components/events-discounts/quick-links-card';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import api from '@/lib/api';
import { useProfileMe } from '@/lib/hooks/use-profile-me';

type ConfirmationPayload = {
  registration: {
    id: number;
    status: string;
    confirmation_code: string | null;
    qr_token: string | null;
    checked_in_at: string | null;
  };
  event?: {
    id: number;
    title: string;
    start_at: string;
    location: string;
  };
  confirmation_code?: string | null;
  qr_token?: string | null;
};

export default function EventConfirmationPage() {
  const params = useParams<{ registrationId: string }>();
  const registrationId = Number(params?.registrationId);
  const { data: profileMe } = useProfileMe();

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [payload, setPayload] = useState<ConfirmationPayload | null>(null);

  useEffect(() => {
    if (!Number.isFinite(registrationId) || registrationId <= 0) {
      setErrorMessage('Invalid registration id.');
      setIsLoading(false);
      return;
    }

    let active = true;

    const load = async () => {
      setIsLoading(true);
      try {
        const response = await api.get(
          `/event-registrations/${registrationId}/confirmation/`
        );
        if (!active) return;
        setPayload(response.data || null);
        setErrorMessage('');
      } catch {
        if (!active) return;
        setErrorMessage('Unable to load this confirmation.');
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
  }, [registrationId]);

  const role = profileMe?.profile?.role || null;
  const confirmationCode =
    payload?.confirmation_code || payload?.registration?.confirmation_code;
  const qrToken = payload?.qr_token || payload?.registration?.qr_token;

  return (
    <AppShell title="Event confirmation">
      <div className="min-h-full bg-[#F3F4F6] px-4 pb-10 md:px-6 xl:px-8">
        <div className="mx-auto mt-6 grid w-full max-w-[1280px] gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <main className="space-y-4">
            <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
              <CardHeader className="pb-2">
                <CardTitle className="text-xl font-semibold text-slate-900">
                  Event check-in confirmation
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 pt-0">
                {isLoading ? (
                  <p className="text-sm text-slate-500">
                    Loading confirmation...
                  </p>
                ) : errorMessage ? (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                    {errorMessage}
                  </div>
                ) : payload ? (
                  <>
                    <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
                      <p className="text-xs uppercase tracking-wide text-slate-500">
                        Confirmation code
                      </p>
                      <p className="mt-1 text-2xl font-semibold tracking-wide text-slate-900">
                        {confirmationCode || 'Pending'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
                      <p className="text-xs uppercase tracking-wide text-slate-500">
                        QR token
                      </p>
                      <p className="mt-1 break-all font-mono text-xs text-slate-700">
                        {qrToken || 'Pending'}
                      </p>
                    </div>
                    <div className="space-y-1 text-sm text-slate-600">
                      <p className="inline-flex items-center gap-2">
                        <CalendarDays className="h-4 w-4 text-slate-500" />
                        {payload.event?.start_at
                          ? new Date(payload.event.start_at).toLocaleString()
                          : 'Date pending'}
                      </p>
                      <p className="inline-flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-slate-500" />
                        {payload.event?.location || 'Location announced soon'}
                      </p>
                      <p className="inline-flex items-center gap-2">
                        <ReceiptText className="h-4 w-4 text-slate-500" />
                        Status: {payload.registration?.status || 'registered'}
                      </p>
                    </div>
                    <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700">
                      Bring this screen or your confirmation code to the event
                      check-in desk.
                    </p>
                  </>
                ) : null}

                <div className="flex flex-wrap gap-2">
                  <Link href="/events/registrations">
                    <Button
                      variant="outline"
                      className="h-10 rounded-full border-[#D1D5DB] px-5"
                    >
                      Back to confirmations
                    </Button>
                  </Link>
                  <Link href="/news?style=event">
                    <Button className="h-10 rounded-full bg-primary-800 px-5 text-white hover:bg-primary-900">
                      Browse events
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>

            {!isLoading && !payload && !errorMessage ? (
              <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardContent className="flex items-center gap-2 p-4 text-sm text-slate-500">
                  <AlertCircle className="h-4 w-4" />
                  Confirmation not found.
                </CardContent>
              </Card>
            ) : null}
          </main>

          <aside className="space-y-4">
            <EventsDiscountsQuickLinksCard role={role} />
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
