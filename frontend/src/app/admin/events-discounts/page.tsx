'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { AppShell } from '@/components/layout/app-shell';
import { EventsDiscountsQuickLinksCard } from '@/components/events-discounts/quick-links-card';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import api from '@/lib/api';
import { useEvents, type EventItem } from '@/lib/hooks/use-api';
import { useProfileMe } from '@/lib/hooks/use-profile-me';

type Partner = {
  id: number;
  name: string;
  description: string;
  website_url: string;
  is_active: boolean;
};

type DiscountOffer = {
  id: number;
  partner: number;
  title: string;
  description: string;
  terms: string;
  code: string;
  discount_type: 'percentage' | 'fixed_value' | 'offer';
  discount_percentage: string | number | null;
  discount_value: string | number | null;
  discount_currency: string;
  valid_from: string | null;
  valid_to: string | null;
  is_active: boolean;
  discount_label?: string;
  partner_detail?: Partner;
};

type CheckInResponse = {
  message?: string;
  confirmation_code?: string;
  checked_in_at?: string;
  id?: number;
};

const parseError = (error: unknown, fallback: string) => {
  if (!axios.isAxiosError(error)) return fallback;
  const detail = error.response?.data?.detail;
  const custom = error.response?.data?.error;
  if (typeof detail === 'string' && detail) return detail;
  if (typeof custom === 'string' && custom) return custom;
  return fallback;
};

