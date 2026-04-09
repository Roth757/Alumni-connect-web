'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import axios from 'axios';
import {
  AlertCircle,
  CalendarDays,
  ChevronRight,
  Filter,
  Globe,
  Search,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { EventsDiscountsQuickLinksCard } from '@/components/events-discounts/quick-links-card';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { fetchProfileMe, type ProfileMeResponse } from '@/lib/feed';
import { useEvents } from '@/lib/hooks/use-api';
import { getAvatarSrc } from '@/lib/identity';
import api from '@/lib/api';
import { cn } from '@/lib/utils';

type Partner = {
  id: number;
  name: string;
  description: string;
  website_url: string;
  is_active?: boolean;
};

type DiscountOffer = {
  id: number;
  partner: number;
  title: string;
  description: string;
  terms: string;
  code: string;
  discount_type?: 'percentage' | 'fixed_value' | 'offer';
  discount_percentage?: string | number | null;
  discount_value?: string | number | null;
  discount_currency?: string;
  discount_label?: string;
  is_available?: boolean;
  valid_from: string | null;
  valid_to: string | null;
  is_active: boolean;
  is_favorite: boolean;
  is_redeemed: boolean;
  created_at: string;
  updated_at: string;
  partner_detail: Partner;
};

type OfferFavorite = {
  id: number;
  offer: number;
  created_at?: string;
  offer_detail?: DiscountOffer;
};

type OfferRedemption = {
  id: number;
  offer: number;
  redeemed_at: string;
  notes?: string;
  offer_detail?: DiscountOffer;
};

type ViewerState = {
  name: string;
  role: string | null;
  headline: string;
  location: string;
  avatarUrl: string | null;
  avatarVersion: number | null;
};

type OfferCategory =
  | 'all'
  | 'food'
  | 'fitness'
  | 'education'
  | 'tech'
  | 'services';
type SortOption = 'recommended' | 'newest' | 'ending-soon';

type Toast = {
  id: number;
  tone: 'success' | 'info' | 'error';
  message: string;
} | null;

const CATEGORY_CHIPS: Array<{ key: OfferCategory; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'food', label: 'Food' },
  { key: 'fitness', label: 'Fitness' },
  { key: 'education', label: 'Education' },
  { key: 'tech', label: 'Tech' },
  { key: 'services', label: 'Services' },
];

const CATEGORY_LABELS: Record<Exclude<OfferCategory, 'all'>, string> = {
  food: 'Food',
  fitness: 'Fitness',
  education: 'Education',
  tech: 'Tech',
  services: 'Services',
};

const CATEGORY_TERMS: Record<Exclude<OfferCategory, 'all'>, string[]> = {
  food: ['food', 'restaurant', 'cafe', 'dining', 'meal', 'drink'],
  fitness: ['fitness', 'gym', 'wellness', 'yoga', 'health', 'sport'],
  education: [
    'education',
    'course',
    'training',
    'workshop',
    'class',
    'certification',
  ],
  tech: ['tech', 'software', 'saas', 'app', 'digital', 'cloud'],
  services: ['service', 'consulting', 'legal', 'finance', 'support', 'travel'],
};

const DEFAULT_VIEWER: ViewerState = {
  name: 'Alumni member',
  role: null,
  headline: 'Alumni member',
  location: 'Location not set',
  avatarUrl: null,
  avatarVersion: null,
};

const normalize = (value?: string | null) =>
  String(value || '')
    .trim()
    .toLowerCase();

const toTimestamp = (value?: string | null) => {
  if (!value) return Number.NaN;
  const timestamp = new Date(value).getTime();
  return Number.isNaN(timestamp) ? Number.NaN : timestamp;
};

const includesAny = (text: string, terms: string[]) =>
  terms.some((term) => text.includes(term));

const offerText = (offer: DiscountOffer) =>
  normalize(
    `${offer.title} ${offer.description} ${offer.terms} ${offer.partner_detail?.name || ''} ${offer.partner_detail?.description || ''}`
  );

const offerCategory = (offer: DiscountOffer): Exclude<OfferCategory, 'all'> => {
  const text = offerText(offer);
  if (includesAny(text, CATEGORY_TERMS.food)) return 'food';
  if (includesAny(text, CATEGORY_TERMS.fitness)) return 'fitness';
  if (includesAny(text, CATEGORY_TERMS.education)) return 'education';
  if (includesAny(text, CATEGORY_TERMS.tech)) return 'tech';
  return 'services';
};

const isOnlineOffer = (offer: DiscountOffer) => {
  const text = offerText(offer);
  return (
    includesAny(text, [
      'online',
      'virtual',
      'remote',
      'digital',
      'code',
      'voucher',
    ]) || Boolean(offer.partner_detail?.website_url)
  );
};

const isNewOffer = (offer: DiscountOffer, windowDays = 14) => {
  const createdAt = toTimestamp(offer.created_at);
  if (Number.isNaN(createdAt)) return false;
  return Date.now() - createdAt <= windowDays * 24 * 60 * 60 * 1000;
};

const isExpiredOffer = (offer: DiscountOffer) => {
  const expiry = toTimestamp(offer.valid_to);
  if (Number.isNaN(expiry)) return false;
  return expiry < Date.now();
};

const isExpiringSoonOffer = (offer: DiscountOffer, windowDays = 10) => {
  const expiry = toTimestamp(offer.valid_to);
  if (Number.isNaN(expiry)) return false;
  if (expiry < Date.now()) return false;
  return expiry - Date.now() <= windowDays * 24 * 60 * 60 * 1000;
};

