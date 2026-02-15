'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import axios from 'axios';
import { AppShell } from '@/components/layout/app-shell';
import { PageShell } from '@/components/layout/page-shell';
import { Sidebar } from '@/components/feed/sidebar';
import { PrimaryButton, SecondaryButton } from '@/components/ui/action-button';
import { AlertBanner } from '@/components/ui/alert-banner';
import { SkeletonLoader } from '@/components/ui/skeleton-loader';
import { Card, CardContent } from '@/components/ui/card';
import {
  cancelEventRegistration,
  createPost,
  fetchFeed,
  fetchConnectionRequests,
  fetchProfileMe,
  fetchSuggestedProfiles,
  formatName,
  registerForEvent,
  type Event,
  type FeedItem,
  type Profile,
  type SocialPost,
} from '@/lib/feed';
import { FeedList } from '@/components/feed/feed-list';
import { RightPanel } from '@/components/feed/right-panel';
import type { UserRole } from '@/types';

// Lazy load heavy components to reduce initial bundle
const PostComposer = dynamic(
  () => import('@/components/feed/post-composer').then((mod) => mod.PostComposer),
  { ssr: false }
);

const mockPosts: SocialPost[] = [
  {
    id: 101,
    type: 'post',
    text: 'Highlights from the recent alumni founders meetup and key takeaways for current students.',
    visibility: 'alumni',
    status: 'published',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    stats: {
      likeCount: 18,
      commentCount: 4,
      shareCount: 2,
    },
    viewer: {
      liked: false,
      canEdit: false,
    },
    author_detail: {
      id: 1,
      user: {
        id: 1,
        username: 'aupp_admin',
        first_name: 'AUPP',
        last_name: 'Admin',
      },
    },
    media: [
      {
        id: 1,
        type: 'image',
        url: '/images/feed-placeholder-1.svg',
        created_at: new Date().toISOString(),
      },
      {
        id: 2,
        type: 'image',
        url: '/images/feed-placeholder-2.svg',
        created_at: new Date().toISOString(),
      },
    ],
  },
  {
    id: 102,
    type: 'article',
    article_title: 'AUPP career fair spotlight',
    article_content: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Students and alumni connected with hiring partners across fintech, NGO, and tech sectors.',
            },
          ],
        },
      ],
    },
    cover_image_url: '/images/feed-placeholder-2.svg',
    visibility: 'alumni',
    status: 'published',
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 6).toISOString(),
    updated_at: new Date(Date.now() - 1000 * 60 * 60 * 6).toISOString(),
    stats: {
      likeCount: 42,
      commentCount: 12,
      shareCount: 5,
    },
    viewer: {
      liked: true,
      canEdit: false,
    },
    author_detail: {
      id: 2,
      user: {
        id: 2,
        username: 'career_team',
        first_name: 'Career',
        last_name: 'Services',
      },
    },
  },
];

const mockEvents: Event[] = [
  // TODO: Replace mock events when the events feed endpoints are wired in this environment.
  {
    id: 201,
    title: 'Global alumni networking mixer',
    description: 'Meet fellow alumni across industries and regions in this virtual mixer.',
    location: 'Virtual',
    start_at: new Date().toISOString(),
    end_at: null,
    status: 'scheduled',
    is_registered: false,
    registration_count: 42,
    spots_remaining: 18,
  },
];

const mockConnections: Profile[] = [
  // TODO: Replace mock connections when the directory endpoints are wired in this environment.
  {
    id: 301,
    user: {
      id: 301,
      username: 'sophea.cheng',
      first_name: 'Sophea',
      last_name: 'Cheng',
    },
    current_occupation: 'Product Manager at Mekong Labs',
  },
  {
    id: 302,
    user: {
      id: 302,
      username: 'dara.sok',
      first_name: 'Dara',
      last_name: 'Sok',
    },
    current_occupation: 'Data Analyst at Phnom Data Co.',
  },
  {
    id: 303,
    user: {
      id: 303,
      username: 'sreypov.pho',
      first_name: 'Sreypov',
      last_name: 'Pho',
    },
    current_occupation: 'Marketing Lead at Lotus Studio',
  },
];

const isAdminRole = (role?: UserRole | string | null) =>
  role === 'admin' || role === 'moderator';

