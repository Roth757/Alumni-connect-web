'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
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

  const redemptionMap = useMemo(() => {
    const map: Record<number, number> = {};
    redemptions.forEach((redemption) => {
      map[redemption.offer] = redemption.id;
    });
    return map;
  }, [redemptions]);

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
      <section className="container mx-auto px-4 pb-12">
        <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">
              Discounts and partners
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Unlock exclusive offers from alumni partners and local businesses.
            </p>
          </div>
          <Link href="/dashboard">
            <Button variant="outline">Back to dashboard</Button>
          </Link>
        </div>

        {errorMessage ? (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {errorMessage}
          </div>
        ) : null}

        {successMessage ? (
          <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
            {successMessage}
          </div>
        ) : null}

        {isLoading ? (
          <div className="rounded-lg border border-gray-200 bg-white p-6 text-sm text-gray-600">
            Loading offers...
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {offers.length === 0 ? (
              <Card>
                <CardContent className="p-6 text-sm text-gray-600">
                  No discount offers are available right now.
                </CardContent>
              </Card>
            ) : (
              offers.map((offer) => (
                <Card key={offer.id} className="flex h-full flex-col">
                  <CardHeader>
                    <CardTitle className="text-lg text-primary-800">
                      {offer.title}
                    </CardTitle>
                    <p className="text-sm text-gray-600">
                      {offer.partner_detail?.name || 'Partner offer'}
                    </p>
                  </CardHeader>
                  <CardContent className="flex h-full flex-col gap-4">
                    <p className="text-sm text-gray-700">
                      {offer.description || 'No offer description available.'}
                    </p>
                    {offer.terms ? (
                      <p className="text-xs text-gray-500">Terms: {offer.terms}</p>
                    ) : null}
                    <div className="text-xs text-gray-500">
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
                    {offer.code ? (
                      <div className="rounded-md border border-primary-100 bg-primary-50 px-3 py-2 text-xs font-semibold text-primary-800">
                        Code: {offer.code}
                      </div>
                    ) : null}
                    <div className="mt-auto flex flex-wrap gap-2">
                      <Button
                        variant="outline"
                        onClick={() => handleFavoriteToggle(offer)}
                        disabled={isUpdating === offer.id}
                      >
                        {offer.is_favorite ? 'Unfavorite' : 'Favorite'}
                      </Button>
                      {offer.is_redeemed || redemptionMap[offer.id] ? (
                        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold uppercase text-emerald-700">
                          Redeemed
                        </div>
                      ) : (
                        <Button
                          className="bg-primary-800 hover:bg-primary-900"
                          onClick={() => handleRedeem(offer)}
                          disabled={isUpdating === offer.id}
                        >
                          Redeem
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
