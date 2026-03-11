'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { isAxiosError } from 'axios';
import type { JSONContent } from '@tiptap/react';
import { useQueryClient } from '@tanstack/react-query';
import {
  CalendarDays,
  Clock3,
  MapPin,
  PencilLine,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { ProfileLink } from '@/components/profile/profile-link';
import { RichTextContent } from '@/components/rich-text/rich-text-content';
import { RichTextInput } from '@/components/rich-text/rich-text-input';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { extractTextFromTiptap } from '@/lib/article';
import api from '@/lib/api';
import {
  createNewsPost,
  deleteNewsPost,
  EVENTS_QUERY_KEY,
  NEWS_QUERY_KEY,
  type EventItem,
  type NewsPost,
  type NewsPostingStyle,
  type NewsStatus,
  updateNewsPost,
  useEvents,
  useNews,
} from '@/lib/hooks/use-api';
import { useProfileMe } from '@/lib/hooks/use-profile-me';
import { hasRichTextContent, richTextFromPlainText } from '@/lib/rich-text';
import { cn } from '@/lib/utils';

type StyleFilter = 'all' | NewsPostingStyle;
type FeedItem =
  | { kind: 'news'; id: string; timestamp: number; post: NewsPost }
  | { kind: 'event'; id: string; timestamp: number; event: EventItem };

type NewsComment = {
  id: number;
  body: string;
  created_at: string;
  author_detail: {
    id: number;
    user: {
      id: number;
      username: string;
      first_name: string;
      last_name: string;
    };
  };
};

type PostDraft = {
  title: string;
  bodyRich: JSONContent;
  postingStyle: NewsPostingStyle;
  status: NewsStatus;
};

const PAGE_SIZE = 7;

const STYLE_OPTIONS: Array<{ value: StyleFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'news', label: 'News' },
  { value: 'feed', label: 'Feed' },
  { value: 'event', label: 'Event' },
];

const initialPostDraft: PostDraft = {
  title: '',
  bodyRich: richTextFromPlainText(''),
  postingStyle: 'news',
  status: 'published',
};

const roleCanManageNews = (role?: string | null) =>
  ['staff', 'admin', 'moderator'].includes(role || '');

const parseStyle = (value: string | null): StyleFilter => {
  if (!value) return 'all';
  if (['news', 'feed', 'event'].includes(value)) {
    return value as NewsPostingStyle;
  }
  return 'all';
};

const parsePage = (value: string | null): number => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return Math.floor(parsed);
};