export default function AdminEventsDiscountsPage() {
  const { data: profileMe } = useProfileMe();
  const role = profileMe?.profile?.role || '';
  const canManageDiscounts = role === 'admin' || role === 'moderator';
  const canCheckIn =
    role === 'admin' || role === 'moderator' || role === 'staff';

  const { data: events = [] } = useEvents({}, canCheckIn);

  const [partners, setPartners] = useState<Partner[]>([]);
  const [offers, setOffers] = useState<DiscountOffer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [isSavingPartner, setIsSavingPartner] = useState(false);
  const [isSavingOffer, setIsSavingOffer] = useState(false);
  const [isCheckingIn, setIsCheckingIn] = useState(false);

  const [partnerForm, setPartnerForm] = useState({
    name: '',
    description: '',
    website_url: '',
    is_active: true,
  });

  const [offerForm, setOfferForm] = useState({
    partner: '',
    title: '',
    description: '',
    terms: '',
    code: '',
    discount_type: 'percentage' as DiscountOffer['discount_type'],
    discount_percentage: '',
    discount_value: '',
    discount_currency: 'USD',
    valid_from: '',
    valid_to: '',
    is_active: true,
  });

  const [checkInForm, setCheckInForm] = useState({
    event: '',
    confirmation_code: '',
    qr_token: '',
    notes: '',
  });
  const [checkInResult, setCheckInResult] = useState<CheckInResponse | null>(
    null
  );

  const loadData = async () => {
    setIsLoading(true);
    setErrorMessage('');

    try {
      const [partnersResponse, offersResponse] = await Promise.all([
        api.get('/partners/'),
        api.get('/discounts/offers/'),
      ]);
      setPartners(
        Array.isArray(partnersResponse.data) ? partnersResponse.data : []
      );
      setOffers(Array.isArray(offersResponse.data) ? offersResponse.data : []);
    } catch (error) {
      setErrorMessage(
        parseError(error, 'Unable to load admin Events & Discounts data.')
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!canManageDiscounts && !canCheckIn) {
      setIsLoading(false);
      return;
    }
    void loadData();
  }, [canManageDiscounts, canCheckIn]);

  const partnerOptions = useMemo(
    () => partners.filter((partner) => partner.is_active),
    [partners]
  );

  const handleCreatePartner = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canManageDiscounts) return;

    setIsSavingPartner(true);
    setErrorMessage('');
    setSuccessMessage('');

    try {
      await api.post('/partners/', {
        name: partnerForm.name.trim(),
        description: partnerForm.description.trim(),
        website_url: partnerForm.website_url.trim(),
        is_active: partnerForm.is_active,
      });
      setPartnerForm({
        name: '',
        description: '',
        website_url: '',
        is_active: true,
      });
      setSuccessMessage('Partner company added.');
      await loadData();
    } catch (error) {
      setErrorMessage(parseError(error, 'Unable to create partner company.'));
    } finally {
      setIsSavingPartner(false);
    }
  };

  const handleCreateOffer = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canManageDiscounts) return;

    setIsSavingOffer(true);
    setErrorMessage('');
    setSuccessMessage('');

    try {
      await api.post('/discounts/offers/', {
        partner: Number(offerForm.partner),
        title: offerForm.title.trim(),
        description: offerForm.description.trim(),
        terms: offerForm.terms.trim(),
        code: offerForm.code.trim(),
        discount_type: offerForm.discount_type,
        discount_percentage:
          offerForm.discount_type === 'percentage' &&
          offerForm.discount_percentage
            ? Number(offerForm.discount_percentage)
            : null,
        discount_value:
          offerForm.discount_type === 'fixed_value' && offerForm.discount_value
            ? Number(offerForm.discount_value)
            : null,
        discount_currency:
          offerForm.discount_currency.trim().toUpperCase() || 'USD',
        valid_from: offerForm.valid_from || null,
        valid_to: offerForm.valid_to || null,
        is_active: offerForm.is_active,
      });
      setOfferForm((previous) => ({
        ...previous,
        title: '',
        description: '',
        terms: '',
        code: '',
        discount_percentage: '',
        discount_value: '',
        valid_from: '',
        valid_to: '',
      }));
      setSuccessMessage('Discount offer created.');
      await loadData();
    } catch (error) {
      setErrorMessage(parseError(error, 'Unable to create discount offer.'));
    } finally {
      setIsSavingOffer(false);
    }
  };

  const handleCheckIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canCheckIn) return;

    setIsCheckingIn(true);
    setErrorMessage('');
    setSuccessMessage('');
    setCheckInResult(null);

    try {
      const payload: Record<string, unknown> = {
        event: checkInForm.event ? Number(checkInForm.event) : undefined,
        notes: checkInForm.notes.trim() || undefined,
      };
      if (checkInForm.confirmation_code.trim()) {
        payload.confirmation_code = checkInForm.confirmation_code
          .trim()
          .toUpperCase();
      }
      if (checkInForm.qr_token.trim()) {
        payload.qr_token = checkInForm.qr_token.trim();
      }

      const response = await api.post(
        '/event-registrations/check-in/',
        payload
      );
      setCheckInResult(response.data || null);
      setSuccessMessage(
        response.data?.message || 'Attendee checked in successfully.'
      );
    } catch (error) {
      setErrorMessage(parseError(error, 'Unable to process check-in.'));
    } finally {
      setIsCheckingIn(false);
    }
  };

  if (!canManageDiscounts && !canCheckIn) {
    return (
      <AppShell title="Events & discounts admin">
        <div className="min-h-full bg-[#F3F4F6] px-4 pb-10 md:px-6 xl:px-8">
          <div className="mx-auto mt-6 grid w-full max-w-[1280px] gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
            <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
              <CardContent className="p-6 text-sm text-slate-600">
                You do not have access to this page.
              </CardContent>
            </Card>
            <aside className="space-y-4">
              <EventsDiscountsQuickLinksCard role={role} />
            </aside>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell title="Events & discounts admin">
      <div className="min-h-full bg-[#F3F4F6] px-4 pb-10 md:px-6 xl:px-8">
        <div className="mx-auto mt-6 grid w-full max-w-[1320px] gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <main className="space-y-4">
            <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
              <CardContent className="space-y-3 p-6">
                <h1 className="text-2xl font-semibold text-slate-900">
                  Events & Discounts Admin
                </h1>
                <p className="text-sm text-slate-600">
                  Add partner companies, publish alumni discounts, and process
                  event check-ins.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link href="/events-discounts">
                    <Button
                      variant="outline"
                      className="h-9 rounded-full border-[#D1D5DB]"
                    >
                      Open events & discounts
                    </Button>
                  </Link>
                  <Link href="/news?style=event">
                    <Button
                      variant="outline"
                      className="h-9 rounded-full border-[#D1D5DB]"
                    >
                      Open events
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>

            {errorMessage ? (
              <AlertBanner variant="error" title="Action failed">
                {errorMessage}
              </AlertBanner>
            ) : null}
            {successMessage ? (
              <AlertBanner variant="success" title="Done">
                {successMessage}
              </AlertBanner>
            ) : null}

            {canManageDiscounts ? (
              <div className="grid gap-4 xl:grid-cols-2">
                <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base font-semibold text-slate-900">
                      Add partner company
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <form className="space-y-3" onSubmit={handleCreatePartner}>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600">
                          Company name
                        </label>
                        <Input
                          value={partnerForm.name}
                          onChange={(event) =>
                            setPartnerForm((previous) => ({
                              ...previous,
                              name: event.target.value,
                            }))
                          }
                          placeholder="Partner company name"
                          required
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600">
                          Description
                        </label>
                        <textarea
                          value={partnerForm.description}
                          onChange={(event) =>
                            setPartnerForm((previous) => ({
                              ...previous,
                              description: event.target.value,
                            }))
                          }
                          className="min-h-24 w-full rounded-md border border-[#D1D5DB] bg-white px-3 py-2 text-sm"
                          placeholder="What alumni members can expect from this partner"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600">
                          Website
                        </label>
                        <Input
                          value={partnerForm.website_url}
                          onChange={(event) =>
                            setPartnerForm((previous) => ({
                              ...previous,
                              website_url: event.target.value,
                            }))
                          }
                          placeholder="https://partner.example"
                        />
                      </div>
                      <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                        <input
                          type="checkbox"
                          checked={partnerForm.is_active}
                          onChange={(event) =>
                            setPartnerForm((previous) => ({
                              ...previous,
                              is_active: event.target.checked,
                            }))
                          }
                        />
                        Active partner
                      </label>
                      <Button
                        type="submit"
                        disabled={isSavingPartner || !partnerForm.name.trim()}
                        className="h-10 rounded-full bg-primary-800 px-5 text-white hover:bg-primary-900"
                      >
                        {isSavingPartner ? 'Saving...' : 'Add partner'}
                      </Button>
                    </form>
                  </CardContent>
                </Card>

                <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base font-semibold text-slate-900">
                      Current partners
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 pt-0 text-sm">
                    {isLoading ? (
                      <p className="text-slate-500">Loading partners...</p>
                    ) : partners.length === 0 ? (
                      <p className="text-slate-500">No partners yet.</p>
                    ) : (
                      partners.map((partner) => (
                        <div
                          key={partner.id}
                          className="rounded-lg border border-[#E5E7EB] px-3 py-2"
                        >
                          <p className="font-medium text-slate-900">
                            {partner.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {partner.website_url || 'No website'}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {partner.is_active ? 'Active' : 'Inactive'}
                          </p>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              </div>
            ) : null}

            {canManageDiscounts ? (
              <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base font-semibold text-slate-900">
                    Create discount offer
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 pt-0">
                  <form
                    className="grid gap-3 md:grid-cols-2"
                    onSubmit={handleCreateOffer}
                  >
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Partner company
                      </label>
                      <select
                        value={offerForm.partner}
                        onChange={(event) =>
                          setOfferForm((previous) => ({
                            ...previous,
                            partner: event.target.value,
                          }))
                        }
                        className="h-10 w-full rounded-md border border-[#D1D5DB] bg-white px-3 text-sm"
                        required
                      >
                        <option value="">Select partner</option>
                        {partnerOptions.map((partner) => (
                          <option key={partner.id} value={partner.id}>
                            {partner.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Offer title
                      </label>
                      <Input
                        value={offerForm.title}
                        onChange={(event) =>
                          setOfferForm((previous) => ({
                            ...previous,
                            title: event.target.value,
                          }))
                        }
                        placeholder="15% off annual membership"
                        required
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Discount type
                      </label>
                      <select
                        value={offerForm.discount_type}
                        onChange={(event) =>
                          setOfferForm((previous) => ({
                            ...previous,
                            discount_type: event.target
                              .value as DiscountOffer['discount_type'],
                          }))
                        }
                        className="h-10 w-full rounded-md border border-[#D1D5DB] bg-white px-3 text-sm"
                      >
                        <option value="percentage">Percentage</option>
                        <option value="fixed_value">Fixed value</option>
                        <option value="offer">Special offer text only</option>
                      </select>
                    </div>
                    {offerForm.discount_type === 'percentage' ? (
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600">
                          Discount %
                        </label>
                        <Input
                          type="number"
                          min="0.01"
                          max="100"
                          step="0.01"
                          value={offerForm.discount_percentage}
                          onChange={(event) =>
                            setOfferForm((previous) => ({
                              ...previous,
                              discount_percentage: event.target.value,
                            }))
                          }
                          required
                        />
                      </div>
                    ) : null}
                    {offerForm.discount_type === 'fixed_value' ? (
                      <>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-600">
                            Discount value
                          </label>
                          <Input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={offerForm.discount_value}
                            onChange={(event) =>
                              setOfferForm((previous) => ({
                                ...previous,
                                discount_value: event.target.value,
                              }))
                            }
                            required
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-600">
                            Currency
                          </label>
                          <Input
                            value={offerForm.discount_currency}
                            onChange={(event) =>
                              setOfferForm((previous) => ({
                                ...previous,
                                discount_currency: event.target.value,
                              }))
                            }
                            placeholder="USD"
                            maxLength={3}
                          />
                        </div>
                      </>
                    ) : null}
                    <div className="md:col-span-2">
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Offer description
                      </label>
                      <textarea
                        value={offerForm.description}
                        onChange={(event) =>
                          setOfferForm((previous) => ({
                            ...previous,
                            description: event.target.value,
                          }))
                        }
                        className="min-h-24 w-full rounded-md border border-[#D1D5DB] bg-white px-3 py-2 text-sm"
                        placeholder="Explain what alumni get from this discount"
                        required
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Terms
                      </label>
                      <textarea
                        value={offerForm.terms}
                        onChange={(event) =>
                          setOfferForm((previous) => ({
                            ...previous,
                            terms: event.target.value,
                          }))
                        }
                        className="min-h-20 w-full rounded-md border border-[#D1D5DB] bg-white px-3 py-2 text-sm"
                        placeholder="Eligibility, exclusions, and redemption conditions"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Promo code
                      </label>
                      <Input
                        value={offerForm.code}
                        onChange={(event) =>
                          setOfferForm((previous) => ({
                            ...previous,
                            code: event.target.value,
                          }))
                        }
                        placeholder="ALUMNI25"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Valid from
                      </label>
                      <Input
                        type="date"
                        value={offerForm.valid_from}
                        onChange={(event) =>
                          setOfferForm((previous) => ({
                            ...previous,
                            valid_from: event.target.value,
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Expiration date
                      </label>
                      <Input
                        type="date"
                        value={offerForm.valid_to}
                        onChange={(event) =>
                          setOfferForm((previous) => ({
                            ...previous,
                            valid_to: event.target.value,
                          }))
                        }
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                        <input
                          type="checkbox"
                          checked={offerForm.is_active}
                          onChange={(event) =>
                            setOfferForm((previous) => ({
                              ...previous,
                              is_active: event.target.checked,
                            }))
                          }
                        />
                        Active offer
                      </label>
                    </div>
                    <div className="md:col-span-2">
                      <Button
                        type="submit"
                        disabled={
                          isSavingOffer ||
                          !offerForm.partner ||
                          !offerForm.title.trim() ||
                          !offerForm.description.trim()
                        }
                        className="h-10 rounded-full bg-primary-800 px-5 text-white hover:bg-primary-900"
                      >
                        {isSavingOffer ? 'Saving...' : 'Create discount'}
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            ) : null}

            <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold text-slate-900">
                  Event check-in
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 pt-0">
                {!canCheckIn ? (
                  <p className="text-sm text-slate-500">
                    Staff, admins, and moderators can process check-in.
                  </p>
                ) : (
                  <form
                    className="grid gap-3 md:grid-cols-2"
                    onSubmit={handleCheckIn}
                  >
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Event
                      </label>
                      <select
                        value={checkInForm.event}
                        onChange={(event) =>
                          setCheckInForm((previous) => ({
                            ...previous,
                            event: event.target.value,
                          }))
                        }
                        className="h-10 w-full rounded-md border border-[#D1D5DB] bg-white px-3 text-sm"
                      >
                        <option value="">Any event</option>
                        {events.map((event: EventItem) => (
                          <option key={event.id} value={event.id}>
                            {event.title}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Confirmation code
                      </label>
                      <Input
                        value={checkInForm.confirmation_code}
                        onChange={(event) =>
                          setCheckInForm((previous) => ({
                            ...previous,
                            confirmation_code: event.target.value,
                          }))
                        }
                        placeholder="EVT-ABCDEFGH"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        QR token (optional)
                      </label>
                      <Input
                        value={checkInForm.qr_token}
                        onChange={(event) =>
                          setCheckInForm((previous) => ({
                            ...previous,
                            qr_token: event.target.value,
                          }))
                        }
                        placeholder="UUID token from attendee confirmation"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Notes
                      </label>
                      <textarea
                        value={checkInForm.notes}
                        onChange={(event) =>
                          setCheckInForm((previous) => ({
                            ...previous,
                            notes: event.target.value,
                          }))
                        }
                        className="min-h-20 w-full rounded-md border border-[#D1D5DB] bg-white px-3 py-2 text-sm"
                        placeholder="Optional notes"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <Button
                        type="submit"
                        disabled={
                          isCheckingIn ||
                          (!checkInForm.confirmation_code.trim() &&
                            !checkInForm.qr_token.trim())
                        }
                        className="h-10 rounded-full bg-primary-800 px-5 text-white hover:bg-primary-900"
                      >
                        {isCheckingIn ? 'Checking in...' : 'Check in attendee'}
                      </Button>
                    </div>
                  </form>
                )}

                {checkInResult ? (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                    <p>{checkInResult.message || 'Check-in completed.'}</p>
                    {checkInResult.confirmation_code ? (
                      <p className="mt-1 text-xs">
                        Code: {checkInResult.confirmation_code}
                      </p>
                    ) : null}
                    {checkInResult.checked_in_at ? (
                      <p className="mt-1 text-xs">
                        Time:{' '}
                        {new Date(checkInResult.checked_in_at).toLocaleString()}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </CardContent>
            </Card>

            <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold text-slate-900">
                  Recent offers
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 pt-0 text-sm">
                {isLoading ? (
                  <p className="text-slate-500">Loading offers...</p>
                ) : offers.length === 0 ? (
                  <p className="text-slate-500">
                    No discount offers available.
                  </p>
                ) : (
                  offers.slice(0, 8).map((offer) => (
                    <div
                      key={offer.id}
                      className="rounded-lg border border-[#E5E7EB] px-3 py-2"
                    >
                      <p className="font-medium text-slate-900">
                        {offer.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        {offer.partner_detail?.name || 'Partner'} •{' '}
                        {offer.discount_label || 'Special offer'}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Expires{' '}
                        {offer.valid_to
                          ? new Date(offer.valid_to).toLocaleDateString()
                          : 'No expiry'}
                      </p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </main>

          <aside className="space-y-4">
            <EventsDiscountsQuickLinksCard role={role} />
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
