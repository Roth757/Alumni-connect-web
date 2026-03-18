import axios from 'axios';
import api from '@/lib/api';

export type UserSummary = {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
};

export type Profile = {
  id: number;
  user: UserSummary;
  program?: string;
  graduation_year?: number | null;
  current_occupation?: string;
  contact_email?: string;
  contact_phone?: string;
  bio?: string;
  profile_picture_url?: string;
  avatar_version?: number | null;
  cover_photo_url?: string;
  cover_version?: number | null;
};

export type NewsPost = {
  id: number;
  title: string;
  body: string;
  body_rich?: unknown | null;
  posting_style?: 'event' | 'feed' | 'news';
  published_at: string | null;
  created_at: string;
  author_detail: Profile;
  like_count: number;
  comment_count: number;
  is_liked: boolean;
  image_url?: string | null;
  image_urls?: string[] | null;
  media?: string[] | null;
};

export type PostMedia = {
  id: number;
  type: 'image' | 'video';
  url: string;
  media_key?: string;
  mime_type?: string;
  file_size?: number | null;
  width?: number | null;
  height?: number | null;
  created_at: string;
};

export type UploadedMedia = {
  type: 'image' | 'video';
  media_key: string;
  url: string;
  mime_type?: string;
  content_type?: string;
  file_size?: number | null;
  width?: number | null;
  height?: number | null;
};

export type PostStats = {
  likeCount: number;
  commentCount: number;
  shareCount: number;
};

export type PostViewer = {
  liked: boolean;
  canEdit: boolean;
  canDelete: boolean;
};

export type PostReportReason =
  | 'spam'
  | 'harassment'
  | 'hate'
  | 'nudity'
  | 'violence'
  | 'misinformation'
  | 'other';

export type PostCommentAuthor = {
  id: number;
  name: string;
  avatarUrl?: string | null;
  avatarVersion?: number | null;
};

export type PostComment = {
  id: number | string;
  postId: number;
  content: string;
  createdAt: string;
  author: PostCommentAuthor;
  canDelete: boolean;
  isPending?: boolean;
  reaction?: 'like' | 'love' | null;
  replyCount?: number;
  replies?: PostComment[];
};

export type SocialPost = {
  id: number;
  type: 'post' | 'article';
  posting_style?: 'feed' | 'news' | 'event';
  text?: string | null;
  article_title?: string | null;
  article_content?: unknown | null;
  cover_image_url?: string | null;
  visibility: 'public' | 'alumni' | 'private';
  status: 'draft' | 'published';
  created_at: string;
  updated_at: string;
  author_detail: Profile;
  media?: PostMedia[];
  stats?: PostStats;
  viewer?: PostViewer;
};

export type NewsComment = {
  id: number;
  body: string;
  created_at: string;
  author_detail: Profile;
};

export type Event = {
  id: number;
  title: string;
  description: string;
  description_rich?: unknown | null;
  location: string;
  start_at: string;
  end_at: string | null;
  category?: 'general' | 'reunion' | 'networking' | 'workshop' | 'social';
  registration_fee?: string | number;
  registration_currency?: string;
  status: string;
  posting_style?: 'event';
  is_registered: boolean;
  registration_count?: number;
  spots_remaining: number | null;
};

export type FeedItem =
  | { type: 'social'; id: string; timestamp: number; post: SocialPost }
  | { type: 'event'; id: string; timestamp: number; event: Event };

export type ProfileMeResponse = {
  profile?: {
    id?: number;
    role?: string;
    approval_status?: string;
    current_occupation?: string;
    location?: string;
    profile_picture_url?: string;
    avatar_version?: number | null;
    cover_photo_url?: string;
    cover_version?: number | null;
  };
  user?: {
    id?: number;
    username?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
  };
};

export type ProfilePhotoUploadResponse = {
  user?: ProfileMeResponse['user'];
  profile?: ProfileMeResponse['profile'];
  avatarUrl?: string | null;
  avatarVersion?: number | null;
  coverUrl?: string | null;
  coverVersion?: number | null;
};

export type ProfileStats = {
  post_count: number;
  connection_count: number;
};

export type ConnectionStatus =
  | { status: 'self' }
  | { status: 'none' }
  | { status: 'pending' | 'accepted' | 'declined' | 'canceled'; direction: 'incoming' | 'outgoing'; request_id: number };

export type ConnectionRequestSummary = {
  id: number;
  from_profile: number;
  to_profile: number;
  status: 'pending' | 'accepted' | 'declined' | 'canceled' | string;
  is_incoming: boolean;
};

const PROFILE_ME_CACHE_TTL_MS = 30_000;
let profileMeCache: ProfileMeResponse | null = null;
let profileMeCacheExpiresAt = 0;
let profileMeInFlight: Promise<ProfileMeResponse> | null = null;

