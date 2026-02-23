'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { isAxiosError } from 'axios';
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
  deletePost,
  fetchConnectionRequests,
  fetchSuggestedProfiles,
  formatName,
  hidePost,
  reportPost,
  registerForEvent,
  unhidePost,
  updatePost,
  type Event,
  type FeedItem,
  type PostReportReason,
  type Profile,
  type SocialPost,
} from '@/lib/feed';
import { FeedList } from '@/components/feed/feed-list';
import { RightPanel } from '@/components/feed/right-panel';
import type { UserRole } from '@/types';
import { useProfileMe } from '@/lib/hooks/use-profile-me';
import { useFeed, useInvalidateFeed } from '@/lib/hooks/use-api';
import { cn } from '@/lib/utils';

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

type PostActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; error: string };

type FeedToast = {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'error';
  actionLabel?: string;
  onAction?: () => Promise<void> | void;
  durationMs?: number;
};

export function FeedPage() {
  // ---- Data hooks ----
  const { data: feedData, isLoading: isFeedLoading, error: feedError } = useFeed();
  const invalidateFeed = useInvalidateFeed();
  const { data: profileData } = useProfileMe();

  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [suggestedConnections, setSuggestedConnections] = useState<Profile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [noticeMessage, setNoticeMessage] = useState('');
  const [role, setRole] = useState<UserRole | null>(null);
  const [isUpdatingEvent, setIsUpdatingEvent] = useState<number | null>(null);
  const [viewerProfile, setViewerProfile] = useState<Profile | null>(null);
  const [toast, setToast] = useState<FeedToast | null>(null);
  const [pendingToastActionId, setPendingToastActionId] = useState<number | null>(null);
  const postsRef = useRef<SocialPost[]>([]);

  // Sync feed data from react-query
  useEffect(() => {
    if (feedData) {
      const result = feedData as { posts?: SocialPost[]; events?: Event[] };
      setPosts(result.posts ?? []);
      setEvents(result.events ?? []);
      setIsLoading(false);
    }
    if (feedError) {
      const message = isAxiosError(feedError)
        ? (feedError.response?.data?.detail || feedError.response?.data?.error || 'Unable to load the home feed.')
        : 'Unable to load the home feed.';
      setErrorMessage(message);
      setPosts(mockPosts);
      setEvents(mockEvents);
      setNoticeMessage('Showing sample feed items until the feed endpoints are available.');
      setIsLoading(false);
    }
    if (!isFeedLoading && !feedData && !feedError) {
      setIsLoading(false);
    }
  }, [feedData, feedError, isFeedLoading]);

  // Sync viewer profile from react-query
  useEffect(() => {
    if (!profileData) return;
    const nextRole = (profileData.profile?.role as UserRole | undefined) || null;
    setRole(nextRole);
    setViewerProfile(
      profileData.profile?.id
        ? {
            id: profileData.profile.id,
            user: {
              id: profileData.user?.id ?? 0,
              username: profileData.user?.username || 'alumni',
              first_name: profileData.user?.first_name || '',
              last_name: profileData.user?.last_name || '',
            },
            current_occupation: profileData.profile.current_occupation || undefined,
            profile_picture_url: profileData.profile.profile_picture_url || undefined,
          }
        : null
    );
  }, [profileData]);

  useEffect(() => {
    postsRef.current = posts;
  }, [posts]);

  useEffect(() => {
    if (!toast) {
      return;
    }
    const timeout = window.setTimeout(() => {
      setToast((current) => (current?.id === toast.id ? null : current));
      setPendingToastActionId((current) =>
        current === toast.id ? null : current
      );
    }, toast.durationMs ?? 3000);
    return () => window.clearTimeout(timeout);
  }, [toast]);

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

  // Load suggested connections when viewer profile is known
  useEffect(() => {
    if (profileData?.profile?.id) {
      void loadSuggestedConnections(profileData.profile.id);
    }
  }, [profileData?.profile?.id, loadSuggestedConnections]);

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

  const getActionErrorMessage = useCallback(
    (error: unknown, fallback: string) => {
      if (!isAxiosError(error)) {
        return fallback;
      }
      const data = error.response?.data as
        | { detail?: unknown; error?: unknown; content?: unknown }
        | undefined;
      if (typeof data?.detail === 'string' && data.detail.trim()) {
        return data.detail;
      }
      if (typeof data?.error === 'string' && data.error.trim()) {
        return data.error;
      }
      if (typeof data?.content === 'string' && data.content.trim()) {
        return data.content;
      }
      return fallback;
    },
    []
  );

  const showToast = useCallback((nextToast: Omit<FeedToast, 'id'>) => {
    setToast({
      id: Date.now(),
      ...nextToast,
    });
  }, []);

  const getPostSnapshot = useCallback((postId: number) => {
    const currentPosts = postsRef.current;
    const index = currentPosts.findIndex((post) => post.id === postId);
    if (index === -1) {
      return null;
    }
    return {
      post: currentPosts[index],
      index,
    };
  }, []);

  const restorePostSnapshot = useCallback(
    (snapshot: { post: SocialPost; index: number } | null) => {
      if (!snapshot) {
        return;
      }
      setPosts((prev) => {
        if (prev.some((item) => item.id === snapshot.post.id)) {
          return prev;
        }
        const next = [...prev];
        const safeIndex = Math.min(Math.max(snapshot.index, 0), next.length);
        next.splice(safeIndex, 0, snapshot.post);
        return next;
      });
    },
    []
  );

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
      void invalidateFeed();
      return { ok: true };
    } catch (error) {
      setPosts((prev) => prev.filter((item) => item.id !== tempId));
      let message = 'Unable to create your post.';
      if (isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
      return { ok: false, error: message };
    }
  };

  const handleEditPost = useCallback(
    async (
      postId: number,
      payload: { content: string }
    ): Promise<PostActionResult<SocialPost>> => {
      try {
        const updated = await updatePost(postId, { content: payload.content });
        setPosts((prev) =>
          prev.map((post) => (post.id === postId ? updated : post))
        );
        return { ok: true, data: updated };
      } catch (error) {
        return {
          ok: false,
          error: getActionErrorMessage(error, 'Unable to save this post.'),
        };
      }
    },
    [getActionErrorMessage]
  );

  const handleDeletePost = useCallback(
    async (postId: number): Promise<PostActionResult> => {
      const snapshot = getPostSnapshot(postId);
      if (!snapshot) {
        return { ok: false, error: 'Post is no longer available.' };
      }
      setPosts((prev) => prev.filter((post) => post.id !== postId));
      try {
        await deletePost(postId);
        showToast({ message: 'Post deleted.', tone: 'success' });
        return { ok: true };
      } catch (error) {
        restorePostSnapshot(snapshot);
        showToast({
          message: getActionErrorMessage(error, 'Unable to delete this post.'),
          tone: 'error',
        });
        return {
          ok: false,
          error: getActionErrorMessage(error, 'Unable to delete this post.'),
        };
      }
    },
    [getActionErrorMessage, getPostSnapshot, restorePostSnapshot, showToast]
  );

  const handleHidePost = useCallback(
    async (postId: number): Promise<PostActionResult> => {
      const snapshot = getPostSnapshot(postId);
      if (!snapshot) {
        return { ok: false, error: 'Post is no longer available.' };
      }
      setPosts((prev) => prev.filter((post) => post.id !== postId));
      try {
        await hidePost(postId);
        showToast({
          message: 'Post hidden.',
          tone: 'info',
          actionLabel: 'Undo',
          durationMs: 5000,
          onAction: async () => {
            await unhidePost(postId);
            restorePostSnapshot(snapshot);
            showToast({ message: 'Post restored.', tone: 'success' });
          },
        });
        return { ok: true };
      } catch (error) {
        restorePostSnapshot(snapshot);
        showToast({
          message: getActionErrorMessage(error, 'Unable to hide this post.'),
          tone: 'error',
        });
        return {
          ok: false,
          error: getActionErrorMessage(error, 'Unable to hide this post.'),
        };
      }
    },
    [getActionErrorMessage, getPostSnapshot, restorePostSnapshot, showToast]
  );

  const handleReportPost = useCallback(
    async (
      postId: number,
      payload: { reason: PostReportReason; details?: string }
    ): Promise<PostActionResult> => {
      try {
        await reportPost(postId, payload);
        showToast({
          message: 'Thanks, we received your report.',
          tone: 'success',
        });
        return { ok: true };
      } catch (error) {
        return {
          ok: false,
          error: getActionErrorMessage(error, 'Unable to submit your report.'),
        };
      }
    },
    [getActionErrorMessage, showToast]
  );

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

  const handleToastAction = useCallback(async () => {
    if (!toast?.actionLabel || !toast.onAction || pendingToastActionId === toast.id) {
      return;
    }
    setPendingToastActionId(toast.id);
    try {
      await toast.onAction();
      setToast((current) => (current?.id === toast.id ? null : current));
    } catch (error) {
      showToast({
        message: getActionErrorMessage(error, 'Unable to undo this action.'),
        tone: 'error',
      });
    } finally {
      setPendingToastActionId((current) =>
        current === toast.id ? null : current
      );
    }
  }, [
    getActionErrorMessage,
    pendingToastActionId,
    showToast,
    toast,
  ]);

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
              onEditPost={handleEditPost}
              onDeletePost={handleDeletePost}
              onHidePost={handleHidePost}
              onReportPost={handleReportPost}
            />
          </div>
        )}
      </PageShell>
      <div className="sr-only" aria-live="polite">
        {toast?.message || ''}
      </div>
      {toast ? (
        <div className="pointer-events-none fixed bottom-6 right-6 z-[70] max-w-sm">
          <div
            className={cn(
              'pointer-events-auto flex items-center gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg',
              toast.tone === 'success' &&
                'border-emerald-200 bg-emerald-50 text-emerald-800',
              toast.tone === 'info' && 'border-[#E5E7EB] bg-white text-slate-700',
              toast.tone === 'error' && 'border-red-200 bg-red-50 text-red-700'
            )}
          >
            <span className="flex-1">{toast.message}</span>
            {toast.actionLabel ? (
              <button
                type="button"
                onClick={() => {
                  void handleToastAction();
                }}
                disabled={pendingToastActionId === toast.id}
                className="text-xs font-semibold underline underline-offset-2 disabled:opacity-60"
              >
                {pendingToastActionId === toast.id
                  ? 'Undoing...'
                  : toast.actionLabel}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
