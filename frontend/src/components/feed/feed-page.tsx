'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
import {
  cancelEventRegistration,
  createNewsComment,
  createNewsLike,
  deleteNewsLike,
  fetchFeed,
  fetchNewsComments,
  fetchNewsLike,
  fetchProfileMe,
  fetchProfiles,
  registerForEvent,
  type Event,
  type FeedItem,
  type NewsComment,
  type NewsPost,
  type Profile,
} from '@/lib/feed';
import { FeedList } from '@/components/feed/feed-list';
import { Sidebar } from '@/components/feed/sidebar';
import { RightPanel } from '@/components/feed/right-panel';
import { PostComposer } from '@/components/feed/post-composer';
import type { UserRole } from '@/types';

const mockNewsPosts: NewsPost[] = [
  // TODO: Replace mock posts when the news feed endpoints are wired in this environment.
  {
    id: 101,
    title: 'Alumni spotlight: Startup founders panel recap',
    body: 'Highlights from the recent alumni founders meetup and key takeaways for current students.',
    published_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
    author_detail: {
      id: 1,
      user: {
        id: 1,
        username: 'aupp_admin',
        first_name: 'AUPP',
        last_name: 'Admin',
      },
    },
    like_count: 12,
    comment_count: 4,
    is_liked: false,
    media: [
      '/images/feed-placeholder-1.svg',
      '/images/feed-placeholder-2.svg',
      '/images/feed-placeholder-3.svg',
    ],
  },
  {
    id: 102,
    title: 'AUPP career fair spotlight',
    body: 'Students and alumni connected with hiring partners across fintech, NGO, and tech sectors.',
    published_at: new Date(Date.now() - 1000 * 60 * 60 * 6).toISOString(),
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 6).toISOString(),
    author_detail: {
      id: 2,
      user: {
        id: 2,
        username: 'career_team',
        first_name: 'Career',
        last_name: 'Services',
      },
    },
    like_count: 6,
    comment_count: 2,
    is_liked: true,
    media: ['/images/feed-placeholder-2.svg'],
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
  const [newsPosts, setNewsPosts] = useState<NewsPost[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [suggestedConnections, setSuggestedConnections] = useState<Profile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [noticeMessage, setNoticeMessage] = useState('');
  const [role, setRole] = useState<UserRole | null>(null);
  const [viewer, setViewer] = useState<{
    name: string;
    roleLabel?: string;
    currentOccupation?: string;
    profilePictureUrl?: string;
  } | null>(null);
  const [commentsByPost, setCommentsByPost] = useState<
    Record<number, NewsComment[]>
  >({});
  const [expandedPosts, setExpandedPosts] = useState<Record<number, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<number, string>>({});
  const [isTogglingLike, setIsTogglingLike] = useState<number | null>(null);
  const [isSubmittingComment, setIsSubmittingComment] = useState<number | null>(
    null
  );
  const [isUpdatingEvent, setIsUpdatingEvent] = useState<number | null>(null);

  const loadSuggestedConnections = async (profileId: number | null) => {
    try {
      const profiles = await fetchProfiles();
      const filtered = profileId
        ? profiles.filter((profile) => profile.id !== profileId)
        : profiles;
      setSuggestedConnections(filtered.slice(0, 4));
    } catch (error) {
      setSuggestedConnections(mockConnections);
      setNoticeMessage(
        'Showing sample connections until the directory endpoint is available.'
      );
    }
  };

  const loadFeed = async () => {
    setIsLoading(true);
    setErrorMessage('');
    setNoticeMessage('');

    try {
      const [feedResult, profileResult] = await Promise.allSettled([
        fetchFeed(),
        fetchProfileMe(),
      ]);

      if (feedResult.status === 'fulfilled') {
        setNewsPosts(feedResult.value.newsPosts);
        setEvents(feedResult.value.events);
      } else {
        setNewsPosts(mockNewsPosts);
        setEvents(mockEvents);
        setNoticeMessage(
          'Showing sample feed items until the news and events endpoints are available.'
        );
      }

      if (profileResult.status === 'fulfilled') {
        const profileId = profileResult.value.profile?.id ?? null;
        const nextRole =
          (profileResult.value.user?.role as UserRole | undefined) || null;
        setRole(nextRole);
        const firstName = profileResult.value.user?.first_name || '';
        const lastName = profileResult.value.user?.last_name || '';
        const fullName = `${firstName} ${lastName}`.trim();
        setViewer({
          name: fullName || 'AUPP Alumni',
          roleLabel: nextRole ? nextRole.toUpperCase() : undefined,
          currentOccupation: profileResult.value.profile?.current_occupation,
          profilePictureUrl: profileResult.value.profile?.profile_picture_url,
        });
        await loadSuggestedConnections(profileId);
      } else {
        setViewer(null);
        await loadSuggestedConnections(null);
      }
    } catch (error) {
      let message = 'Unable to load the home feed.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadFeed();
  }, []);

  const feedItems = useMemo<FeedItem[]>(() => {
    const items: FeedItem[] = [];
    newsPosts.forEach((post) => {
      items.push({
        type: 'news',
        id: `news-${post.id}`,
        timestamp: new Date(post.published_at || post.created_at).getTime(),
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
  }, [newsPosts, events]);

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

  const handleToggleComments = async (postId: number) => {
    const isExpanded = expandedPosts[postId];
    setExpandedPosts((prev) => ({ ...prev, [postId]: !isExpanded }));
    if (!isExpanded && !commentsByPost[postId]) {
      try {
        const comments = await fetchNewsComments(postId);
        setCommentsByPost((prev) => ({ ...prev, [postId]: comments }));
      } catch (error) {
        // Ignore comment load errors per post.
      }
    }
  };

  const handleLikeToggle = async (post: NewsPost) => {
    setIsTogglingLike(post.id);
    try {
      if (post.is_liked) {
        const like = await fetchNewsLike(post.id);
        if (like?.id) {
          await deleteNewsLike(like.id);
        }
        setNewsPosts((prev) =>
          prev.map((item) =>
            item.id === post.id
              ? {
                  ...item,
                  is_liked: false,
                  like_count: Math.max(item.like_count - 1, 0),
                }
              : item
          )
        );
      } else {
        await createNewsLike(post.id);
        setNewsPosts((prev) =>
          prev.map((item) =>
            item.id === post.id
              ? {
                  ...item,
                  is_liked: true,
                  like_count: item.like_count + 1,
                }
              : item
          )
        );
      }
    } catch (error) {
      // Avoid blocking UI for like errors.
    } finally {
      setIsTogglingLike(null);
    }
  };

  const handleSubmitComment = async (postId: number) => {
    const body = (commentDrafts[postId] || '').trim();
    if (!body) {
      return;
    }
    setIsSubmittingComment(postId);
    try {
      const comment = await createNewsComment(postId, body);
      setCommentsByPost((prev) => ({
        ...prev,
        [postId]: [...(prev[postId] || []), comment],
      }));
      setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
      setNewsPosts((prev) =>
        prev.map((item) =>
          item.id === postId
            ? { ...item, comment_count: item.comment_count + 1 }
            : item
        )
      );
    } catch (error) {
      // Ignore comment errors for now.
    } finally {
      setIsSubmittingComment(null);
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
      <section className="container mx-auto px-4 pb-12">
        <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-foreground">
              Alumni home feed
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              See the latest news, events, and announcements from the alumni
              community.
            </p>
          </div>
          {isAdmin ? (
            <div className="flex flex-wrap gap-2">
              {/* TODO: Replace with dedicated admin create routes when available. */}
              <Link href="/news">
                <Button variant="outline">Create post</Button>
              </Link>
              <Link href="/events">
                <Button className="bg-primary-800 hover:bg-primary-900">
                  Create event
                </Button>
              </Link>
            </div>
          ) : null}
        </div>

        {errorMessage ? (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {errorMessage}
          </div>
        ) : null}

        {noticeMessage ? (
          <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">
            {noticeMessage}
          </div>
        ) : null}

        {isLoading ? (
          <div className="rounded-lg border border-border bg-card p-6 text-sm text-muted-foreground">
            Loading your home feed...
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)_300px] lg:h-[calc(100vh-240px)] lg:overflow-hidden">
            <Sidebar isAdmin={isAdmin} viewer={viewer} />
            <div className="space-y-6 lg:h-full lg:overflow-y-auto lg:pr-3">
              <PostComposer />
              <FeedList
                items={feedItems}
                commentsByPost={commentsByPost}
                expandedPosts={expandedPosts}
                commentDrafts={commentDrafts}
                isTogglingLike={isTogglingLike}
                isSubmittingComment={isSubmittingComment}
                isUpdatingEvent={isUpdatingEvent}
                onToggleComments={handleToggleComments}
                onLikeToggle={handleLikeToggle}
                onDraftChange={(postId, value) =>
                  setCommentDrafts((prev) => ({ ...prev, [postId]: value }))
                }
                onSubmitComment={handleSubmitComment}
                onRegister={handleRegister}
                onCancelRegistration={handleCancelRegistration}
              />
            </div>
            <RightPanel
              upcomingEvents={upcomingEvents}
              suggestedConnections={suggestedConnections}
            />
          </div>
        )}
      </section>
    </AppShell>
  );
}