export const clearProfileMeCache = () => {
  profileMeCache = null;
  profileMeCacheExpiresAt = 0;
  profileMeInFlight = null;
};

export const formatName = (profile: Profile) => {
  const fullName = `${profile.user.first_name} ${profile.user.last_name}`.trim();
  return fullName || profile.user.username;
};

const withTrailingSlashPath = (path: string) => {
  if (!path || path.endsWith('/')) return path;
  return `${path}/`;
};

const isNetworkAxiosError = (error: unknown) =>
  axios.isAxiosError(error) && !error.response;

const getWithSlashFallback = async <T = unknown>(path: string) => {
  try {
    return await api.get<T>(path);
  } catch (error) {
    if (!isNetworkAxiosError(error)) {
      throw error;
    }
    const alternatePath = withTrailingSlashPath(path);
    if (!alternatePath || alternatePath === path) {
      throw error;
    }
    return api.get<T>(alternatePath);
  }
};

const asList = <T>(value: unknown): T[] => {
  if (Array.isArray(value)) {
    return value as T[];
  }
  if (value && typeof value === 'object' && Array.isArray((value as { results?: unknown[] }).results)) {
    return (value as { results: T[] }).results;
  }
  return [];
};

export const fetchFeed = async () => {
  const [feedResult, eventsResult] = await Promise.allSettled([
    getWithSlashFallback('/feed/'),
    getWithSlashFallback('/events/'),
  ]);

  let posts =
    feedResult.status === 'fulfilled' ? asList<SocialPost>(feedResult.value.data) : [];
  let postsFallbackError: unknown = null;

  if (feedResult.status === 'rejected') {
    try {
      const fallbackPostsResult = await getWithSlashFallback('/posts/');
      posts = asList<SocialPost>(fallbackPostsResult.data);
    } catch (error) {
      postsFallbackError = error;
    }
  }

  const events =
    eventsResult.status === 'fulfilled'
      ? asList<Event>(eventsResult.value.data)
      : [];

  if (
    feedResult.status === 'rejected' &&
    eventsResult.status === 'rejected' &&
    postsFallbackError
  ) {
    throw postsFallbackError;
  }

  return {
    posts,
    events,
  };
};

export const fetchPostDetail = async (postId: number) => {
  const response = await api.get(`/posts/${postId}/`);
  return response.data as SocialPost;
};

export const createPost = async (payload: {
  text?: string;
  visibility?: 'public' | 'alumni' | 'private';
  media?: Array<{
    type: 'image' | 'video';
    media_key: string;
    mime_type?: string;
    file_size?: number | null;
    width?: number | null;
    height?: number | null;
    url?: string;
  }>;
}) => {
  const requestPayload = {
    text: payload.text,
    visibility: payload.visibility,
    media: payload.media?.map((item) => ({
      type: item.type,
      media_key: item.media_key,
      mime_type: item.mime_type,
      file_size: item.file_size,
      width: item.width,
      height: item.height,
    })),
  };
  const response = await api.post('/posts/', requestPayload);
  return response.data as SocialPost;
};

export const updatePost = async (
  postId: number,
  payload: {
    content?: string;
    text?: string;
    visibility?: 'public' | 'alumni' | 'private';
    article_title?: string;
    article_content?: unknown;
    cover_image_url?: string | null;
  }
) => {
  const response = await api.patch(`/posts/${postId}/`, payload);
  return response.data as SocialPost;
};

export const deletePost = async (postId: number) => {
  await api.delete(`/posts/${postId}/`);
};

export const hidePost = async (postId: number) => {
  await api.post(`/posts/${postId}/hide/`);
};

export const unhidePost = async (postId: number) => {
  await api.delete(`/posts/${postId}/hide/`);
};

export const reportPost = async (
  postId: number,
  payload: { reason: PostReportReason; details?: string }
) => {
  const response = await api.post(`/posts/${postId}/report/`, payload);
  return response.data as { id: number; reason: PostReportReason; details?: string };
};

export const togglePostLike = async (postId: number) => {
  const response = await api.post(`/posts/${postId}/like/`);
  return response.data as { likedByMe: boolean; likeCount: number };
};

export const fetchPostComments = async (postId: number, cursor?: string | number) => {
  const response = await api.get(`/posts/${postId}/comments/`, {
    params: cursor ? { cursor } : undefined,
  });
  return response.data as {
    items: PostComment[];
    nextCursor?: string | null;
    commentCount: number;
  };
};

export const createPostComment = async (postId: number, content: string) => {
  const response = await api.post(`/posts/${postId}/comments/`, { content });
  return response.data as { comment: PostComment; commentCount: number };
};

export const deletePostComment = async (commentId: number) => {
  const response = await api.delete(`/comments/${commentId}/`);
  return response.data as { ok: boolean; postId: number; commentCount: number };
};