const formatShortDate = (value?: string | null) => {
  const timestamp = toTimestamp(value);
  if (Number.isNaN(timestamp)) return 'Date TBD';
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

const formatValidity = (offer: DiscountOffer) => {
  if (offer.valid_to) {
    if (isExpiredOffer(offer))
      return `Expired ${formatShortDate(offer.valid_to)}`;
    return `Valid until ${formatShortDate(offer.valid_to)}`;
  }
  if (offer.valid_from)
    return `Valid from ${formatShortDate(offer.valid_from)}`;
  return 'Valid while available';
};

const formatDiscountLabel = (offer: DiscountOffer) => {
  if (offer.discount_label) return offer.discount_label;

  const percentage = Number(offer.discount_percentage);
  if (Number.isFinite(percentage) && percentage > 0) {
    return `${percentage}% off`;
  }

  const value = Number(offer.discount_value);
  if (Number.isFinite(value) && value > 0) {
    return `${(offer.discount_currency || 'USD').toUpperCase()} ${value.toFixed(2)} off`;
  }

  return 'Special offer';
};

const partnerMonogram = (name?: string) => {
  const words = String(name || '')
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return 'AL';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] || ''}${words[1][0] || ''}`.toUpperCase();
};

const truncateText = (text?: string, maxLength = 160) => {
  const value = String(text || '').trim();
  if (!value) return 'No offer description provided.';
  if (value.length <= maxLength) return value;
  return `${value.slice(0, maxLength).trim()}...`;
};

const parseErrorMessage = (error: unknown, fallback: string) => {
  if (!axios.isAxiosError(error)) return fallback;
  const detail = error.response?.data?.detail;
  if (typeof detail === 'string' && detail) return detail;
  const custom = error.response?.data?.error;
  if (typeof custom === 'string' && custom) return custom;
  return fallback;
};

const canPostOffers = (role?: string | null) =>
  ['admin', 'moderator'].includes(role || '');

const viewerFromPayload = (payload: ProfileMeResponse): ViewerState => {
  const fullName =
    `${payload.user?.first_name || ''} ${payload.user?.last_name || ''}`.trim();
  const role = payload.profile?.role || null;
  return {
    name: fullName || payload.user?.username || 'Alumni member',
    role,
    headline:
      payload.profile?.current_occupation ||
      (role ? role.replace('_', ' ') : 'Alumni member'),
    location: payload.profile?.location || 'Location not set',
    avatarUrl: payload.profile?.profile_picture_url || null,
    avatarVersion: payload.profile?.avatar_version ?? null,
  };
};

const uniqueOffers = (offers: Array<DiscountOffer | null | undefined>) => {
  const seen = new Set<number>();
  const result: DiscountOffer[] = [];
  offers.forEach((offer) => {
    if (!offer || seen.has(offer.id)) return;
    seen.add(offer.id);
    result.push(offer);
  });
  return result;
};

function OfferFeedSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite" className="space-y-3">
      {Array.from({ length: 4 }).map((_, index) => (
        <Card
          key={`offer-skeleton-${index}`}
          className="rounded-xl border border-[#E5E7EB] shadow-none"
        >
          <CardContent className="p-5">
            <div className="flex gap-4">
              <span className="h-12 w-12 animate-pulse rounded-xl bg-slate-100" />
              <div className="flex-1 space-y-3">
                <div className="h-4 w-44 animate-pulse rounded-full bg-slate-100" />
                <div className="h-3 w-32 animate-pulse rounded-full bg-slate-100" />
                <div className="h-3 w-full animate-pulse rounded-full bg-slate-100" />
                <div className="h-3 w-2/3 animate-pulse rounded-full bg-slate-100" />
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function RailListSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite" className="space-y-2">
      {Array.from({ length: 3 }).map((_, index) => (
        <div
          key={`rail-skeleton-${index}`}
          className="rounded-lg border border-[#E5E7EB] px-3 py-2"
        >
          <div className="h-3 w-28 animate-pulse rounded-full bg-slate-100" />
          <div className="mt-2 h-3 w-20 animate-pulse rounded-full bg-slate-100" />
        </div>
      ))}
    </div>
  );
}

export default function DiscountsPage() {
  const [offers, setOffers] = useState<DiscountOffer[]>([]);
  const [favorites, setFavorites] = useState<OfferFavorite[]>([]);
  const [redemptions, setRedemptions] = useState<OfferRedemption[]>([]);
  const [viewer, setViewer] = useState<ViewerState>(DEFAULT_VIEWER);
  const { data: upcomingEvents = [], isLoading: isEventsLoading } = useEvents({
    timeframe: 'upcoming',
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isUpdatingOfferId, setIsUpdatingOfferId] = useState<number | null>(
    null
  );
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [redeemError, setRedeemError] = useState('');
  const [toast, setToast] = useState<Toast>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<OfferCategory>('all');
  const [sortBy, setSortBy] = useState<SortOption>('recommended');
  const [onlineOnly, setOnlineOnly] = useState(false);
  const [newOnly, setNewOnly] = useState(false);
  const [expiringSoonOnly, setExpiringSoonOnly] = useState(false);
  const [nearMeOnly, setNearMeOnly] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [hideRedeemed, setHideRedeemed] = useState(false);
  const [activeOnly, setActiveOnly] = useState(true);

  const [isLeftRailOpen, setIsLeftRailOpen] = useState(false);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [isRedeemDrawerOpen, setIsRedeemDrawerOpen] = useState(false);
  const [selectedOfferId, setSelectedOfferId] = useState<number | null>(null);
  const [isMobileViewport, setIsMobileViewport] = useState(false);

  const feedRef = useRef<HTMLDivElement | null>(null);
  const filtersTriggerRef = useRef<HTMLButtonElement | null>(null);
  const filtersPanelRef = useRef<HTMLDivElement | null>(null);

  const pushToast = useCallback(
    (message: string, tone: 'success' | 'info' | 'error' = 'info') => {
      setToast({ id: Date.now(), message, tone });
    },
    []
  );

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError('');

    await Promise.all([
      (async () => {
        try {
          const response = await api.get('/discounts/offers/');
          setOffers(Array.isArray(response.data) ? response.data : []);
        } catch (error) {
          setLoadError(
            parseErrorMessage(error, 'Unable to load discount offers.')
          );
          setOffers([]);
        }
      })(),
      (async () => {
        try {
          const response = await api.get('/discounts/favorites/');
          setFavorites(Array.isArray(response.data) ? response.data : []);
        } catch {
          setFavorites([]);
        }
      })(),
      (async () => {
        try {
          const response = await api.get('/discounts/redemptions/');
          setRedemptions(Array.isArray(response.data) ? response.data : []);
        } catch {
          setRedemptions([]);
        }
      })(),
      (async () => {
        try {
          const response = await fetchProfileMe();
          setViewer(viewerFromPayload(response));
        } catch {
          setViewer(DEFAULT_VIEWER);
        }
      })(),
    ]);

    setIsLoading(false);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!toast) return;
    const timeoutId = window.setTimeout(() => {
      setToast((current) => (current?.id === toast.id ? null : current));
    }, 3200);
    return () => window.clearTimeout(timeoutId);
  }, [toast]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 767px)');
    const syncViewport = () => setIsMobileViewport(mediaQuery.matches);
    syncViewport();
    mediaQuery.addEventListener('change', syncViewport);
    return () => mediaQuery.removeEventListener('change', syncViewport);
  }, []);

  useEffect(() => {
    if (!isFiltersOpen || isMobileViewport) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (filtersPanelRef.current?.contains(target)) return;
      if (filtersTriggerRef.current?.contains(target)) return;
      setIsFiltersOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [isFiltersOpen, isMobileViewport]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setIsLeftRailOpen(false);
      setIsFiltersOpen(false);
      setIsRedeemDrawerOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const hasOverlayOpen =
      isLeftRailOpen ||
      isRedeemDrawerOpen ||
      (isFiltersOpen && isMobileViewport);
    if (!hasOverlayOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isFiltersOpen, isLeftRailOpen, isMobileViewport, isRedeemDrawerOpen]);

  const favoriteMap = useMemo(() => {
    const map: Record<number, number> = {};
    favorites.forEach((favorite) => {
      map[favorite.offer] = favorite.id;
    });
    return map;
  }, [favorites]);

  const offersById = useMemo(() => {
    const map: Record<number, DiscountOffer> = {};
    offers.forEach((offer) => {
      map[offer.id] = offer;
    });
    return map;
  }, [offers]);

  const savedOffers = useMemo(() => {
    const fromFavorites = favorites.map(
      (favorite) => favorite.offer_detail || offersById[favorite.offer]
    );
    const fromFlags = offers.filter((offer) => offer.is_favorite);
    return uniqueOffers([...fromFavorites, ...fromFlags]).slice(0, 3);
  }, [favorites, offers, offersById]);

  const redeemedOffers = useMemo(() => {
    const fromRedemptions = redemptions.map(
      (redemption) => redemption.offer_detail || offersById[redemption.offer]
    );
    const fromFlags = offers.filter((offer) => offer.is_redeemed);
    return uniqueOffers([...fromRedemptions, ...fromFlags]).slice(0, 3);
  }, [offers, offersById, redemptions]);

  const selectedOffer = useMemo(
    () => offers.find((offer) => offer.id === selectedOfferId) || null,
    [offers, selectedOfferId]
  );

  const nearMeToken = useMemo(() => {
    const value = normalize(viewer.location);
    if (!value || value === 'location not set') return '';
    return value.split(',')[0]?.trim() || '';
  }, [viewer.location]);

  const canUseNearMe = Boolean(nearMeToken);

  const filteredOffers = useMemo(() => {
    const query = normalize(searchQuery);

    const next = offers.filter((offer) => {
      if (activeOnly && (!offer.is_active || isExpiredOffer(offer)))
        return false;
      if (hideRedeemed && offer.is_redeemed) return false;
      if (savedOnly && !offer.is_favorite) return false;
      if (activeCategory !== 'all' && offerCategory(offer) !== activeCategory)
        return false;
      if (onlineOnly && !isOnlineOffer(offer)) return false;
      if (newOnly && !isNewOffer(offer)) return false;
      if (expiringSoonOnly && !isExpiringSoonOffer(offer)) return false;
      if (nearMeOnly && !offerText(offer).includes(nearMeToken)) return false;
      if (query && !offerText(offer).includes(query)) return false;
      return true;
    });

    if (sortBy === 'newest') {
      return [...next].sort(
        (left, right) =>
          toTimestamp(right.created_at) - toTimestamp(left.created_at)
      );
    }

    if (sortBy === 'ending-soon') {
      return [...next].sort((left, right) => {
        const leftExpiry = toTimestamp(left.valid_to);
        const rightExpiry = toTimestamp(right.valid_to);
        if (Number.isNaN(leftExpiry) && Number.isNaN(rightExpiry)) {
          return toTimestamp(right.created_at) - toTimestamp(left.created_at);
        }
        if (Number.isNaN(leftExpiry)) return 1;
        if (Number.isNaN(rightExpiry)) return -1;
        return leftExpiry - rightExpiry;
      });
    }

    return [...next].sort((left, right) => {
      const score = (offer: DiscountOffer) => {
        let value = 0;
        if (!offer.is_redeemed) value += 2;
        if (offer.is_favorite) value += 2;
        if (isNewOffer(offer)) value += 1;
        if (isExpiringSoonOffer(offer)) value += 1;
        if (!offer.is_active || isExpiredOffer(offer)) value -= 2;
        return value;
      };
      const scoreDiff = score(right) - score(left);
      if (scoreDiff !== 0) return scoreDiff;
      return toTimestamp(right.created_at) - toTimestamp(left.created_at);
    });
  }, [
    activeCategory,
    activeOnly,
    expiringSoonOnly,
    hideRedeemed,
    nearMeOnly,
    nearMeToken,
    newOnly,
    offers,
    onlineOnly,
    savedOnly,
    searchQuery,
    sortBy,
  ]);

  const hasActiveFilters = useMemo(
    () =>
      activeCategory !== 'all' ||
      onlineOnly ||
      newOnly ||
      expiringSoonOnly ||
      nearMeOnly ||
      savedOnly ||
      hideRedeemed ||
      !activeOnly ||
      Boolean(searchQuery.trim()) ||
      sortBy !== 'recommended',
    [
      activeCategory,
      activeOnly,
      expiringSoonOnly,
      hideRedeemed,
      nearMeOnly,
      newOnly,
      onlineOnly,
      savedOnly,
      searchQuery,
      sortBy,
    ]
  );

  const clearFilters = () => {
    setSearchQuery('');
    setActiveCategory('all');
    setSortBy('recommended');
    setOnlineOnly(false);
    setNewOnly(false);
    setExpiringSoonOnly(false);
    setNearMeOnly(false);
    setSavedOnly(false);
    setHideRedeemed(false);
    setActiveOnly(true);
  };

  const openOfferDetails = (offerId: number) => {
    setSelectedOfferId(offerId);
    setRedeemError('');
    setIsRedeemDrawerOpen(true);
  };

  const handleSaveToggle = async (offer: DiscountOffer) => {
    const isSaved = offer.is_favorite;
    const favoriteId = favoriteMap[offer.id];
    const previousOffers = offers;
    const previousFavorites = favorites;
    const tempId = -Date.now();

    setIsUpdatingOfferId(offer.id);
    setActionError('');

    setOffers((previous) =>
      previous.map((item) =>
        item.id === offer.id ? { ...item, is_favorite: !isSaved } : item
      )
    );

    if (isSaved) {
      setFavorites((previous) =>
        previous.filter(
          (item) => item.offer !== offer.id && item.id !== favoriteId
        )
      );
    } else {
      const optimisticFavorite: OfferFavorite = {
        id: tempId,
        offer: offer.id,
        created_at: new Date().toISOString(),
        offer_detail: { ...offer, is_favorite: true },
      };
      setFavorites((previous) => [
        optimisticFavorite,
        ...previous.filter((item) => item.offer !== offer.id),
      ]);
    }

    pushToast(
      isSaved ? 'Offer removed from saved.' : 'Offer saved.',
      'success'
    );

    try {
      if (isSaved) {
        if (!favoriteId) throw new Error('Unable to locate this saved offer.');
        await api.delete(`/discounts/favorites/${favoriteId}/`);
      } else {
        const response = await api.post('/discounts/favorites/', {
          offer: offer.id,
        });
        const created = response.data as OfferFavorite;
        setFavorites((previous) => [
          created,
          ...previous.filter(
            (item) => item.offer !== offer.id && item.id !== tempId
          ),
        ]);
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : parseErrorMessage(error, 'Unable to update saved offers.');
      setOffers(previousOffers);
      setFavorites(previousFavorites);
      setActionError(message);
      pushToast(message, 'error');
    } finally {
      setIsUpdatingOfferId(null);
    }
  };

  const handleRedeemConfirm = async () => {
    if (!selectedOffer) return;
    if (selectedOffer.is_redeemed) {
      setIsRedeemDrawerOpen(false);
      return;
    }

    setIsUpdatingOfferId(selectedOffer.id);
    setRedeemError('');
    setActionError('');

    try {
      const response = await api.post('/discounts/redemptions/', {
        offer: selectedOffer.id,
      });
      const redemption = response.data as OfferRedemption;
      setRedemptions((previous) => [
        redemption,
        ...previous.filter((item) => item.offer !== selectedOffer.id),
      ]);
      setOffers((previous) =>
        previous.map((item) =>
          item.id === selectedOffer.id ? { ...item, is_redeemed: true } : item
        )
      );
      pushToast('Offer redeemed. Added to Redeemed offers.', 'success');
      setIsRedeemDrawerOpen(false);
    } catch (error) {
      const message = parseErrorMessage(error, 'Unable to redeem this offer.');
      setRedeemError(message);
      setActionError(message);
      pushToast(message, 'error');
    } finally {
      setIsUpdatingOfferId(null);
    }
  };

  const handleShare = async (offer: DiscountOffer) => {
    try {
      const shareUrl =
        offer.partner_detail?.website_url ||
        (typeof window !== 'undefined'
          ? `${window.location.origin}/events-discounts?offer=${offer.id}`
          : '');
      if (!shareUrl || typeof window === 'undefined') throw new Error();
      await window.navigator.clipboard.writeText(shareUrl);
      pushToast('Offer link copied.', 'success');
    } catch {
      pushToast('Unable to copy offer link.', 'error');
    }
  };

  const chipClass = (active: boolean) =>
    cn(
      'rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700 focus-visible:ring-offset-2',
      active
        ? 'border-primary-200 bg-primary-50 text-primary-800'
        : 'border-[#E5E7EB] bg-white text-slate-600 hover:bg-slate-50'
    );

  const offerCount = offers.length;
  const savedCount = offers.filter((offer) => offer.is_favorite).length;
  const redeemedCount = offers.filter((offer) => offer.is_redeemed).length;
  const featuredEvents = upcomingEvents.slice(0, 3);

  const leftRail = (
    <div className="space-y-4">
      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardContent className="p-5">
          <div className="flex items-center gap-3">
            <Image
              src={getAvatarSrc(viewer.avatarUrl, viewer.avatarVersion)}
              alt={`${viewer.name} profile`}
              width={48}
              height={48}
              className="h-12 w-12 rounded-full border border-[#E5E7EB] object-cover"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">
                {viewer.name}
              </p>
              <p className="truncate text-xs text-slate-500">
                {viewer.headline}
              </p>
              <p className="truncate text-xs text-slate-500">
                {viewer.location}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">
            Hub menu
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pt-0">
          <button
            type="button"
            onClick={() => {
              clearFilters();
              setIsLeftRailOpen(false);
              feedRef.current?.scrollIntoView({
                behavior: 'smooth',
                block: 'start',
              });
            }}
            className="flex w-full items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-50"
          >
            <span>Discover offers</span>
            <span className="text-xs text-slate-500">{offerCount}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSavedOnly(true);
              setHideRedeemed(false);
              setIsLeftRailOpen(false);
              feedRef.current?.scrollIntoView({
                behavior: 'smooth',
                block: 'start',
              });
            }}
            className="flex w-full items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-50"
          >
            <span>Saved only</span>
            <span className="text-xs text-slate-500">{savedCount}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSortBy('ending-soon');
              setExpiringSoonOnly(true);
              setIsLeftRailOpen(false);
              feedRef.current?.scrollIntoView({
                behavior: 'smooth',
                block: 'start',
              });
            }}
            className="flex w-full items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-50"
          >
            <span>Expiring soon</span>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </button>
        </CardContent>
      </Card>

      <EventsDiscountsQuickLinksCard role={viewer.role} />

      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">
            Quick stats
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pt-0 text-sm text-slate-600">
          <p className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2">
            <span>Saved offers</span>
            <span className="font-medium text-slate-900">{savedCount}</span>
          </p>
          <p className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2">
            <span>Redeemed offers</span>
            <span className="font-medium text-slate-900">{redeemedCount}</span>
          </p>
          <p className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2">
            <span>Upcoming events</span>
            <span className="font-medium text-slate-900">
              {upcomingEvents.length}
            </span>
          </p>
        </CardContent>
      </Card>
    </div>
  );

  const rightRailContent = (
    <>
      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">
            Upcoming events
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 pt-0">
          {isEventsLoading ? (
            <RailListSkeleton />
          ) : featuredEvents.length === 0 ? (
            <p className="rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-slate-500">
              No upcoming events right now
            </p>
          ) : (
            featuredEvents.map((event) => (
              <Link
                key={`event-${event.id}`}
                href="/news?style=event"
                className="block rounded-lg border border-[#E5E7EB] px-3 py-2 transition-colors hover:bg-slate-50"
              >
                <p className="truncate text-sm font-medium text-slate-900">
                  {event.title}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {formatShortDate(event.start_at)}
                </p>
                <p className="mt-1 truncate text-xs text-slate-500">
                  {event.location || 'Location announced soon'}
                </p>
              </Link>
            ))
          )}
          <Link href="/events/registrations">
            <Button
              type="button"
              variant="outline"
              className="h-9 w-full rounded-full border-[#D1D5DB]"
            >
              My confirmations
            </Button>
          </Link>
        </CardContent>
      </Card>

      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">
            Saved offers
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 pt-0">
          {isLoading ? (
            <RailListSkeleton />
          ) : savedOffers.length === 0 ? (
            <p className="rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-slate-500">
              No saved offers
            </p>
          ) : (
            savedOffers.map((offer) => (
              <button
                key={`saved-${offer.id}`}
                type="button"
                onClick={() => openOfferDetails(offer.id)}
                className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-left transition-colors hover:bg-slate-50"
              >
                <p className="truncate text-sm font-medium text-slate-900">
                  {offer.title}
                </p>
                <p className="mt-0.5 truncate text-xs text-slate-500">
                  {offer.partner_detail?.name || 'Partner offer'}
                </p>
              </button>
            ))
          )}
        </CardContent>
      </Card>

      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">
            Redeemed offers
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 pt-0">
          {isLoading ? (
            <RailListSkeleton />
          ) : redeemedOffers.length === 0 ? (
            <p className="rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-slate-500">
              No redemptions yet
            </p>
          ) : (
            redeemedOffers.map((offer) => (
              <button
                key={`redeemed-${offer.id}`}
                type="button"
                onClick={() => openOfferDetails(offer.id)}
                className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-left transition-colors hover:bg-slate-50"
              >
                <p className="truncate text-sm font-medium text-slate-900">
                  {offer.title}
                </p>
                <p className="mt-0.5 truncate text-xs text-slate-500">
                  {offer.partner_detail?.name || 'Partner offer'}
                </p>
              </button>
            ))
          )}
        </CardContent>
      </Card>

      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">
            Tips
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pt-0 text-sm text-slate-600">
          <p>Review expiry dates before heading to checkout.</p>
          <p>Check redemption terms so you know whether a code is required.</p>
          <p>
            Open your confirmation card before arriving at an event check-in
            desk.
          </p>
          <p>Bring your alumni ID when a partner requests verification.</p>
        </CardContent>
      </Card>
    </>
  );

  return (
    <AppShell title="Events & discounts">
      <div className="min-h-full bg-[#F3F4F6] px-4 pb-10 md:px-6 xl:px-8">
        <div className="mx-auto mt-6 w-full max-w-[1408px]">
          <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,760px)] xl:grid-cols-[300px_minmax(640px,760px)_300px] xl:justify-center">
            <aside className="hidden lg:block">
              <div className="sticky top-20">{leftRail}</div>
            </aside>

            <main ref={feedRef} className="min-w-0 space-y-4">
              <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardContent className="space-y-4 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h1 className="text-[20px] font-semibold text-slate-900">
                        Events &amp; discounts
                      </h1>
                      <p className="mt-1 text-sm text-slate-500">
                        Discover alumni perks and keep upcoming events within
                        reach from one hub.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="h-10 rounded-full border-[#E5E7EB] text-slate-700 lg:hidden"
                        onClick={() => setIsLeftRailOpen(true)}
                      >
                        Hub menu
                        <ChevronRight className="ml-1 h-4 w-4" />
                      </Button>
                      {canPostOffers(viewer.role) ? (
                        <Link href="/admin/events-discounts">
                          <Button
                            type="button"
                            className="h-10 rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900"
                          >
                            Manage offers
                          </Button>
                        </Link>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          className="h-10 rounded-full border-[#E5E7EB] text-slate-700"
                          onClick={() =>
                            pushToast(
                              'Partner redemption guidance will be available soon.',
                              'info'
                            )
                          }
                        >
                          How it works
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Link href="/news?style=event">
                      <Button
                        type="button"
                        variant="outline"
                        className="h-10 rounded-full border-[#D1D5DB] px-5"
                      >
                        <CalendarDays className="mr-2 h-4 w-4" />
                        Browse events
                      </Button>
                    </Link>
                    <Link href="/events/registrations">
                      <Button
                        type="button"
                        variant="outline"
                        className="h-10 rounded-full border-[#D1D5DB] px-5"
                      >
                        My confirmations
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardContent className="space-y-4 p-5">
                  <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,190px)]">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <Input
                        value={searchQuery}
                        onChange={(event) => setSearchQuery(event.target.value)}
                        placeholder="Search offers by partner, category, or keyword"
                        aria-label="Search offers by partner, category, or keyword"
                        className="h-10 rounded-full border-[#E5E7EB] bg-white pl-9 pr-10"
                      />
                      {searchQuery ? (
                        <button
                          type="button"
                          aria-label="Clear search"
                          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                          onClick={() => setSearchQuery('')}
                        >
                          <X className="h-4 w-4" />
                        </button>
                      ) : null}
                    </div>

                    <div className="relative">
                      <Button
                        ref={filtersTriggerRef}
                        type="button"
                        variant="outline"
                        className="h-10 rounded-full border-[#E5E7EB]"
                        aria-label="Open offer filters"
                        aria-expanded={isFiltersOpen}
                        aria-haspopup="dialog"
                        aria-controls="discounts-filters-panel"
                        onClick={() => setIsFiltersOpen((current) => !current)}
                      >
                        <Filter className="mr-1.5 h-4 w-4" />
                        Filters
                      </Button>

                      {isFiltersOpen && !isMobileViewport ? (
                        <section
                          id="discounts-filters-panel"
                          ref={filtersPanelRef}
                          role="dialog"
                          aria-label="Offer filters"
                          className="absolute right-0 z-40 mt-2 w-[320px] max-w-[calc(100vw-2rem)] rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-[0_18px_40px_rgba(15,23,42,0.12)]"
                        >
                          <div className="mb-3 flex items-center justify-between">
                            <p className="text-sm font-semibold text-slate-900">
                              Filters
                            </p>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 rounded-full"
                              aria-label="Close filters"
                              onClick={() => setIsFiltersOpen(false)}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>

                          <div className="space-y-2">
                            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-slate-700">
                              <span>Active offers only</span>
                              <input
                                type="checkbox"
                                checked={activeOnly}
                                onChange={() =>
                                  setActiveOnly((current) => !current)
                                }
                                className="h-4 w-4 accent-[#003366]"
                              />
                            </label>
                            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-slate-700">
                              <span>Saved offers only</span>
                              <input
                                type="checkbox"
                                checked={savedOnly}
                                onChange={() =>
                                  setSavedOnly((current) => !current)
                                }
                                className="h-4 w-4 accent-[#003366]"
                              />
                            </label>
                            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-slate-700">
                              <span>Hide redeemed offers</span>
                              <input
                                type="checkbox"
                                checked={hideRedeemed}
                                onChange={() =>
                                  setHideRedeemed((current) => !current)
                                }
                                className="h-4 w-4 accent-[#003366]"
                              />
                            </label>
                            {canUseNearMe ? (
                              <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-slate-700">
                                <span>Near me</span>
                                <input
                                  type="checkbox"
                                  checked={nearMeOnly}
                                  onChange={() =>
                                    setNearMeOnly((current) => !current)
                                  }
                                  className="h-4 w-4 accent-[#003366]"
                                />
                              </label>
                            ) : null}
                          </div>

                          <div className="mt-4 flex gap-2">
                            <Button
                              type="button"
                              className="h-9 flex-1 rounded-full bg-primary-800 text-white hover:bg-primary-900"
                              onClick={() => setIsFiltersOpen(false)}
                            >
                              Apply
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              className="h-9 flex-1 rounded-full border-[#E5E7EB]"
                              onClick={clearFilters}
                            >
                              Clear
                            </Button>
                          </div>
                        </section>
                      ) : null}
                    </div>

                    <label className="relative">
                      <span className="sr-only">Sort offers</span>
                      <select
                        value={sortBy}
                        onChange={(event) =>
                          setSortBy(event.target.value as SortOption)
                        }
                        className="h-10 w-full rounded-full border border-[#E5E7EB] bg-white px-3 text-sm text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700"
                      >
                        <option value="recommended">Recommended</option>
                        <option value="newest">Newest</option>
                        <option value="ending-soon">Ending soon</option>
                      </select>
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {CATEGORY_CHIPS.map((chip) => (
                      <button
                        key={chip.key}
                        type="button"
                        className={chipClass(activeCategory === chip.key)}
                        onClick={() => setActiveCategory(chip.key)}
                      >
                        {chip.label}
                      </button>
                    ))}

                    {canUseNearMe ? (
                      <button
                        type="button"
                        className={chipClass(nearMeOnly)}
                        onClick={() => setNearMeOnly((current) => !current)}
                      >
                        Near me
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className={chipClass(onlineOnly)}
                      onClick={() => setOnlineOnly((current) => !current)}
                    >
                      Online
                    </button>
                    <button
                      type="button"
                      className={chipClass(newOnly)}
                      onClick={() => setNewOnly((current) => !current)}
                    >
                      New
                    </button>
                    <button
                      type="button"
                      className={chipClass(expiringSoonOnly)}
                      onClick={() => setExpiringSoonOnly((current) => !current)}
                    >
                      Expiring soon
                    </button>
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardHeader className="pb-3">
                  <CardTitle className="text-[18px] font-semibold text-slate-900">
                    Offers feed
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 pt-0">
                  {loadError ? (
                    <section
                      role="alert"
                      aria-live="assertive"
                      className="rounded-xl border border-red-200 bg-red-50 p-4"
                    >
                      <div className="flex items-start gap-2">
                        <AlertCircle className="mt-0.5 h-4 w-4 text-red-700" />
                        <div>
                          <p className="text-sm font-semibold text-red-700">
                            Unable to load offers
                          </p>
                          <p className="mt-1 text-sm text-red-700">
                            {loadError}
                          </p>
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        className="mt-3 h-9 rounded-full border-red-200 text-red-700 hover:bg-red-100"
                        onClick={() => void loadData()}
                      >
                        Retry
                      </Button>
                    </section>
                  ) : null}

                  {actionError ? (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                      {actionError}
                    </div>
                  ) : null}

                  {isLoading ? (
                    <OfferFeedSkeleton />
                  ) : filteredOffers.length === 0 ? (
                    <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                      <CardContent className="flex flex-col items-center gap-3 p-6 text-center">
                        <Sparkles className="h-5 w-5 text-slate-400" />
                        <div>
                          <p className="text-base font-semibold text-slate-900">
                            {offers.length === 0
                              ? 'No discount offers right now'
                              : 'No offers match your current filters'}
                          </p>
                          <p className="mt-1 text-sm text-slate-500">
                            {offers.length === 0
                              ? 'Check back soon for new partner perks.'
                              : 'Try clearing filters to broaden results.'}
                          </p>
                        </div>
                        {offers.length === 0 ? (
                          <Button
                            type="button"
                            variant="outline"
                            disabled
                            className="h-9 rounded-full border-[#E5E7EB] text-slate-500"
                          >
                            Browse all categories
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="outline"
                            className="h-9 rounded-full border-[#E5E7EB] text-slate-700"
                            onClick={clearFilters}
                          >
                            Clear filters
                          </Button>
                        )}
                      </CardContent>
                    </Card>
                  ) : (
                    filteredOffers.map((offer) => {
                      const category = offerCategory(offer);
                      const isUpdating = isUpdatingOfferId === offer.id;
                      return (
                        <Card
                          key={offer.id}
                          className="rounded-xl border border-[#E5E7EB] shadow-none transition-shadow hover:shadow-[0_6px_20px_rgba(15,23,42,0.06)]"
                        >
                          <CardContent className="p-5">
                            <div className="flex gap-4">
                              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#E5E7EB] bg-slate-50 text-xs font-semibold text-slate-600">
                                {partnerMonogram(offer.partner_detail?.name)}
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <button
                                      type="button"
                                      onClick={() => openOfferDetails(offer.id)}
                                      className="truncate text-left text-base font-semibold text-primary-800 hover:underline"
                                    >
                                      {offer.title}
                                    </button>
                                    <p className="mt-1 text-sm font-medium text-slate-700">
                                      {offer.partner_detail?.name ||
                                        'Partner offer'}
                                    </p>
                                    <p className="mt-2 text-sm text-slate-600">
                                      {truncateText(offer.description)}
                                    </p>
                                  </div>

                                  <div className="flex items-center gap-2">
                                    <Button
                                      type="button"
                                      className="h-9 rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900"
                                      onClick={() => openOfferDetails(offer.id)}
                                      disabled={isUpdating}
                                    >
                                      {offer.is_redeemed
                                        ? 'View details'
                                        : 'Redeem'}
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="outline"
                                      className={cn(
                                        'h-9 rounded-full border-[#E5E7EB] px-4',
                                        offer.is_favorite &&
                                          'border-primary-200 bg-primary-50 text-primary-800'
                                      )}
                                      onClick={() =>
                                        void handleSaveToggle(offer)
                                      }
                                      disabled={isUpdating}
                                    >
                                      {offer.is_favorite ? 'Saved' : 'Save'}
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      className="h-9 w-9 rounded-full border border-[#E5E7EB]"
                                      aria-label={`Share ${offer.title}`}
                                      title="Share"
                                      onClick={() => void handleShare(offer)}
                                    >
                                      <Share2 className="h-4 w-4" />
                                    </Button>
                                  </div>
                                </div>

                                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                                  <span className="rounded-full border border-primary-200 bg-primary-50 px-2 py-0.5 font-medium text-primary-800">
                                    {formatDiscountLabel(offer)}
                                  </span>
                                  <span className="rounded-full border border-[#E5E7EB] bg-slate-50 px-2 py-0.5 text-slate-600">
                                    {CATEGORY_LABELS[category]}
                                  </span>
                                  <span className="rounded-full border border-[#E5E7EB] bg-slate-50 px-2 py-0.5 text-slate-600">
                                    {isOnlineOffer(offer)
                                      ? 'Online'
                                      : 'In person'}
                                  </span>
                                  {isNewOffer(offer) ? (
                                    <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-blue-700">
                                      New
                                    </span>
                                  ) : null}
                                  {isExpiringSoonOffer(offer) ? (
                                    <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-amber-700">
                                      Expiring soon
                                    </span>
                                  ) : null}
                                  <span className="text-slate-500">
                                    {formatValidity(offer)}
                                  </span>
                                </div>

                                {offer.is_redeemed ? (
                                  <span className="mt-3 inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
                                    Redeemed
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })
                  )}

                  {hasActiveFilters && !isLoading ? (
                    <div className="pt-1 text-right">
                      <Button
                        type="button"
                        variant="outline"
                        className="h-9 rounded-full border-[#E5E7EB] text-slate-700"
                        onClick={clearFilters}
                      >
                        Reset filters
                      </Button>
                    </div>
                  ) : null}
                </CardContent>
              </Card>

              <div className="space-y-4 lg:hidden">{rightRailContent}</div>
            </main>

            <aside className="hidden xl:block">
              <div className="sticky top-20 space-y-4">{rightRailContent}</div>
            </aside>
          </div>
        </div>
      </div>

      <div className="sr-only" aria-live="polite">
        {toast?.message || ''}
      </div>

      {toast ? (
        <div className="fixed bottom-4 right-4 z-[90]">
          <div
            className={cn(
              'rounded-xl border px-4 py-3 text-sm shadow-lg',
              toast.tone === 'success' &&
                'border-emerald-200 bg-emerald-50 text-emerald-800',
              toast.tone === 'info' &&
                'border-[#E5E7EB] bg-white text-slate-700',
              toast.tone === 'error' && 'border-red-200 bg-red-50 text-red-700'
            )}
          >
            {toast.message}
          </div>
        </div>
      ) : null}

      {isLeftRailOpen ? (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          role="presentation"
          onClick={() => setIsLeftRailOpen(false)}
        />
      ) : null}
      <aside
        aria-label="Discount navigation"
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-[320px] max-w-[88vw] overflow-y-auto border-r border-[#E5E7EB] bg-white p-4 transition-transform lg:hidden',
          isLeftRailOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-semibold text-slate-900">
            Discounts navigation
          </p>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Close discounts navigation"
            onClick={() => setIsLeftRailOpen(false)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
        {leftRail}
      </aside>

      {isFiltersOpen && isMobileViewport ? (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 md:hidden"
          role="presentation"
          onClick={() => setIsFiltersOpen(false)}
        />
      ) : null}
      {isFiltersOpen && isMobileViewport ? (
        <section
          id="discounts-filters-panel"
          role="dialog"
          aria-modal="true"
          aria-label="Offer filters"
          className="fixed inset-x-0 bottom-0 z-[55] max-h-[82vh] overflow-y-auto rounded-t-2xl border border-[#E5E7EB] bg-white p-5 md:hidden"
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Filters</h2>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Close filters"
              onClick={() => setIsFiltersOpen(false)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          <div className="space-y-3">
            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-slate-700">
              <span>Active offers only</span>
              <input
                type="checkbox"
                checked={activeOnly}
                onChange={() => setActiveOnly((current) => !current)}
                className="h-4 w-4 accent-[#003366]"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-slate-700">
              <span>Saved offers only</span>
              <input
                type="checkbox"
                checked={savedOnly}
                onChange={() => setSavedOnly((current) => !current)}
                className="h-4 w-4 accent-[#003366]"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-slate-700">
              <span>Hide redeemed offers</span>
              <input
                type="checkbox"
                checked={hideRedeemed}
                onChange={() => setHideRedeemed((current) => !current)}
                className="h-4 w-4 accent-[#003366]"
              />
            </label>
            {canUseNearMe ? (
              <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-slate-700">
                <span>Near me</span>
                <input
                  type="checkbox"
                  checked={nearMeOnly}
                  onChange={() => setNearMeOnly((current) => !current)}
                  className="h-4 w-4 accent-[#003366]"
                />
              </label>
            ) : null}
          </div>

          <div className="mt-4 space-y-2">
            <label className="text-sm font-medium text-slate-700">Sort</label>
            <select
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value as SortOption)}
              className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-sm text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700"
            >
              <option value="recommended">Recommended</option>
              <option value="newest">Newest</option>
              <option value="ending-soon">Ending soon</option>
            </select>
          </div>

          <div className="mt-5 flex gap-2">
            <Button
              type="button"
              className="h-10 flex-1 rounded-full bg-primary-800 text-white hover:bg-primary-900"
              onClick={() => setIsFiltersOpen(false)}
            >
              Apply filters
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-10 flex-1 rounded-full border-[#E5E7EB]"
              onClick={clearFilters}
            >
              Reset
            </Button>
          </div>
        </section>
      ) : null}

      {isRedeemDrawerOpen ? (
        <div
          className="fixed inset-0 z-[70] bg-slate-900/40"
          role="presentation"
          onClick={() => setIsRedeemDrawerOpen(false)}
        />
      ) : null}
      <aside
        aria-label="Offer details"
        className={cn(
          'fixed inset-y-0 right-0 z-[75] w-full max-w-[560px] overflow-y-auto border-l border-[#E5E7EB] bg-white p-5 transition-transform',
          isRedeemDrawerOpen ? 'translate-x-0' : 'translate-x-full'
        )}
      >
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Offer details
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Review terms, expiry, and redemption instructions.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Close offer details"
            onClick={() => setIsRedeemDrawerOpen(false)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {selectedOffer ? (
          <div className="space-y-4">
            {redeemError ? (
              <div
                role="alert"
                aria-live="assertive"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {redeemError}
              </div>
            ) : null}

            <div className="rounded-xl border border-[#E5E7EB] bg-slate-50 p-4">
              <p className="text-lg font-semibold text-slate-900">
                {selectedOffer.title}
              </p>
              <p className="mt-1 text-sm text-slate-600">
                {selectedOffer.partner_detail?.name || 'Partner offer'}
              </p>
              <p className="mt-2 text-sm text-slate-600">
                {formatValidity(selectedOffer)}
              </p>
              <p className="mt-1 inline-flex rounded-full border border-primary-200 bg-primary-50 px-2.5 py-0.5 text-xs font-medium text-primary-800">
                {formatDiscountLabel(selectedOffer)}
              </p>
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                <span className="rounded-full border border-[#E5E7EB] bg-white px-2 py-0.5 text-slate-600">
                  {CATEGORY_LABELS[offerCategory(selectedOffer)]}
                </span>
                <span className="rounded-full border border-[#E5E7EB] bg-white px-2 py-0.5 text-slate-600">
                  {isOnlineOffer(selectedOffer) ? 'Online' : 'In person'}
                </span>
              </div>
            </div>

            <p className="text-sm text-slate-600">
              {truncateText(selectedOffer.description, 280)}
            </p>

            {selectedOffer.code ? (
              <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
                <p className="text-xs uppercase tracking-wide text-slate-500">
                  Redemption code
                </p>
                <p className="mt-1 text-base font-semibold text-slate-900">
                  {selectedOffer.code}
                </p>
              </div>
            ) : null}

            {selectedOffer.terms ? (
              <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 text-sm text-slate-600">
                <p className="mb-1 text-xs uppercase tracking-wide text-slate-500">
                  Terms
                </p>
                <p>{selectedOffer.terms}</p>
              </div>
            ) : null}

            {selectedOffer.partner_detail?.website_url ? (
              <a
                href={selectedOffer.partner_detail.website_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-sm font-medium text-primary-800 hover:underline"
              >
                <Globe className="h-4 w-4" />
                Visit partner website
              </a>
            ) : null}

            <div className="flex flex-wrap gap-2 pt-1">
              {selectedOffer.is_redeemed ? (
                <span className="inline-flex h-10 items-center rounded-full border border-emerald-200 bg-emerald-50 px-4 text-sm font-medium text-emerald-700">
                  Redeemed
                </span>
              ) : (
                <Button
                  type="button"
                  className="h-10 rounded-full bg-primary-800 px-5 text-white hover:bg-primary-900"
                  onClick={() => void handleRedeemConfirm()}
                  disabled={isUpdatingOfferId === selectedOffer.id}
                >
                  {isUpdatingOfferId === selectedOffer.id
                    ? 'Redeeming...'
                    : 'Confirm redeem'}
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                className="h-10 rounded-full border-[#E5E7EB]"
                onClick={() => setIsRedeemDrawerOpen(false)}
              >
                Close
              </Button>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 text-sm text-slate-500">
            Select an offer from the feed to view details.
          </div>
        )}
      </aside>
    </AppShell>
  );
}
