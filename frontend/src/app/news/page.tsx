'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
  const [commentsByPost, setCommentsByPost] = useState<
    Record<number, NewsComment[]>
  >({});
  const [expandedPosts, setExpandedPosts] = useState<Record<number, boolean>>(
    {}
  );
  const [commentDrafts, setCommentDrafts] = useState<Record<number, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [isTogglingLike, setIsTogglingLike] = useState<number | null>(null);
  const [isSubmittingComment, setIsSubmittingComment] = useState<number | null>(
    null
  );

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
  }, []);

  const upcomingEvents = useMemo(
    () => events.filter((event) => event.status !== 'completed').slice(0, 4),
    [events]
  );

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

  return (
    <AppShell title="News & events">
      <section className="container mx-auto px-4 pb-12">
        <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">
              News and events feed
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Stay up to date with alumni announcements and upcoming gatherings.
            </p>
          </div>
          <Link href="/events">
            <Button variant="outline">View all events</Button>
          </Link>
        </div>

        {errorMessage ? (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {errorMessage}
          </div>
        ) : null}

        {isLoading ? (
          <div className="rounded-lg border border-gray-200 bg-white p-6 text-sm text-gray-600">
            Loading news and events...
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
            <div className="space-y-6">
              {newsPosts.length === 0 ? (
                <Card>
                  <CardContent className="p-6 text-sm text-gray-600">
                    No news posts published yet.
                  </CardContent>
                </Card>
              ) : (
                newsPosts.map((post) => (
                  <Card key={post.id}>
                    <CardHeader>
                      <CardTitle className="text-xl text-primary-800">
                        {post.title}
                      </CardTitle>
                      <p className="text-xs text-gray-500">
                        {formatName(post.author_detail)} -{' '}
                        {new Date(
                          post.published_at || post.created_at
                        ).toLocaleDateString()}
                      </p>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <p className="text-sm text-gray-700">{post.body}</p>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
                        <button
                          type="button"
                          className="flex items-center gap-1 text-primary-700 hover:text-primary-900"
                          onClick={() => handleLikeToggle(post)}
                          disabled={isTogglingLike === post.id}
                        >
                          {post.is_liked ? 'Unlike' : 'Like'} - {post.like_count}
                        </button>
                        <button
                          type="button"
                          className="text-gray-600 hover:text-gray-900"
                          onClick={() => toggleComments(post.id)}
                        >
                          Comments - {post.comment_count}
                        </button>
                      </div>

                      {expandedPosts[post.id] ? (
                        <div className="space-y-3 border-t border-gray-200 pt-4">
                          {(commentsByPost[post.id] || []).length === 0 ? (
                            <p className="text-sm text-gray-500">
                              Be the first to comment.
                            </p>
                          ) : (
                            (commentsByPost[post.id] || []).map((comment) => (
                              <div key={comment.id} className="text-sm text-gray-700">
                                <p className="font-medium text-gray-900">
                                  {formatName(comment.author_detail)}
                                </p>
                                <p>{comment.body}</p>
                                <p className="text-xs text-gray-400">
                                  {new Date(comment.created_at).toLocaleString()}
                                </p>
                              </div>
                            ))
                          )}
                          <div className="space-y-2">
                            <textarea
                              className="min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              placeholder="Add a comment"
                              value={commentDrafts[post.id] || ''}
                              onChange={(event) =>
                                setCommentDrafts((prev) => ({
                                  ...prev,
                                  [post.id]: event.target.value,
                                }))
                              }
                            />
                            <Button
                              size="sm"
                              className="bg-primary-800 hover:bg-primary-900"
                              onClick={() => handleSubmitComment(post.id)}
                              disabled={isSubmittingComment === post.id}
                            >
                              {isSubmittingComment === post.id
                                ? 'Posting...'
                                : 'Post comment'}
                            </Button>
                          </div>
                        </div>
                      ) : null}
                    </CardContent>
                  </Card>
                ))
              )}
            </div>

            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Upcoming events</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {upcomingEvents.length === 0 ? (
                    <p className="text-sm text-gray-500">
                      No events scheduled right now.
                    </p>
                  ) : (
                    upcomingEvents.map((event) => (
                      <div
                        key={event.id}
                        className="rounded-lg border border-gray-200 p-4"
                      >
                        <p className="font-medium text-gray-900">{event.title}</p>
                        <p className="text-xs text-gray-500">
                          {new Date(event.start_at).toLocaleString()}
                        </p>
                        <p className="mt-1 text-sm text-gray-600">
                          {event.location || 'AUPP campus'}
                        </p>
                        {event.spots_remaining !== null ? (
                          <p className="mt-2 text-xs text-gray-500">
                            Spots remaining: {event.spots_remaining}
                          </p>
                        ) : null}
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6 text-sm text-gray-600">
                  Looking for more events? Browse the full calendar and manage your
                  registrations.
                  <div className="mt-4">
                    <Link href="/events">
                      <Button className="w-full bg-primary-800 hover:bg-primary-900">
                        Go to events
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </section>
    </AppShell>
  );
}