export const createArticle = async (payload: {
  article_title?: string;
  article_content?: unknown;
  cover_image_url?: string | null;
  visibility?: 'public' | 'alumni' | 'private';
}) => {
  const response = await api.post('/articles/', payload);
  return response.data as SocialPost;
};

export const updateArticleDraft = async (
  postId: number,
  payload: {
    article_title?: string;
    article_content?: unknown;
    cover_image_url?: string | null;
    visibility?: 'public' | 'alumni' | 'private';
  }
) => {
  const response = await api.put(`/articles/${postId}/`, payload);
  return response.data as SocialPost;
};

export const publishArticle = async (postId: number) => {
  const response = await api.post(`/articles/${postId}/publish/`);
  return response.data as SocialPost;
};

export const uploadMedia = async (file: File) => {
  const formData = new FormData();
  formData.append('file', file);
  const response = await api.post('/uploads/', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data as UploadedMedia;
};

export const uploadProfileAvatar = async (file: File) => {
  const formData = new FormData();
  formData.append('avatar', file);
  const response = await api.post('/profile/me/avatar/', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  clearProfileMeCache();
  return response.data as ProfilePhotoUploadResponse;
};

export const uploadProfileCover = async (file: File) => {
  const formData = new FormData();
  formData.append('cover', file);
  const response = await api.post('/profile/me/cover/', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  clearProfileMeCache();
  return response.data as ProfilePhotoUploadResponse;
};

export const fetchNewsComments = async (postId: number) => {
  const response = await api.get('/news/comments/', {
    params: { post: postId },
  });
  return (response.data || []) as NewsComment[];
};

export const createNewsComment = async (postId: number, body: string) => {
  const response = await api.post('/news/comments/', { post: postId, body });
  return response.data as NewsComment;
};

export const fetchNewsLike = async (postId: number) => {
  const response = await api.get('/news/likes/', {
    params: { post: postId },
  });
  return response.data?.[0] as { id?: number } | undefined;
};

export const createNewsLike = async (postId: number) => {
  await api.post('/news/likes/', { post: postId });
};

export const deleteNewsLike = async (likeId: number) => {
  await api.delete(`/news/likes/${likeId}/`);
};

export const registerForEvent = async (eventId: number) => {
  await api.post('/event-registrations/', { event: eventId });
};

export const cancelEventRegistration = async (eventId: number) => {
  const response = await api.get('/event-registrations/', {
    params: { event: eventId },
  });
  const registration = response.data?.[0];
  if (registration?.id) {
    await api.patch(`/event-registrations/${registration.id}/`, {
      status: 'canceled',
    });
  }
};

export const fetchProfileMe = async (options?: { force?: boolean }) => {
  const force = Boolean(options?.force);
  const now = Date.now();

  if (!force && profileMeCache && now < profileMeCacheExpiresAt) {
    return profileMeCache;
  }

  if (!force && profileMeInFlight) {
    return profileMeInFlight;
  }

  profileMeInFlight = api
    .get('/profile/me/')
    .then((response) => {
      const data = (response.data || {}) as ProfileMeResponse;
      profileMeCache = data;
      profileMeCacheExpiresAt = Date.now() + PROFILE_ME_CACHE_TTL_MS;
      return data;
    })
    .finally(() => {
      profileMeInFlight = null;
    });

  return profileMeInFlight;
};

export const fetchProfiles = async () => {
  const response = await api.get('/profiles/');
  return (response.data || []) as Profile[];
};

export const fetchSuggestedProfiles = async (options?: { limit?: number }) => {
  const limit = typeof options?.limit === 'number' ? options.limit : 10;
  const response = await api.get('/profiles/suggestions/', {
    params: { limit },
  });
  return asList<Profile>(response.data);
};

export const fetchConnectionRequests = async () => {
  const response = await api.get('/connections/');
  return asList<ConnectionRequestSummary>(response.data);
};

export const fetchProfileByUsername = async (username: string) => {
  const response = await api.get(`/profiles/username/${encodeURIComponent(username)}/`);
  return response.data as { user: UserSummary; profile: Profile };
};

export const fetchProfileById = async (profileId: number) => {
  const response = await api.get(`/profiles/${profileId}/`);
  return response.data as Profile;
};

export const fetchProfileStats = async (profileId: number) => {
  const response = await api.get(`/profiles/${profileId}/stats/`);
  return response.data as ProfileStats;
};

export const fetchProfilePosts = async (profileId: number) => {
  const response = await api.get(`/profiles/${profileId}/posts/`);
  return (response.data || []) as SocialPost[];
};

export const fetchConnectionStatus = async (profileId: number) => {
  const response = await api.get(`/connections/status/${profileId}/`);
  return response.data as ConnectionStatus;
};