export function FeedPage() {
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [suggestedConnections, setSuggestedConnections] = useState<Profile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [noticeMessage, setNoticeMessage] = useState('');
  const [role, setRole] = useState<UserRole | null>(null);
  const [isUpdatingEvent, setIsUpdatingEvent] = useState<number | null>(null);
  const [viewerProfile, setViewerProfile] = useState<Profile | null>(null);

  const loadSuggestedConnections = useCallback(async (profileId: number | null) => {
    try {
      const [profiles, requests] = await Promise.all([
        fetchSuggestedProfiles({ limit: 12 }),
        fetchConnectionRequests(),
      ]);
      const connectedIds = new Set<number>();
      const pendingIds = new Set<number>();

      requests.forEach((request) => {
        const otherProfileId = request.is_incoming
          ? request.from_profile
          : request.to_profile;
        if (request.status === 'accepted') connectedIds.add(otherProfileId);
        if (request.status === 'pending') pendingIds.add(otherProfileId);
      });

      const filtered = profiles.filter((profile) => {
        if (profileId && profile.id === profileId) return false;
        if (connectedIds.has(profile.id)) return false;
        if (pendingIds.has(profile.id)) return false;
        return true;
      });
      setSuggestedConnections(filtered.slice(0, 4));
    } catch (error) {
      setSuggestedConnections(mockConnections);
      setNoticeMessage(
        'Showing sample connections until the directory endpoint is available.'
      );
    }
  }, []);

  const loadFeed = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    setNoticeMessage('');

    try {
      // Load feed first to unblock initial render
      const feedResult = await fetchFeed();
      setPosts(feedResult.posts);
      setEvents(feedResult.events);
      setIsLoading(false); // Stop loading spinner once feed is ready

      // Defer profile load until after initial render
      setTimeout(async () => {
        try {
          const profileResult = await fetchProfileMe();
          const profileId = profileResult.profile?.id ?? null;
          const nextRole =
            (profileResult.profile?.role as UserRole | undefined) || null;
          setRole(nextRole);
          setViewerProfile(
            profileResult.profile?.id
              ? {
                  id: profileResult.profile.id,
                  user: {
                    id: profileResult.user?.id ?? 0,
                    username: profileResult.user?.username || 'alumni',
                    first_name: profileResult.user?.first_name || '',
                    last_name: profileResult.user?.last_name || '',
                  },
                  current_occupation:
                    profileResult.profile.current_occupation || undefined,
                  profile_picture_url:
                    profileResult.profile.profile_picture_url || undefined,
                }
              : null
          );
          await loadSuggestedConnections(profileId);
        } catch (error) {
          // Profile load is non-critical, fail silently
          await loadSuggestedConnections(null);
        }
      }, 0);
    } catch (error) {
      let message = 'Unable to load the home feed.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail ||
          error.response?.data?.error ||
          error.message ||
          message;
      }
      setErrorMessage(message);
      setPosts(mockPosts);
      setEvents(mockEvents);
      setNoticeMessage(
        'Showing sample feed items until the feed endpoints are available.'
      );
      setIsLoading(false);
    }
  }, [loadSuggestedConnections]);

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const mediaQuery = window.matchMedia('(min-width: 1280px)');
    const applyScrollLock = () => {
      const value = mediaQuery.matches ? 'hidden' : '';
      document.documentElement.style.overflow = value;
      document.body.style.overflow = value;
    };

    applyScrollLock();
    mediaQuery.addEventListener('change', applyScrollLock);

    return () => {
      mediaQuery.removeEventListener('change', applyScrollLock);
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
    };
  }, []);

  const feedItems = useMemo<FeedItem[]>(() => {
    const items: FeedItem[] = [];
    posts.forEach((post) => {
      items.push({
        type: 'social',
        id: `post-${post.id}`,
        timestamp: new Date(post.created_at).getTime(),
        post,
      });
    });
    events.forEach((event) => {
      items.push({
        type: 'event',
        id: `event-${event.id}`,
        timestamp: new Date(event.start_at).getTime(),
        event,
      });
    });
    return items.sort((a, b) => b.timestamp - a.timestamp);
  }, [posts, events]);

  const upcomingEvents = useMemo(
    () =>
      events
        .filter((event) => event.status !== 'completed')
        .sort(
          (left, right) =>
            new Date(left.start_at).getTime() -
            new Date(right.start_at).getTime()
        )
        .slice(0, 4),
    [events]
  );

  const handleCreatePost = async (payload: {
    text?: string;
    visibility?: 'public' | 'alumni' | 'private';
    media?: Array<{
      type: 'image' | 'video';
      url: string;
      width?: number | null;
      height?: number | null;
    }>;
  }) => {
    const tempId = -Date.now();
    if (!viewerProfile) {
      return { ok: false, error: 'Unable to identify your profile.' };
    }

    const optimisticPost: SocialPost = {
      id: tempId,
      type: 'post',
      text: payload.text || '',
      visibility: payload.visibility || 'alumni',
      status: 'published',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      stats: {
        likeCount: 0,
        commentCount: 0,
        shareCount: 0,
      },
      viewer: {
        liked: false,
        canEdit: true,
      },
      author_detail: viewerProfile,
      media: payload.media?.map((item, index) => ({
        id: tempId - index - 1,
        type: item.type,
        url: item.url,
        width: item.width,
        height: item.height,
        created_at: new Date().toISOString(),
      })),
    };

    setPosts((prev) => [optimisticPost, ...prev]);
    try {
      const created = await createPost(payload);
      setPosts((prev) =>
        prev.map((item) => (item.id === tempId ? created : item))
      );
      return { ok: true };
    } catch (error) {
      setPosts((prev) => prev.filter((item) => item.id !== tempId));
      let message = 'Unable to create your post.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
      return { ok: false, error: message };
    }
  };

  const updateEventState = (eventId: number, isRegistered: boolean) => {
    setEvents((prev) =>
      prev.map((event) => {
        if (event.id !== eventId) {
          return event;
        }
        const nextCount = event.registration_count ?? 0;
        const updatedCount = isRegistered ? nextCount + 1 : Math.max(nextCount - 1, 0);
        const nextSpots =
          event.spots_remaining === null
            ? null
            : Math.max(event.spots_remaining + (isRegistered ? -1 : 1), 0);
        return {
          ...event,
          registration_count: updatedCount,
          is_registered: isRegistered,
          spots_remaining: nextSpots,
        };
      })
    );
  };

  const handleRegister = async (eventId: number) => {
    setIsUpdatingEvent(eventId);
    try {
      await registerForEvent(eventId);
      updateEventState(eventId, true);
    } catch (error) {
      // Keep UI responsive on register failure.
    } finally {
      setIsUpdatingEvent(null);
    }
  };

  const handleCancelRegistration = async (eventId: number) => {
    setIsUpdatingEvent(eventId);
    try {
      await cancelEventRegistration(eventId);
      updateEventState(eventId, false);
    } catch (error) {
      // Keep UI responsive on cancel failure.
    } finally {
      setIsUpdatingEvent(null);
    }
  };

  const isAdmin = isAdminRole(role);

  return (
    <AppShell title="Home">
      <PageShell
        className="xl:h-[calc(100vh-128px)] xl:overflow-hidden"
        containerClassName="xl:mt-0 xl:h-full xl:pt-6"
        contentClassName="xl:min-h-0 xl:overflow-y-auto xl:pr-2 xl:pb-6"
        leftSidebar={
          <Sidebar
            isAdmin={isAdmin}
            viewer={
              viewerProfile
                ? {
                    name: formatName(viewerProfile),
                    username: viewerProfile.user.username,
                    roleLabel: isAdmin ? 'Admin access' : undefined,
                    currentOccupation: viewerProfile.current_occupation,
                    profilePictureUrl: viewerProfile.profile_picture_url,
                    profilePictureVersion: viewerProfile.avatar_version ?? null,
                  }
                : null
            }
          />
        }
        rightSidebar={
          <RightPanel
            upcomingEvents={upcomingEvents}
            suggestedConnections={suggestedConnections}
          />
        }
      >
        <Card variant="panel">
          <CardContent className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-[20px] font-semibold text-slate-900">Feed</h1>
                <p className="mt-1 text-sm text-slate-500">
                  Catch up on alumni updates, events, and community highlights.
                </p>
              </div>
              {isAdmin ? (
                <div className="flex flex-wrap gap-2">
                  <Link href="/news">
                    <SecondaryButton size="sm">Create post</SecondaryButton>
                  </Link>
                  <Link href="/events">
                    <PrimaryButton size="sm">Create event</PrimaryButton>
                  </Link>
                </div>
              ) : null}
            </div>
          </CardContent>
        </Card>

        {errorMessage ? (
          <AlertBanner variant="error" title="Unable to load feed">
            {errorMessage}
          </AlertBanner>
        ) : null}

        {noticeMessage ? (
          <AlertBanner variant="warning">{noticeMessage}</AlertBanner>
        ) : null}

        {isLoading ? (
          <div className="space-y-4">
            <SkeletonLoader rows={3} />
            <SkeletonLoader rows={5} />
          </div>
        ) : (
          <div className="space-y-4">
            <PostComposer
              onCreatePost={handleCreatePost}
              avatarUrl={viewerProfile?.profile_picture_url}
              avatarVersion={viewerProfile?.avatar_version ?? null}
              displayName={viewerProfile ? formatName(viewerProfile) : null}
            />
            <FeedList
              items={feedItems}
              isUpdatingEvent={isUpdatingEvent}
              onRegister={handleRegister}
              onCancelRegistration={handleCancelRegistration}
              viewerProfile={viewerProfile}
            />
          </div>
        )}
      </PageShell>
    </AppShell>
  );
}
