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
  profile_picture_url?: string;
};

export type NewsPost = {
  id: number;
  title: string;
  body: string;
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
  location: string;
  start_at: string;
  end_at: string | null;
  status: string;
  is_registered: boolean;
  registration_count?: number;
  spots_remaining: number | null;
};

export type FeedItem =
  | { type: 'news'; id: string; timestamp: number; post: NewsPost }
  | { type: 'event'; id: string; timestamp: number; event: Event };

export type ProfileMeResponse = {
  profile?: {
    id?: number;
    current_occupation?: string;
    location?: string;
    profile_picture_url?: string;
  };
  user?: {
    role?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
  };
};

export const formatName = (profile: Profile) => {
  const fullName = `${profile.user.first_name} ${profile.user.last_name}`.trim();
  return fullName || profile.user.username;
};

export const fetchFeed = async () => {
  const [newsResponse, eventResponse] = await Promise.all([
    api.get('/news/posts/'),
    api.get('/events/'),
  ]);

  return {
    newsPosts: (newsResponse.data || []) as NewsPost[],
    events: (eventResponse.data || []) as Event[],
  };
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

export const fetchProfileMe = async () => {
  const response = await api.get('/profile/me/');
  return (response.data || {}) as ProfileMeResponse;
};

export const fetchProfiles = async () => {
  const response = await api.get('/profiles/');
  return (response.data || []) as Profile[];
};