const formatDateTime = (value?: string | null) => {
  if (!value) return 'Date unavailable';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return 'Date unavailable';
  return parsed.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

const formatName = (author: NewsPost['author_detail']) => {
  const first = author.user?.first_name || '';
  const last = author.user?.last_name || '';
  const joined = `${first} ${last}`.trim();
  return joined || author.user?.username || 'Alumni member';
};

const styleBadgeClass = (style: NewsPostingStyle) => {
  if (style === 'news') return 'border-blue-200 bg-blue-50 text-blue-700';
  if (style === 'feed') return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  return 'border-purple-200 bg-purple-50 text-purple-700';
};

const normalizePayloadError = (error: unknown, fallback: string) => {
  if (!isAxiosError(error)) return fallback;
  const payload = error.response?.data as
    | { detail?: unknown; error?: unknown; [key: string]: unknown }
    | undefined;
  if (typeof payload?.detail === 'string' && payload.detail.trim()) {
    return payload.detail;
  }
  if (typeof payload?.error === 'string' && payload.error.trim()) {
    return payload.error;
  }
  const entries = payload ? Object.entries(payload) : [];
  const [firstKey, firstValue] = entries[0] || [];
  if (typeof firstValue === 'string') {
    return firstKey ? `${firstKey}: ${firstValue}` : firstValue;
  }
  if (Array.isArray(firstValue) && firstValue.length > 0) {
    return firstKey ? `${firstKey}: ${String(firstValue[0])}` : String(firstValue[0]);
  }
  return fallback;
};

const canRegisterForEvent = (event: EventItem) => {
  if (event.status !== 'live') return false;
  const startsAt = Date.parse(event.start_at);
  if (Number.isFinite(startsAt) && startsAt < Date.now()) return false;
  if (event.spots_remaining === null) return true;
  return event.spots_remaining > 0;
};

export default function NewsPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const { data: profileMe } = useProfileMe();
  const canManageContent = roleCanManageNews(profileMe?.profile?.role);

  const [styleFilter, setStyleFilter] = useState<StyleFilter>(
    parseStyle(searchParams.get('style'))
  );
  const [searchQuery, setSearchQuery] = useState((searchParams.get('q') || '').trim());
  const [currentPage, setCurrentPage] = useState(parsePage(searchParams.get('page')));

  const [createDraft, setCreateDraft] = useState<PostDraft>(initialPostDraft);
  const [editingPostId, setEditingPostId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<PostDraft>(initialPostDraft);

  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);

  const [commentsByPost, setCommentsByPost] = useState<Record<number, NewsComment[]>>({});
  const [expandedComments, setExpandedComments] = useState<Record<number, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<number, string>>({});

  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSubmittingPost, setIsSubmittingPost] = useState(false);
  const [isUpdatingEventId, setIsUpdatingEventId] = useState<number | null>(null);
  const [isTogglingLikeId, setIsTogglingLikeId] = useState<number | null>(null);
  const [isSubmittingCommentId, setIsSubmittingCommentId] = useState<number | null>(null);

  useEffect(() => {
    setStyleFilter(parseStyle(searchParams.get('style')));
    setSearchQuery((searchParams.get('q') || '').trim());
    setCurrentPage(parsePage(searchParams.get('page')));
  }, [searchParams]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (styleFilter !== 'all') params.set('style', styleFilter);
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    if (currentPage > 1) params.set('page', String(currentPage));

    const nextQuery = params.toString();
    const currentQuery = searchParams.toString();
    if (nextQuery === currentQuery) return;

    const href = nextQuery ? `${pathname}?${nextQuery}` : pathname;
    router.replace(href, { scroll: false });
  }, [currentPage, pathname, router, searchParams, searchQuery, styleFilter]);

  const newsFilters = useMemo(
    () => ({
      posting_style: styleFilter === 'all' ? undefined : styleFilter,
      q: searchQuery.trim() || undefined,
    }),
    [searchQuery, styleFilter]
  );

  const { data: newsPosts = [], isLoading: isNewsLoading, error: newsError } = useNews(newsFilters);
  const { data: eventItems = [], isLoading: isEventsLoading, error: eventsError } = useEvents(
    { q: searchQuery.trim() || undefined },
    styleFilter === 'all' || styleFilter === 'event'
  );

  useEffect(() => {
    if (newsError) {
      setErrorMessage(normalizePayloadError(newsError, 'Unable to load news posts.'));
      return;
    }
    if (eventsError) {
      setErrorMessage(normalizePayloadError(eventsError, 'Unable to load event feed items.'));
      return;
    }
    setErrorMessage('');
  }, [eventsError, newsError]);

  const feedItems = useMemo<FeedItem[]>(() => {
    const newsFeed: FeedItem[] = newsPosts.map((post) => ({
      kind: 'news',
      id: `news-${post.id}`,
      timestamp: Date.parse(post.published_at || post.created_at) || Date.now(),
      post,
    }));

    const eventFeed: FeedItem[] = (styleFilter === 'all' || styleFilter === 'event'
      ? eventItems
      : []
    ).map((event) => ({
      kind: 'event',
      id: `event-${event.id}`,
      timestamp: Date.parse(event.start_at) || Date.now(),
      event,
    }));

    return [...newsFeed, ...eventFeed].sort((left, right) => right.timestamp - left.timestamp);
  }, [eventItems, newsPosts, styleFilter]);

  const upcomingEvents = useMemo(
    () =>
      eventItems
        .filter((event) => {
          const startsAt = Date.parse(event.start_at);
          return Number.isFinite(startsAt) ? startsAt >= Date.now() : false;
        })
        .sort((left, right) => Date.parse(left.start_at) - Date.parse(right.start_at))
        .slice(0, 4),
    [eventItems]
  );

  const totalPages = useMemo(
    () => Math.max(1, Math.ceil(feedItems.length / PAGE_SIZE)),
    [feedItems.length]
  );

  useEffect(() => {
    if (currentPage <= totalPages) return;
    setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const pageStart = (currentPage - 1) * PAGE_SIZE;
  const pagedFeedItems = useMemo(
    () => feedItems.slice(pageStart, pageStart + PAGE_SIZE),
    [feedItems, pageStart]
  );

  const selectedItem = useMemo(
    () => feedItems.find((item) => item.id === selectedItemId) || null,
    [feedItems, selectedItemId]
  );

  useEffect(() => {
    if (!selectedItemId) return;
    if (feedItems.some((item) => item.id === selectedItemId)) return;
    setSelectedItemId(null);
    setIsDetailsOpen(false);
  }, [feedItems, selectedItemId]);

  const setNewsPostInCache = (
    postId: number,
    updater: (_post: NewsPost) => NewsPost
  ) => {
    queryClient.setQueriesData<NewsPost[]>({ queryKey: NEWS_QUERY_KEY }, (previous) => {
      if (!Array.isArray(previous)) return previous;
      return previous.map((post) => (post.id === postId ? updater(post) : post));
    });
  };

  const handleCreatePost = async () => {
    setErrorMessage('');
    setSuccessMessage('');

    if (!createDraft.title.trim()) {
      setErrorMessage('Title is required.');
      return;
    }
    if (!hasRichTextContent(createDraft.bodyRich)) {
      setErrorMessage('Body is required.');
      return;
    }

    setIsSubmittingPost(true);
    try {
      const plainBody = extractTextFromTiptap(createDraft.bodyRich).trim();
      await createNewsPost({
        title: createDraft.title.trim(),
        body: plainBody,
        body_rich: createDraft.bodyRich,
        posting_style: createDraft.postingStyle,
        status: createDraft.status,
      });
      await queryClient.invalidateQueries({ queryKey: NEWS_QUERY_KEY });
      setCreateDraft(initialPostDraft);
      setSuccessMessage('Post created successfully.');
      setCurrentPage(1);
    } catch (nextError) {
      setErrorMessage(normalizePayloadError(nextError, 'Unable to create post.'));
    } finally {
      setIsSubmittingPost(false);
    }
  };

  const openEditPost = (post: NewsPost) => {
    setEditingPostId(post.id);
    setEditDraft({
      title: post.title,
      bodyRich: (post.body_rich as JSONContent) || richTextFromPlainText(post.body),
      postingStyle: post.posting_style,
      status: post.status,
    });
    setErrorMessage('');
    setSuccessMessage('');
  };

  const cancelEditPost = () => {
    setEditingPostId(null);
    setEditDraft(initialPostDraft);
  };

  const handleUpdatePost = async (postId: number) => {
    setErrorMessage('');
    setSuccessMessage('');

    if (!editDraft.title.trim()) {
      setErrorMessage('Title is required.');
      return;
    }
    if (!hasRichTextContent(editDraft.bodyRich)) {
      setErrorMessage('Body is required.');
      return;
    }

    setIsSubmittingPost(true);
    try {
      const plainBody = extractTextFromTiptap(editDraft.bodyRich).trim();
      await updateNewsPost(postId, {
        title: editDraft.title.trim(),
        body: plainBody,
        body_rich: editDraft.bodyRich,
        posting_style: editDraft.postingStyle,
        status: editDraft.status,
      });
      await queryClient.invalidateQueries({ queryKey: NEWS_QUERY_KEY });
      setSuccessMessage('Post updated successfully.');
      cancelEditPost();
    } catch (nextError) {
      setErrorMessage(normalizePayloadError(nextError, 'Unable to update post.'));
    } finally {
      setIsSubmittingPost(false);
    }
  };

  const handleDeletePost = async (postId: number) => {
    if (typeof window !== 'undefined') {
      const shouldDelete = window.confirm('Delete this post? This action cannot be undone.');
      if (!shouldDelete) return;
    }
    setErrorMessage('');
    setSuccessMessage('');
    try {
      await deleteNewsPost(postId);
      await queryClient.invalidateQueries({ queryKey: NEWS_QUERY_KEY });
      setSuccessMessage('Post deleted successfully.');
    } catch (nextError) {
      setErrorMessage(normalizePayloadError(nextError, 'Unable to delete post.'));
    }
  };

  const toggleComments = async (postId: number) => {
    const isExpanded = Boolean(expandedComments[postId]);
    setExpandedComments((previous) => ({ ...previous, [postId]: !isExpanded }));
    if (isExpanded || commentsByPost[postId]) return;
    try {
      const response = await api.get('/news/comments/', { params: { post: postId } });
      setCommentsByPost((previous) => ({
        ...previous,
        [postId]: Array.isArray(response.data) ? response.data : [],
      }));
    } catch {
      // Keep comments collapsed data empty if fetch fails.
    }
  };

  const handleLikeToggle = async (post: NewsPost) => {
    setIsTogglingLikeId(post.id);
    setErrorMessage('');
    try {
      if (post.is_liked) {
        const likesResponse = await api.get('/news/likes/', { params: { post: post.id } });
        const like = likesResponse.data?.[0];
        if (like?.id) {
          await api.delete(`/news/likes/${like.id}/`);
        }
        setNewsPostInCache(post.id, (current) => ({
          ...current,
          is_liked: false,
          like_count: Math.max(current.like_count - 1, 0),
        }));
      } else {
        await api.post('/news/likes/', { post: post.id });
        setNewsPostInCache(post.id, (current) => ({
          ...current,
          is_liked: true,
          like_count: current.like_count + 1,
        }));
      }
    } catch (nextError) {
      setErrorMessage(normalizePayloadError(nextError, 'Unable to update like status.'));
    } finally {
      setIsTogglingLikeId(null);
    }
  };

  const handleSubmitComment = async (postId: number) => {
    const body = (commentDrafts[postId] || '').trim();
    if (!body) return;

    setIsSubmittingCommentId(postId);
    setErrorMessage('');
    try {
      const response = await api.post('/news/comments/', { post: postId, body });
      const comment = response.data as NewsComment;
      setCommentsByPost((previous) => ({
        ...previous,
        [postId]: [...(previous[postId] || []), comment],
      }));
      setCommentDrafts((previous) => ({ ...previous, [postId]: '' }));
      setNewsPostInCache(postId, (current) => ({
        ...current,
        comment_count: current.comment_count + 1,
      }));
    } catch (nextError) {
      setErrorMessage(normalizePayloadError(nextError, 'Unable to post comment.'));
    } finally {
      setIsSubmittingCommentId(null);
    }
  };

  const updateEventCache = (eventId: number, isRegistered: boolean) => {
    queryClient.setQueriesData<EventItem[]>({ queryKey: EVENTS_QUERY_KEY }, (previous) => {
      if (!Array.isArray(previous)) return previous;
      return previous.map((event) => {
        if (event.id !== eventId) return event;
        const nextCount = isRegistered
          ? event.registration_count + 1
          : Math.max(event.registration_count - 1, 0);
        const nextSpots =
          event.spots_remaining === null
            ? null
            : Math.max(event.spots_remaining + (isRegistered ? -1 : 1), 0);
        return {
          ...event,
          is_registered: isRegistered,
          registration_count: nextCount,
          spots_remaining: nextSpots,
        };
      });
    });
  };

  const handleRegisterEvent = async (eventId: number) => {
    setIsUpdatingEventId(eventId);
    setErrorMessage('');
    try {
      await api.post('/event-registrations/', { event: eventId });
      updateEventCache(eventId, true);
      setSuccessMessage('Registered for event.');
    } catch (nextError) {
      setErrorMessage(normalizePayloadError(nextError, 'Unable to register for event.'));
    } finally {
      setIsUpdatingEventId(null);
    }
  };

  const handleCancelEvent = async (eventId: number) => {
    setIsUpdatingEventId(eventId);
    setErrorMessage('');
    try {
      const response = await api.get('/event-registrations/', { params: { event: eventId } });
      const registration = response.data?.[0];
      if (registration?.id) {
        await api.patch(`/event-registrations/${registration.id}/`, { status: 'canceled' });
      }
      updateEventCache(eventId, false);
      setSuccessMessage('Event registration canceled.');
    } catch (nextError) {
      setErrorMessage(normalizePayloadError(nextError, 'Unable to cancel registration.'));
    } finally {
      setIsUpdatingEventId(null);
    }
  };

  return (
    <AppShell title="News & feed">
      <div className="mx-auto w-full max-w-6xl space-y-4 px-4 pb-10 md:px-6">
        <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle className="text-xl font-semibold text-slate-900">
                  News and community feed
                </CardTitle>
                <p className="text-sm text-slate-500">
                  Filter by posting style and track event updates in one place.
                </p>
              </div>
              <Link href="/events">
                <Button variant="outline" className="h-10 rounded-full border-[#E5E7EB]">
                  <CalendarDays className="mr-2 h-4 w-4" />
                  Open events
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 pt-0">
            <div className="flex flex-wrap gap-2">
              {STYLE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    setStyleFilter(option.value);
                    setCurrentPage(1);
                  }}
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-sm transition-colors',
                    styleFilter === option.value
                      ? 'border-primary-200 bg-primary-50 text-primary-800'
                      : 'border-[#E5E7EB] bg-white text-slate-600 hover:border-slate-300'
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-3">
              <div className="relative min-w-[260px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  value={searchQuery}
                  onChange={(event) => {
                    setSearchQuery(event.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Search posts or event titles"
                  className="h-10 rounded-full border-[#E5E7EB] bg-white pl-9 pr-9"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setCurrentPage(1);
                    }}
                    aria-label="Clear feed search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
              <Button
                type="button"
                variant="outline"
                className="h-10 rounded-full border-[#E5E7EB]"
                onClick={() => {
                  setStyleFilter('all');
                  setSearchQuery('');
                  setCurrentPage(1);
                }}
              >
                Clear filters
              </Button>
            </div>
          </CardContent>
        </Card>

        {errorMessage ? (
          <AlertBanner variant="error" title="Unable to continue">
            {errorMessage}
          </AlertBanner>
        ) : null}
        {successMessage ? (
          <AlertBanner variant="success" title="Updated">
            {successMessage}
          </AlertBanner>
        ) : null}

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-4">
            {canManageContent ? (
              <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardHeader>
                  <CardTitle className="text-lg font-semibold text-slate-900">
                    Create post
                  </CardTitle>
                  <p className="text-sm text-slate-500">
                    Staff, moderators, and admins can publish Event/Feed/News style updates.
                  </p>
                </CardHeader>
                <CardContent className="space-y-3 pt-0">
                  <Input
                    value={createDraft.title}
                    onChange={(event) =>
                      setCreateDraft((previous) => ({ ...previous, title: event.target.value }))
                    }
                    placeholder="Post title"
                    className="h-10 rounded-xl border-[#E5E7EB]"
                  />

                  <RichTextInput
                    value={createDraft.bodyRich}
                    onChange={(nextValue) =>
                      setCreateDraft((previous) => ({ ...previous, bodyRich: nextValue }))
                    }
                  />

                  <div className="grid gap-3 sm:grid-cols-2">
                    <select
                      value={createDraft.postingStyle}
                      onChange={(event) =>
                        setCreateDraft((previous) => ({
                          ...previous,
                          postingStyle: event.target.value as NewsPostingStyle,
                        }))
                      }
                      className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-sm"
                    >
                      <option value="news">News</option>
                      <option value="feed">Feed</option>
                      <option value="event">Event</option>
                    </select>
                    <select
                      value={createDraft.status}
                      onChange={(event) =>
                        setCreateDraft((previous) => ({
                          ...previous,
                          status: event.target.value as NewsStatus,
                        }))
                      }
                      className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-sm"
                    >
                      <option value="published">Published</option>
                      <option value="draft">Draft</option>
                      <option value="archived">Archived</option>
                    </select>
                  </div>

                  <Button
                    type="button"
                    className="h-10 rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900"
                    disabled={isSubmittingPost}
                    onClick={() => void handleCreatePost()}
                  >
                    {isSubmittingPost ? 'Publishing...' : 'Publish'}
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardContent className="p-4 text-sm text-slate-600">
                  Post authoring is restricted to staff, moderators, and admins.
                </CardContent>
              </Card>
            )}

            <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
              <CardHeader>
                <div className="flex items-center justify-between gap-3">
                  <CardTitle className="text-lg font-semibold text-slate-900">Feed</CardTitle>
                  <p className="text-sm text-slate-500">
                    {feedItems.length} item{feedItems.length === 1 ? '' : 's'}
                  </p>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 pt-0">
                {isNewsLoading || isEventsLoading ? (
                  <>
                    <div className="h-24 animate-pulse rounded-xl border border-[#E5E7EB] bg-slate-100" />
                    <div className="h-24 animate-pulse rounded-xl border border-[#E5E7EB] bg-slate-100" />
                  </>
                ) : pagedFeedItems.length === 0 ? (
                  <EmptyState
                    title="No feed items match this filter"
                    description="Try a different posting style or search term."
                  />
                ) : (
                  pagedFeedItems.map((item) =>
                    item.kind === 'news' ? (
                      <article key={item.id} className="rounded-xl border border-[#E5E7EB] p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-xs text-slate-500">
                              <ProfileLink
                                username={item.post.author_detail.user.username}
                                className="font-medium text-slate-700 hover:underline"
                                title={formatName(item.post.author_detail)}
                              >
                                {formatName(item.post.author_detail)}
                              </ProfileLink>{' '}
                              • {formatDateTime(item.post.published_at || item.post.created_at)}
                            </p>
                            <h3 className="mt-1 text-lg font-semibold text-slate-900">
                              {item.post.title}
                            </h3>
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              <span
                                className={cn(
                                  'rounded-full border px-2 py-1 text-xs font-medium',
                                  styleBadgeClass(item.post.posting_style)
                                )}
                              >
                                {item.post.posting_style}
                              </span>
                              <span className="rounded-full border border-[#E5E7EB] bg-slate-50 px-2 py-1 text-xs text-slate-600">
                                {item.post.status}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              className="h-9 rounded-full border-[#E5E7EB]"
                              onClick={() => {
                                setSelectedItemId(item.id);
                                setIsDetailsOpen(true);
                              }}
                            >
                              Details
                            </Button>
                            {canManageContent ? (
                              <>
                                <Button
                                  type="button"
                                  variant="outline"
                                  className="h-9 rounded-full border-[#E5E7EB]"
                                  onClick={() => openEditPost(item.post)}
                                >
                                  <PencilLine className="mr-2 h-4 w-4" />
                                  Edit
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  className="h-9 rounded-full border-red-200 text-red-700 hover:bg-red-50"
                                  onClick={() => void handleDeletePost(item.post.id)}
                                >
                                  <Trash2 className="mr-2 h-4 w-4" />
                                  Delete
                                </Button>
                              </>
                            ) : null}
                          </div>
                        </div>

                        {editingPostId === item.post.id ? (
                          <div className="mt-3 space-y-3">
                            <Input
                              value={editDraft.title}
                              onChange={(event) =>
                                setEditDraft((previous) => ({ ...previous, title: event.target.value }))
                              }
                              className="h-10 rounded-xl border-[#E5E7EB]"
                            />
                            <RichTextInput
                              value={editDraft.bodyRich}
                              onChange={(nextValue) =>
                                setEditDraft((previous) => ({ ...previous, bodyRich: nextValue }))
                              }
                            />
                            <div className="grid gap-3 sm:grid-cols-2">
                              <select
                                value={editDraft.postingStyle}
                                onChange={(event) =>
                                  setEditDraft((previous) => ({
                                    ...previous,
                                    postingStyle: event.target.value as NewsPostingStyle,
                                  }))
                                }
                                className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-sm"
                              >
                                <option value="news">News</option>
                                <option value="feed">Feed</option>
                                <option value="event">Event</option>
                              </select>
                              <select
                                value={editDraft.status}
                                onChange={(event) =>
                                  setEditDraft((previous) => ({
                                    ...previous,
                                    status: event.target.value as NewsStatus,
                                  }))
                                }
                                className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-sm"
                              >
                                <option value="published">Published</option>
                                <option value="draft">Draft</option>
                                <option value="archived">Archived</option>
                              </select>
                            </div>
                            <div className="flex gap-2">
                              <Button
                                type="button"
                                className="h-9 rounded-full bg-primary-800 text-white hover:bg-primary-900"
                                disabled={isSubmittingPost}
                                onClick={() => void handleUpdatePost(item.post.id)}
                              >
                                {isSubmittingPost ? 'Saving...' : 'Save changes'}
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                className="h-9 rounded-full border-[#E5E7EB]"
                                onClick={cancelEditPost}
                              >
                                Cancel
                              </Button>
                            </div>
                          </div>
                        ) : item.post.body_rich ? (
                          <div className="mt-3">
                            <RichTextContent
                              content={item.post.body_rich as JSONContent}
                              className="border-[#E5E7EB] bg-slate-50"
                            />
                          </div>
                        ) : (
                          <p className="mt-3 whitespace-pre-line text-sm text-slate-600">{item.post.body}</p>
                        )}

                        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                          <button
                            type="button"
                            className="text-primary-700 hover:text-primary-900"
                            disabled={isTogglingLikeId === item.post.id}
                            onClick={() => void handleLikeToggle(item.post)}
                          >
                            {item.post.is_liked ? 'Unlike' : 'Like'} • {item.post.like_count}
                          </button>
                          <button
                            type="button"
                            className="text-slate-600 hover:text-slate-900"
                            onClick={() => void toggleComments(item.post.id)}
                          >
                            Comments • {item.post.comment_count}
                          </button>
                        </div>

                        {expandedComments[item.post.id] ? (
                          <div className="mt-3 space-y-2 border-t border-[#E5E7EB] pt-3">
                            {(commentsByPost[item.post.id] || []).length === 0 ? (
                              <p className="text-sm text-slate-500">Be the first to comment.</p>
                            ) : (
                              (commentsByPost[item.post.id] || []).map((comment) => (
                                <div key={comment.id} className="rounded-lg border border-[#E5E7EB] p-2">
                                  <p className="text-sm font-medium text-slate-800">
                                    {comment.author_detail.user.first_name}{' '}
                                    {comment.author_detail.user.last_name}
                                  </p>
                                  <p className="text-sm text-slate-600">{comment.body}</p>
                                  <p className="text-xs text-slate-500">{formatDateTime(comment.created_at)}</p>
                                </div>
                              ))
                            )}

                            <div className="space-y-2">
                              <textarea
                                className="min-h-[90px] w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-sm text-slate-700"
                                placeholder="Add a comment"
                                value={commentDrafts[item.post.id] || ''}
                                onChange={(event) =>
                                  setCommentDrafts((previous) => ({
                                    ...previous,
                                    [item.post.id]: event.target.value,
                                  }))
                                }
                              />
                              <Button
                                type="button"
                                className="h-9 rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900"
                                disabled={isSubmittingCommentId === item.post.id}
                                onClick={() => void handleSubmitComment(item.post.id)}
                              >
                                {isSubmittingCommentId === item.post.id ? 'Posting...' : 'Post comment'}
                              </Button>
                            </div>
                          </div>
                        ) : null}
                      </article>
                    ) : (
                      <article key={item.id} className="rounded-xl border border-[#E5E7EB] p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-xs text-slate-500">
                              <span className="rounded-full border border-purple-200 bg-purple-50 px-2 py-1 text-purple-700">
                                Event
                              </span>
                            </p>
                            <h3 className="mt-2 text-lg font-semibold text-slate-900">{item.event.title}</h3>
                            <p className="mt-1 inline-flex items-center gap-1 text-sm text-slate-500">
                              <Clock3 className="h-4 w-4 text-slate-400" />
                              {formatDateTime(item.event.start_at)}
                            </p>
                            <p className="mt-1 inline-flex items-center gap-1 text-sm text-slate-500">
                              <MapPin className="h-4 w-4 text-slate-400" />
                              {item.event.location || 'Location to be announced'}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              className="h-9 rounded-full border-[#E5E7EB]"
                              onClick={() => {
                                setSelectedItemId(item.id);
                                setIsDetailsOpen(true);
                              }}
                            >
                              Details
                            </Button>
                            {item.event.is_registered ? (
                              <Button
                                type="button"
                                variant="outline"
                                className="h-9 rounded-full border-[#E5E7EB]"
                                disabled={isUpdatingEventId === item.event.id}
                                onClick={() => void handleCancelEvent(item.event.id)}
                              >
                                {isUpdatingEventId === item.event.id ? 'Updating...' : 'Cancel'}
                              </Button>
                            ) : (
                              <Button
                                type="button"
                                className="h-9 rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900"
                                disabled={
                                  isUpdatingEventId === item.event.id || !canRegisterForEvent(item.event)
                                }
                                onClick={() => void handleRegisterEvent(item.event.id)}
                              >
                                {isUpdatingEventId === item.event.id ? 'Registering...' : 'Register'}
                              </Button>
                            )}
                          </div>
                        </div>

                        {item.event.description_rich ? (
                          <div className="mt-3">
                            <RichTextContent
                              content={item.event.description_rich as JSONContent}
                              className="border-[#E5E7EB] bg-slate-50"
                            />
                          </div>
                        ) : (
                          <p className="mt-3 text-sm text-slate-600">
                            {item.event.description || 'No event description provided.'}
                          </p>
                        )}
                      </article>
                    )
                  )
                )}

                {feedItems.length > PAGE_SIZE ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] pt-3">
                    <p className="text-xs text-slate-500">
                      Page {currentPage} of {totalPages}
                    </p>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="h-9 rounded-full border-[#E5E7EB]"
                        disabled={currentPage <= 1}
                        onClick={() => setCurrentPage((previous) => Math.max(previous - 1, 1))}
                      >
                        Previous
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        className="h-9 rounded-full border-[#E5E7EB]"
                        disabled={currentPage >= totalPages}
                        onClick={() =>
                          setCurrentPage((previous) => Math.min(previous + 1, totalPages))
                        }
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </div>

          <div className="space-y-4">
            <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
              <CardHeader>
                <CardTitle className="text-base font-semibold text-slate-900">Posting style guide</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 pt-0 text-sm text-slate-600">
                <p>
                  <span className="font-semibold text-slate-800">News:</span> official announcements.
                </p>
                <p>
                  <span className="font-semibold text-slate-800">Feed:</span> community updates and highlights.
                </p>
                <p>
                  <span className="font-semibold text-slate-800">Event:</span> event-focused updates.
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
              <CardHeader>
                <CardTitle className="text-base font-semibold text-slate-900">Upcoming events</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 pt-0">
                {upcomingEvents.length === 0 ? (
                  <p className="text-sm text-slate-500">No upcoming events currently.</p>
                ) : (
                  upcomingEvents.map((event) => (
                    <button
                      key={event.id}
                      type="button"
                      className="w-full rounded-lg border border-[#E5E7EB] p-3 text-left transition-colors hover:bg-slate-50"
                      onClick={() => {
                        setSelectedItemId(`event-${event.id}`);
                        setIsDetailsOpen(true);
                      }}
                    >
                      <p className="text-sm font-semibold text-slate-900">{event.title}</p>
                      <p className="text-xs text-slate-500">{formatDateTime(event.start_at)}</p>
                    </button>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {isDetailsOpen ? (
        <div
          className="fixed inset-0 z-[70] bg-slate-900/40"
          role="presentation"
          onClick={() => setIsDetailsOpen(false)}
        />
      ) : null}

      <aside
        aria-label="Feed details"
        className={cn(
          'fixed inset-y-0 right-0 z-[75] w-full max-w-[580px] overflow-y-auto border-l border-[#E5E7EB] bg-white p-5 transition-transform',
          isDetailsOpen
            ? 'pointer-events-auto translate-x-0'
            : 'pointer-events-none translate-x-full'
        )}
      >
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Feed details</h2>
            <p className="mt-1 text-sm text-slate-500">Review full content and metadata.</p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Close feed details"
            onClick={() => setIsDetailsOpen(false)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {selectedItem ? (
          selectedItem.kind === 'news' ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#E5E7EB] bg-slate-50 p-4">
                <p className="text-xs text-slate-500">
                  {formatName(selectedItem.post.author_detail)} •{' '}
                  {formatDateTime(selectedItem.post.published_at || selectedItem.post.created_at)}
                </p>
                <p className="mt-1 text-lg font-semibold text-slate-900">{selectedItem.post.title}</p>
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  <span
                    className={cn(
                      'rounded-full border px-2 py-1 font-medium',
                      styleBadgeClass(selectedItem.post.posting_style)
                    )}
                  >
                    {selectedItem.post.posting_style}
                  </span>
                  <span className="rounded-full border border-[#E5E7EB] bg-white px-2 py-1 text-slate-600">
                    {selectedItem.post.status}
                  </span>
                </div>
              </div>

              {selectedItem.post.body_rich ? (
                <RichTextContent
                  content={selectedItem.post.body_rich as JSONContent}
                  className="border-[#E5E7EB] bg-white"
                />
              ) : (
                <p className="whitespace-pre-line text-sm text-slate-600">{selectedItem.post.body}</p>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#E5E7EB] bg-slate-50 p-4">
                <p className="text-xs text-slate-500">Event</p>
                <p className="mt-1 text-lg font-semibold text-slate-900">{selectedItem.event.title}</p>
                <p className="mt-2 inline-flex items-center gap-1 text-sm text-slate-600">
                  <Clock3 className="h-4 w-4 text-slate-400" />
                  {formatDateTime(selectedItem.event.start_at)}
                </p>
                <p className="mt-1 inline-flex items-center gap-1 text-sm text-slate-600">
                  <MapPin className="h-4 w-4 text-slate-400" />
                  {selectedItem.event.location || 'Location to be announced'}
                </p>
              </div>

              {selectedItem.event.description_rich ? (
                <RichTextContent
                  content={selectedItem.event.description_rich as JSONContent}
                  className="border-[#E5E7EB] bg-white"
                />
              ) : (
                <p className="whitespace-pre-line text-sm text-slate-600">
                  {selectedItem.event.description || 'No event description provided.'}
                </p>
              )}

              <div className="flex gap-2">
                {selectedItem.event.is_registered ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 rounded-full border-[#E5E7EB]"
                    disabled={isUpdatingEventId === selectedItem.event.id}
                    onClick={() => void handleCancelEvent(selectedItem.event.id)}
                  >
                    {isUpdatingEventId === selectedItem.event.id ? 'Updating...' : 'Cancel registration'}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    className="h-10 rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900"
                    disabled={
                      isUpdatingEventId === selectedItem.event.id ||
                      !canRegisterForEvent(selectedItem.event)
                    }
                    onClick={() => void handleRegisterEvent(selectedItem.event.id)}
                  >
                    {isUpdatingEventId === selectedItem.event.id ? 'Registering...' : 'Register'}
                  </Button>
                )}
              </div>
            </div>
          )
        ) : (
          <p className="text-sm text-slate-500">Select a feed item to view details.</p>
        )}
      </aside>
    </AppShell>
  );
}
