import {
  fetchProfileById,
  fetchProfileByUsername,
  fetchProfileMe,
  type Profile,
  type ProfileMeResponse,
  type UserSummary,
} from '@/lib/feed';
import { normalizeImageSrc } from '@/lib/image-src';

export type UserIdentity = {
  id: string;
  username: string | null;
  displayName: string;
  avatarUrl: string | null;
  avatarVersion: number | null;
  coverUrl: string | null;
  coverVersion: number | null;
  bio: string | null;
};

const buildDisplayName = (firstName?: string, lastName?: string, username?: string | null) => {
  const fullName = `${firstName || ''} ${lastName || ''}`.trim();
  if (fullName) return fullName;
  if (username) return username;
  return 'User';
};

export const withImageVersion = (
  url?: string | null,
  version?: number | string | null
) => {
  const normalizedUrl = normalizeImageSrc(url);
  if (!normalizedUrl) return normalizedUrl || '';
  if (version === null || version === undefined || version === '') {
    return normalizedUrl;
  }
  const token = encodeURIComponent(String(version));
  return normalizedUrl.includes('?')
    ? `${normalizedUrl}&v=${token}`
    : `${normalizedUrl}?v=${token}`;
};

export const getAvatarSrc = (
  avatarUrl?: string | null,
  version?: number | string | null
) => withImageVersion(avatarUrl, version) || '/images/profile.png';

const IDENTITY_UPDATE_EVENT = 'alumni:identity-updated';

export const broadcastIdentityUpdate = (identity: UserIdentity) => {
  if (typeof window === 'undefined') {
    return;
  }
  window.dispatchEvent(new CustomEvent<UserIdentity>(IDENTITY_UPDATE_EVENT, { detail: identity }));
};

export const subscribeIdentityUpdates = (handler: (_identity: UserIdentity) => void) => {
  if (typeof window === 'undefined') {
    return () => {};
  }
  const listener = (event: Event) => {
    const detail = (event as CustomEvent<UserIdentity>).detail;
    if (detail) {
      handler(detail);
    }
  };
  window.addEventListener(IDENTITY_UPDATE_EVENT, listener);
  return () => window.removeEventListener(IDENTITY_UPDATE_EVENT, listener);
};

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
    avatarVersion: profile?.avatar_version ?? null,
    coverUrl: profile?.cover_photo_url || null,
    coverVersion: profile?.cover_version ?? null,
    bio: (profile as Profile | null | undefined)?.bio || null,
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
    left.avatarUrl === right.avatarUrl &&
    left.avatarVersion === right.avatarVersion &&
    left.coverUrl === right.coverUrl &&
    left.coverVersion === right.coverVersion;
  if (!same) {
    // eslint-disable-next-line no-console
    console.warn(`[identity] mismatch in ${context}`, { left, right });
  }
};
