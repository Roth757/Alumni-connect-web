'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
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
import { ProfileLink } from '@/components/profile/profile-link';
import { Input } from '@/components/ui/input';
import api from '@/lib/api';

type UserSummary = {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
};

type Profile = {
  id: number;
  user: UserSummary;
};

type NewsPost = {
  id: number;
  title: string;
  body: string;
  published_at: string | null;
  created_at: string;
  author_detail: Profile;
  like_count: number;
  comment_count: number;
  is_liked: boolean;
};

type NewsComment = {
  id: number;
  body: string;
  created_at: string;
  author_detail: Profile;
};

type Event = {
  id: number;
  title: string;
  description: string;
  location: string;
  start_at: string;
  end_at: string | null;
  status: string;
  is_registered: boolean;
  spots_remaining: number | null;
};

const formatName = (profile: Profile) => {
  const fullName = `${profile.user.first_name} ${profile.user.last_name}`.trim();
  return fullName || profile.user.username;
};

export default function NewsPage() {
  const [newsPosts, setNewsPosts] = useState<NewsPost[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [viewerRole, setViewerRole] = useState<string | null>(null);
  const [commentsByPost, setCommentsByPost] = useState<
    Record<number, NewsComment[]>
  >({});
  const [expandedPosts, setExpandedPosts] = useState<Record<number, boolean>>(
    {}
  );
  const [commentDrafts, setCommentDrafts] = useState<Record<number, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [createErrorMessage, setCreateErrorMessage] = useState('');
  const [createSuccessMessage, setCreateSuccessMessage] = useState('');
  const [isTogglingLike, setIsTogglingLike] = useState<number | null>(null);
  const [isSubmittingComment, setIsSubmittingComment] = useState<number | null>(
    null
  );
  const [isSubmittingPost, setIsSubmittingPost] = useState(false);
  const [editingPostId, setEditingPostId] = useState<number | null>(null);
  const [editPostDraft, setEditPostDraft] = useState({
    title: '',
    body: '',
    status: 'published',
  });
  const [isUpdatingEvent, setIsUpdatingEvent] = useState<number | null>(null);
  const [postDraft, setPostDraft] = useState({
    title: '',
    body: '',
    status: 'published',
  });

  const canManageContent =
    viewerRole === 'staff' || viewerRole === 'admin' || viewerRole === 'moderator';

  const loadFeed = async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const [newsResponse, eventResponse] = await Promise.all([
        api.get('/news/posts/'),
        api.get('/events/'),
      ]);
      setNewsPosts(newsResponse.data || []);
      setEvents(eventResponse.data || []);
    } catch (error) {
      let message = 'Unable to load the news feed.';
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
    const loadViewerRole = async () => {
      try {
        const response = await api.get('/profile/me/');
        setViewerRole(response.data?.profile?.role || null);
      } catch (error) {
        setViewerRole(null);
      }
    };
    loadViewerRole();
  }, []);

  const updateEventState = (eventId: number, isRegistered: boolean) => {
    setEvents((prev) =>
      prev.map((event) => {
        if (event.id !== eventId) {
          return event;
        }
        const nextSpots =
          event.spots_remaining === null
            ? null
            : Math.max(event.spots_remaining + (isRegistered ? -1 : 1), 0);
        return {
          ...event,
          is_registered: isRegistered,
          spots_remaining: nextSpots,
        };
      })
    );
  };

  const upcomingEvents = useMemo(
    () => events.filter((event) => event.status !== 'completed').slice(0, 4),
    [events]
  );

  const feedItems = useMemo(() => {
    const newsItems = newsPosts.map((post) => ({
      id: `news-${post.id}`,
      type: 'news' as const,
      timestamp: new Date(post.published_at || post.created_at).getTime(),
      post,
    }));
    const eventItems = events.map((event) => ({
      id: `event-${event.id}`,
      type: 'event' as const,
      timestamp: new Date(event.start_at).getTime(),
      event,
    }));
    return [...newsItems, ...eventItems].sort((a, b) => b.timestamp - a.timestamp);
  }, [newsPosts, events]);

  const toggleComments = async (postId: number) => {
    const isExpanded = expandedPosts[postId];
    setExpandedPosts((prev) => ({ ...prev, [postId]: !isExpanded }));
    if (!isExpanded && !commentsByPost[postId]) {
      try {
        const response = await api.get('/news/comments/', {
          params: { post: postId },
        });
        setCommentsByPost((prev) => ({ ...prev, [postId]: response.data || [] }));
      } catch (error) {
        // Ignore comment load errors per post.
      }
    }
  };

  const handleLikeToggle = async (post: NewsPost) => {
    setIsTogglingLike(post.id);
    try {
      if (post.is_liked) {
        const response = await api.get('/news/likes/', {
          params: { post: post.id },
        });
        const like = response.data?.[0];
        if (like?.id) {
          await api.delete(`/news/likes/${like.id}/`);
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
        await api.post('/news/likes/', { post: post.id });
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
      const response = await api.post('/news/comments/', {
        post: postId,
        body,
      });
      setCommentsByPost((prev) => ({
        ...prev,
        [postId]: [...(prev[postId] || []), response.data],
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

  const handleRegister = async (eventId: number) => {
    setIsUpdatingEvent(eventId);
    try {
      await api.post('/event-registrations/', { event: eventId });
      updateEventState(eventId, true);
    } catch (error) {
      // Ignore registration errors here.
    } finally {
      setIsUpdatingEvent(null);
    }
  };

  const handleCancel = async (eventId: number) => {
    setIsUpdatingEvent(eventId);
    try {
      const response = await api.get('/event-registrations/', {
        params: { event: eventId },
      });
      const registration = response.data?.[0];
      if (registration?.id) {
        await api.patch(`/event-registrations/${registration.id}/`, {
          status: 'canceled',
        });
      }
      updateEventState(eventId, false);
    } catch (error) {
      // Ignore cancel errors here.
    } finally {
      setIsUpdatingEvent(null);
    }
  };

  const handleCreatePost = async () => {
    const title = postDraft.title.trim();
    const body = postDraft.body.trim();
    if (!title || !body) {
      setCreateErrorMessage('Title and body are required.');
      setCreateSuccessMessage('');
      return;
    }
    setIsSubmittingPost(true);
    setCreateErrorMessage('');
    setCreateSuccessMessage('');
    try {
      await api.post('/news/posts/', {
        title,
        body,
        status: postDraft.status,
      });
      setCreateSuccessMessage('News post created.');
      setPostDraft({ title: '', body: '', status: 'published' });
      await loadFeed();
    } catch (error) {
      let message = 'Unable to create news post.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setCreateErrorMessage(message);
    } finally {
      setIsSubmittingPost(false);
    }
  };

  const startEditPost = (post: NewsPost) => {
    setEditingPostId(post.id);
    setEditPostDraft({
      title: post.title,
      body: post.body,
      status: post.published_at ? 'published' : 'draft',
    });
  };

  const cancelEditPost = () => {
    setEditingPostId(null);
    setEditPostDraft({ title: '', body: '', status: 'published' });
  };

  const handleUpdatePost = async (postId: number) => {
    const title = editPostDraft.title.trim();
    const body = editPostDraft.body.trim();
    if (!title || !body) {
      setCreateErrorMessage('Title and body are required.');
      return;
    }
    setIsSubmittingPost(true);
    setCreateErrorMessage('');
    setCreateSuccessMessage('');
    try {
      await api.patch(`/news/posts/${postId}/`, {
        title,
        body,
        status: editPostDraft.status,
      });
      setCreateSuccessMessage('News post updated.');
      cancelEditPost();
      await loadFeed();
    } catch (error) {
      let message = 'Unable to update news post.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setCreateErrorMessage(message);
    } finally {
      setIsSubmittingPost(false);
    }
  };

  const handleDeletePost = async (postId: number) => {
    setCreateErrorMessage('');
    setCreateSuccessMessage('');
    try {
      await api.delete(`/news/posts/${postId}/`);
      setCreateSuccessMessage('News post deleted.');
      await loadFeed();
    } catch (error) {
      let message = 'Unable to delete news post.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setCreateErrorMessage(message);
    }
  };

  return (
    <AppShell title="News & events">
      <DashboardLayout
        rightSidebar={
          <div className="space-y-6">
            {canManageContent ? (
              <SectionCard title="Create news post">
                <div className="space-y-3">
                  {createErrorMessage ? (
                    <AlertBanner variant="error">{createErrorMessage}</AlertBanner>
                  ) : null}
                  {createSuccessMessage ? (
                    <AlertBanner variant="success">{createSuccessMessage}</AlertBanner>
                  ) : null}
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">
                      Title
                    </label>
                    <Input
                      value={postDraft.title}
                      onChange={(event) =>
                        setPostDraft((prev) => ({
                          ...prev,
                          title: event.target.value,
                        }))
                      }
                      placeholder="News headline"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">
                      Body
                    </label>
                    <textarea
                      className="min-h-[120px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      value={postDraft.body}
                      onChange={(event) =>
                        setPostDraft((prev) => ({
                          ...prev,
                          body: event.target.value,
                        }))
                      }
                      placeholder="Write the announcement..."
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">
                      Status
                    </label>
                    <select
                      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      value={postDraft.status}
                      onChange={(event) =>
                        setPostDraft((prev) => ({
                          ...prev,
                          status: event.target.value,
                        }))
                      }
                    >
                      <option value="published">Publish now</option>
                      <option value="draft">Save as draft</option>
                    </select>
                  </div>
                  <PrimaryButton
                    onClick={handleCreatePost}
                    disabled={isSubmittingPost}
                  >
                    {isSubmittingPost ? 'Publishing...' : 'Publish news'}
                  </PrimaryButton>
                </div>
              </SectionCard>
            ) : null}
            <SectionCard
              title="Upcoming events"
              actions={
                <Link href="/events">
                  <SecondaryButton size="sm">View all</SecondaryButton>
                </Link>
              }
            >
              <div className="space-y-4">
                {upcomingEvents.length === 0 ? (
                  <EmptyState
                    title="No events scheduled right now"
                    description="Check the calendar for new reunions and mixers."
                  />
                ) : (
                  upcomingEvents.map((event) => (
                    <div
                      key={event.id}
                      className="rounded-lg border border-border p-4"
                    >
                      <p className="font-medium text-foreground">{event.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(event.start_at).toLocaleString()}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {event.location || 'AUPP campus'}
                      </p>
                      {event.spots_remaining !== null ? (
                        <p className="mt-2 text-xs text-muted-foreground">
                          Spots remaining: {event.spots_remaining}
                        </p>
                      ) : null}
                    </div>
                  ))
                )}
              </div>
            </SectionCard>
          </div>
        }
      >
        <PageHeader
          title="News and events feed"
          subtitle="Stay up to date with alumni announcements and upcoming gatherings."
          actions={
            <Link href="/events">
              <SecondaryButton>View all events</SecondaryButton>
            </Link>
          }
        />

        {errorMessage ? (
          <AlertBanner variant="error" title="Unable to load news">
            {errorMessage}
          </AlertBanner>
        ) : null}

        {isLoading ? (
          <SkeletonLoader rows={4} />
        ) : feedItems.length === 0 ? (
          <EmptyState
            title="No announcements yet"
            description="Check back for news posts and upcoming events."
          />
        ) : (
          <div className="space-y-6">
            {feedItems.map((item) =>
              item.type === 'news' ? (
                <Card key={item.id}>
                  <CardHeader>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase text-muted-foreground">
                          News
                        </p>
                        <CardTitle className="text-xl text-primary-800">
                          {item.post.title}
                        </CardTitle>
                        <p className="text-xs text-muted-foreground">
                          <ProfileLink
                            username={item.post.author_detail.user.username}
                            className="font-medium text-foreground"
                            title={formatName(item.post.author_detail)}
                          >
                            {formatName(item.post.author_detail)}
                          </ProfileLink>{' '}
                          -{' '}
                          {new Date(
                            item.post.published_at || item.post.created_at
                          ).toLocaleDateString()}
                        </p>
                      </div>
                      {canManageContent ? (
                        <div className="flex items-center gap-2">
                          {editingPostId === item.post.id ? (
                            <SecondaryButton size="sm" onClick={cancelEditPost}>
                              Cancel
                            </SecondaryButton>
                          ) : (
                            <SecondaryButton
                              size="sm"
                              onClick={() => startEditPost(item.post)}
                            >
                              Edit
                            </SecondaryButton>
                          )}
                          <SecondaryButton
                            size="sm"
                            onClick={() => handleDeletePost(item.post.id)}
                          >
                            Delete
                          </SecondaryButton>
                        </div>
                      ) : null}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {editingPostId === item.post.id ? (
                      <div className="space-y-3">
                        <Input
                          value={editPostDraft.title}
                          onChange={(event) =>
                            setEditPostDraft((prev) => ({
                              ...prev,
                              title: event.target.value,
                            }))
                          }
                        />
                        <textarea
                          className="min-h-[120px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          value={editPostDraft.body}
                          onChange={(event) =>
                            setEditPostDraft((prev) => ({
                              ...prev,
                              body: event.target.value,
                            }))
                          }
                        />
                        <select
                          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          value={editPostDraft.status}
                          onChange={(event) =>
                            setEditPostDraft((prev) => ({
                              ...prev,
                              status: event.target.value,
                            }))
                          }
                        >
                          <option value="published">Published</option>
                          <option value="draft">Draft</option>
                          <option value="archived">Archived</option>
                        </select>
                        <PrimaryButton
                          onClick={() => handleUpdatePost(item.post.id)}
                          disabled={isSubmittingPost}
                        >
                          {isSubmittingPost ? 'Saving...' : 'Save changes'}
                        </PrimaryButton>
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">{item.post.body}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      <button
                        type="button"
                        className="flex items-center gap-1 text-primary-700 hover:text-primary-900"
                        onClick={() => handleLikeToggle(item.post)}
                        disabled={isTogglingLike === item.post.id}
                      >
                        {item.post.is_liked ? 'Unlike' : 'Like'} - {item.post.like_count}
                      </button>
                      <button
                        type="button"
                        className="text-muted-foreground hover:text-foreground"
                        onClick={() => toggleComments(item.post.id)}
                      >
                        Comments - {item.post.comment_count}
                      </button>
                    </div>

                    {expandedPosts[item.post.id] ? (
                      <div className="space-y-3 border-t border-border pt-4">
                        {(commentsByPost[item.post.id] || []).length === 0 ? (
                          <p className="text-sm text-muted-foreground">
                            Be the first to comment.
                          </p>
                        ) : (
                          (commentsByPost[item.post.id] || []).map((comment) => (
                            <div key={comment.id} className="text-sm text-foreground">
                              <ProfileLink
                                username={comment.author_detail.user.username}
                                className="font-medium text-foreground"
                                title={formatName(comment.author_detail)}
                              >
                                {formatName(comment.author_detail)}
                              </ProfileLink>
                              <p className="text-muted-foreground">{comment.body}</p>
                              <p className="text-xs text-muted-foreground">
                                {new Date(comment.created_at).toLocaleString()}
                              </p>
                            </div>
                          ))
                        )}
                        <div className="space-y-2">
                          <textarea
                            className="min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            placeholder="Add a comment"
                            value={commentDrafts[item.post.id] || ''}
                            onChange={(event) =>
                              setCommentDrafts((prev) => ({
                                ...prev,
                                [item.post.id]: event.target.value,
                              }))
                            }
                          />
                          <PrimaryButton
                            size="sm"
                            onClick={() => handleSubmitComment(item.post.id)}
                            disabled={isSubmittingComment === item.post.id}
                          >
                            {isSubmittingComment === item.post.id
                              ? 'Posting...'
                              : 'Post comment'}
                          </PrimaryButton>
                        </div>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              ) : (
                <Card key={item.id}>
                  <CardHeader>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase text-muted-foreground">
                          Event
                        </p>
                        <CardTitle className="text-xl text-primary-800">
                          {item.event.title}
                        </CardTitle>
                        <p className="text-xs text-muted-foreground">
                          {new Date(item.event.start_at).toLocaleString()}
                        </p>
                      </div>
                      <Link href="/events">
                        <SecondaryButton size="sm">View event</SecondaryButton>
                      </Link>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="text-sm text-muted-foreground">
                      {item.event.description || 'No event description provided.'}
                    </p>
                    <div className="text-sm text-muted-foreground">
                      <p>
                        Location:{' '}
                        <span className="font-medium text-foreground">
                          {item.event.location || 'AUPP campus'}
                        </span>
                      </p>
                    </div>
                    <div>
                      {item.event.is_registered ? (
                        <SecondaryButton
                          size="sm"
                          onClick={() => handleCancel(item.event.id)}
                          disabled={isUpdatingEvent === item.event.id}
                        >
                          {isUpdatingEvent === item.event.id
                            ? 'Updating...'
                            : 'Cancel registration'}
                        </SecondaryButton>
                      ) : (
                        <PrimaryButton
                          size="sm"
                          onClick={() => handleRegister(item.event.id)}
                          disabled={isUpdatingEvent === item.event.id}
                        >
                          {isUpdatingEvent === item.event.id ? 'Registering...' : 'Register'}
                        </PrimaryButton>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )
            )}
          </div>
        )}
      </DashboardLayout>
    </AppShell>
  );
}
