'use client';

import { useEffect, useMemo, useState } from 'react';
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

type Partner = {
  id: number;
  name: string;
  description: string;
  website_url: string;
};

type DiscountOffer = {
  id: number;
  title: string;
  description: string;
  terms: string;
  code: string;
  valid_from: string | null;
  valid_to: string | null;
  is_active: boolean;
  is_favorite: boolean;
  is_redeemed: boolean;
  partner_detail: Partner;
};

type OfferFavorite = {
  id: number;
  offer: number;
};

type OfferRedemption = {
  id: number;
  offer: number;
  redeemed_at: string;
};

export default function DiscountsPage() {
  const [offers, setOffers] = useState<DiscountOffer[]>([]);
  const [favorites, setFavorites] = useState<OfferFavorite[]>([]);
  const [redemptions, setRedemptions] = useState<OfferRedemption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const loadOffers = async () => {
    try {
      const response = await api.get('/discounts/offers/');
      setOffers(response.data || []);
    } catch (error) {
      let message = 'Unable to load discount offers.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    }
  };

  const loadFavorites = async () => {
    try {
      const response = await api.get('/discounts/favorites/');
      setFavorites(response.data || []);
    } catch (error) {
      // Favorites are optional for offers.
    }
  };

  const loadRedemptions = async () => {
    try {
      const response = await api.get('/discounts/redemptions/');
      setRedemptions(response.data || []);
    } catch (error) {
      // Redemptions are optional.
    }
  };

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      setErrorMessage('');
      await Promise.all([loadOffers(), loadFavorites(), loadRedemptions()]);
      setIsLoading(false);
    };
    loadData();
  }, []);

  const favoriteMap = useMemo(() => {
    const map: Record<number, number> = {};
    favorites.forEach((favorite) => {
      map[favorite.offer] = favorite.id;
    });
    return map;
  }, [favorites]);

  const _redemptionMap = useMemo(() => {
    const map: Record<number, number> = {};
    redemptions.forEach((redemption) => {
      map[redemption.offer] = redemption.id;
    });
    return map;
  }, [redemptions]);

  const favoriteOffers = offers.filter((offer) => offer.is_favorite).slice(0, 3);
  const redeemedOffers = offers.filter((offer) => offer.is_redeemed).slice(0, 3);

  const handleFavoriteToggle = async (offer: DiscountOffer) => {
    setIsUpdating(offer.id);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      const favoriteId = favoriteMap[offer.id];
      if (favoriteId) {
        await api.delete(`/discounts/favorites/${favoriteId}/`);
        setFavorites((prev) => prev.filter((item) => item.id !== favoriteId));
        setOffers((prev) =>
          prev.map((item) =>
            item.id === offer.id ? { ...item, is_favorite: false } : item
          )
        );
      } else {
        const response = await api.post('/discounts/favorites/', {
          offer: offer.id,
        });
        setFavorites((prev) => [...prev, response.data]);
        setOffers((prev) =>
          prev.map((item) =>
            item.id === offer.id ? { ...item, is_favorite: true } : item
          )
        );
      }
    } catch (error) {
      let message = 'Unable to update favorites.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setIsUpdating(null);
    }
  };

  const handleRedeem = async (offer: DiscountOffer) => {
    setIsUpdating(offer.id);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      const response = await api.post('/discounts/redemptions/', {
        offer: offer.id,
      });
      setRedemptions((prev) => [...prev, response.data]);
      setOffers((prev) =>
        prev.map((item) =>
          item.id === offer.id ? { ...item, is_redeemed: true } : item
        )
      );
      setSuccessMessage('Redemption recorded.');
    } catch (error) {
      let message = 'Unable to redeem offer.';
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
    <AppShell title="Discounts & partners">
      <DashboardLayout
        rightSidebar={
          <div className="space-y-6">
            <SectionCard title="Saved offers">
              {favoriteOffers.length === 0 ? (
                <EmptyState
                  title="No saved offers"
                  description="Favorite an offer to keep it handy."
                />
              ) : (
                <div className="space-y-3">
                  {favoriteOffers.map((offer) => (
                    <div
                      key={offer.id}
                      className="rounded-lg border border-border p-3"
                    >
                      <p className="text-sm font-medium text-foreground">
                        {offer.title}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {offer.partner_detail?.name || 'Partner offer'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>

            <SectionCard title="Redeemed offers">
              {redeemedOffers.length === 0 ? (
                <EmptyState
                  title="No redemptions yet"
                  description="Redeem an offer to track it here."
                />
              ) : (
                <div className="space-y-3">
                  {redeemedOffers.map((offer) => (
                    <div
                      key={offer.id}
                      className="rounded-lg border border-border p-3"
                    >
                      <p className="text-sm font-medium text-foreground">
                        {offer.title}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {offer.partner_detail?.name || 'Partner offer'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </div>
        }
      >
        <PageHeader
          title="Discounts and partners"
          subtitle="Unlock exclusive offers from alumni partners and local businesses."
        />

        {errorMessage ? (
          <AlertBanner variant="error" title="Unable to load offers">
            {errorMessage}
          </AlertBanner>
        ) : null}

        {successMessage ? (
          <AlertBanner variant="success">{successMessage}</AlertBanner>
        ) : null}

        {isLoading ? (
          <SkeletonLoader rows={4} />
        ) : offers.length === 0 ? (
          <EmptyState
            title="No discount offers are available right now"
            description="Check back soon for new partner perks."
          />
        ) : (
          <SectionCard title="Available offers">
            <div className="space-y-4">
              {offers.map((offer) => (
                <Card key={offer.id} className="flex h-full flex-col">
                  <CardHeader>
                    <CardTitle className="text-lg text-primary-800">
                      {offer.title}
                    </CardTitle>
                    <p className="text-sm text-muted-foreground">
                      {offer.partner_detail?.name || 'Partner offer'}
                    </p>
                  </CardHeader>
                  <CardContent className="flex h-full flex-col gap-4">
                    <p className="text-sm text-muted-foreground">
                      {offer.description || 'No offer description available.'}
                    </p>
                    {offer.terms ? (
                      <p className="text-xs text-muted-foreground">
                        Terms: {offer.terms}
                      </p>
                    ) : null}
                    <div className="text-xs text-muted-foreground">
                      {offer.valid_from
                        ? `Valid from ${new Date(
                            offer.valid_from
                          ).toLocaleDateString()}`
                        : 'Available now'}
                      {offer.valid_to
                        ? ` - Expires ${new Date(
                            offer.valid_to
                          ).toLocaleDateString()}`
                        : ''}
                    </div>
                    <div className="mt-auto flex flex-wrap gap-2">
                      <SecondaryButton
                        onClick={() => handleFavoriteToggle(offer)}
                        disabled={isUpdating === offer.id}
                      >
                        {offer.is_favorite ? 'Remove favorite' : 'Save offer'}
                      </SecondaryButton>
                      {offer.is_redeemed ? (
                        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold uppercase text-emerald-700">
                          Redeemed
                        </div>
                      ) : (
                        <PrimaryButton
                          onClick={() => handleRedeem(offer)}
                          disabled={isUpdating === offer.id}
                        >
                          Redeem
                        </PrimaryButton>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </SectionCard>
        )}
      </DashboardLayout>
    </AppShell>
  );
}
