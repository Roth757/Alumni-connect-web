import {
  fetchProfileById,
  fetchProfileByUsername,
  fetchProfileMe,
  type Profile,
  type ProfileMeResponse,
  type UserSummary,
} from '@/lib/feed';

export type UserIdentity = {
  id: string;
  username: string | null;
  displayName: string;
  avatarUrl: string | null;
  coverUrl: string | null;
  bio: string | null;
};

const buildDisplayName = (firstName?: string, lastName?: string, username?: string | null) => {
  const fullName = `${firstName || ''} ${lastName || ''}`.trim();
  if (fullName) return fullName;
  if (username) return username;
  return 'User';
};

export const getAvatarSrc = (avatarUrl?: string | null) =>
  avatarUrl || '/images/profile.png';

const mapProfileIdentity = (
  user: UserSummary | ProfileMeResponse['user'] | null | undefined,
  profile: Profile | ProfileMeResponse['profile'] | null | undefined
): UserIdentity => {
  const username = user?.username || null;
  return {
    id: String(profile?.id || user?.id || ''),
    username,
    displayName: buildDisplayName(user?.first_name, user?.last_name, username),
    avatarUrl: profile?.profile_picture_url || null,
    coverUrl: profile?.cover_photo_url || null,
    bio: profile?.bio || null,
  };
};

export const getCurrentUserIdentity = async (): Promise<UserIdentity> => {
  const response = await fetchProfileMe();
  return mapProfileIdentity(response.user || null, response.profile || null);
};

export const getUserIdentityByUsername = async (
  username: string
): Promise<UserIdentity> => {
  const response = await fetchProfileByUsername(username);
  return mapProfileIdentity(response.user, response.profile);
};

export const getUserIdentityById = async (userId: number): Promise<UserIdentity> => {
  const response = await fetchProfileById(userId);
  return mapProfileIdentity(response.user, response);
};

export const assertSameIdentity = (
  left: UserIdentity | null,
  right: UserIdentity | null,
  context: string
) => {
  if (process.env.NODE_ENV === 'production') {
    return;
  }
  if (!left || !right) {
    return;
  }
  const same =
    left.id === right.id &&
    left.username === right.username &&
    left.displayName === right.displayName &&
    left.avatarUrl === right.avatarUrl;
  if (!same) {
    // eslint-disable-next-line no-console
    console.warn(`[identity] mismatch in ${context}`, { left, right });
  }
};
