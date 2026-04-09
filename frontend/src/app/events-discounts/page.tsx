'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Tag } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { EventsDiscountsQuickLinksCard } from '@/components/events-discounts/quick-links-card';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import api from '@/lib/api';
import { useEvents, type EventItem } from '@/lib/hooks/use-api';
import { useProfileMe } from '@/lib/hooks/use-profile-me';

type DiscountOffer = {
  id: number;
  title: string;
  description: string;
  discount_label?: string;
  valid_to: string | null;
  partner_detail?: {
    id: number;
    name: string;
  };
};

const formatDate = (value?: string | null) => {
  if (!value) return 'No expiry';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return 'No expiry';
  return parsed.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

export default function EventsDiscountsOverviewPage() {
  const { data: profileMe } = useProfileMe();
  const { data: upcomingEvents = [] } = useEvents({ timeframe: 'upcoming' });

  const [offers, setOffers] = useState<DiscountOffer[]>([]);
  const [offersError, setOffersError] = useState('');

  useEffect(() => {
    let active = true;

    const loadOffers = async () => {
      try {
        const response = await api.get('/discounts/offers/', {
          params: { limit: 6 },
        });
        if (!active) return;
        setOffers(
          Array.isArray(response.data) ? response.data.slice(0, 6) : []
        );
        setOffersError('');
      } catch {
        if (!active) return;
        setOffers([]);
        setOffersError('Unable to load partner discounts right now.');
      }
    };

    void loadOffers();
    return () => {
      active = false;
    };
  }, []);

  const featuredEvents = useMemo(
    () => upcomingEvents.slice(0, 4),
    [upcomingEvents]
  );
  const role = profileMe?.profile?.role || null;

  return (
    <AppShell title="Events & discounts">
      <div className="min-h-full bg-[#F3F4F6] px-4 pb-10 md:px-6 xl:px-8">
        <div className="mx-auto mt-6 grid w-full max-w-[1280px] gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <main className="space-y-4">
            <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
              <CardContent className="space-y-4 p-6">
                <div>
                  <h1 className="text-2xl font-semibold text-slate-900">
                    Events & Discounts
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">
                    Access alumni-only event invitations and exclusive partner
                    perks in one place.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link href="/discounts">
                    <Button className="h-10 rounded-full bg-primary-800 px-5 text-white hover:bg-primary-900">
                      Explore discounts
                    </Button>
                  </Link>
                  <Link href="/news?style=event">
                    <Button
                      variant="outline"
                      className="h-10 rounded-full border-[#D1D5DB] px-5"
                    >
                      Browse events
                    </Button>
                  </Link>
                  <Link href="/events/registrations">
                    <Button
                      variant="outline"
                      className="h-10 rounded-full border-[#D1D5DB] px-5"
                    >
                      My confirmations
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>

            <div className="grid gap-4 md:grid-cols-2">
              <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base font-semibold text-slate-900">
                    Featured discounts
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 pt-0">
                  {offersError ? (
                    <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                      {offersError}
                    </p>
                  ) : offers.length === 0 ? (
                    <p className="rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-slate-500">
                      No active discounts available.
                    </p>
                  ) : (
                    offers.map((offer) => (
                      <Link
                        key={offer.id}
                        href="/discounts"
                        className="block rounded-lg border border-[#E5E7EB] px-3 py-2 transition-colors hover:bg-slate-50"
                      >
                        <p className="text-sm font-medium text-slate-900">
                          {offer.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {offer.partner_detail?.name || 'Partner'} •{' '}
                          {offer.discount_label || 'Special offer'}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Expires {formatDate(offer.valid_to)}
                        </p>
                      </Link>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base font-semibold text-slate-900">
                    Upcoming events
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 pt-0">
                  {featuredEvents.length === 0 ? (
                    <p className="rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-slate-500">
                      No upcoming alumni events right now.
                    </p>
                  ) : (
                    featuredEvents.map((event: EventItem) => (
                      <Link
                        key={event.id}
                        href="/news?style=event"
                        className="block rounded-lg border border-[#E5E7EB] px-3 py-2 transition-colors hover:bg-slate-50"
                      >
                        <p className="text-sm font-medium text-slate-900">
                          {event.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {new Date(event.start_at).toLocaleString()}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {event.location || 'Location announced soon'}
                        </p>
                      </Link>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardContent className="flex items-start gap-3 p-5">
                  <Tag className="mt-0.5 h-5 w-5 text-primary-700" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Discount favorites
                    </p>
                    <p className="mt-1 text-sm text-slate-600">
                      Save offers to your favorites and redeem them before
                      expiry.
                    </p>
                  </div>
                </CardContent>
              </Card>
              <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardContent className="flex items-start gap-3 p-5">
                  <CalendarDays className="mt-0.5 h-5 w-5 text-primary-700" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Event check-in confirmation
                    </p>
                    <p className="mt-1 text-sm text-slate-600">
                      Every event registration includes a QR token and
                      confirmation code for check-in.
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </main>

          <aside className="space-y-4">
            <EventsDiscountsQuickLinksCard role={role} />
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
