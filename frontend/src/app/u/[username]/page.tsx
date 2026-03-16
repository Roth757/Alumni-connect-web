'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import { useParams, useRouter } from 'next/navigation';
import { isAxiosError } from 'axios';
import { AppShell } from '@/components/layout/app-shell';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Card, CardContent } from '@/components/ui/card';
import { SectionCard } from '@/components/ui/section-card';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { AlertBanner } from '@/components/ui/alert-banner';
import { SkeletonLoader } from '@/components/ui/skeleton-loader';
import { PostCard } from '@/components/feed/post-card';
import { PROGRAMS } from '@/constants/programs';
import api from '@/lib/api';
import {
  getMaxGraduationYear,
  isGraduationYearInput,
  MIN_GRADUATION_YEAR,
  validateGraduationYear,
} from '@/lib/graduation-year';

const PostComposer = dynamic(
  () =>
    import('@/components/feed/post-composer').then((mod) => mod.PostComposer),
  { ssr: false }
);
import {
  assertSameIdentity,
  broadcastIdentityUpdate,
  getAvatarSrc,
  getCurrentUserIdentity,
  getUserIdentityByUsername,
  withImageVersion,
  type UserIdentity,
} from '@/lib/identity';
import {
  clearProfileMeCache,
  createPost,
  deletePost,
  fetchConnectionStatus,
  fetchProfileByUsername,
  fetchProfilePosts,
  fetchProfileStats,
  formatName,
  hidePost,
  reportPost,
  updatePost,
  uploadProfileAvatar,
  uploadProfileCover,
  type ConnectionStatus,
  type PostReportReason,
  type Profile,
  type ProfileStats,
  type SocialPost,
} from '@/lib/feed';
import { normalizeImageSrc } from '@/lib/image-src';
import { cn } from '@/lib/utils';

type ProfileView = {
  user: {
    id: number;
    username: string;
    first_name: string;
    last_name: string;
  };
  profile: Profile;
};

type TabKey = 'posts' | 'about' | 'connections' | 'photos';

const tabLabels: { key: TabKey; label: string }[] = [
  { key: 'posts', label: 'Posts' },
  { key: 'about', label: 'About' },
  { key: 'connections', label: 'Connections' },
  { key: 'photos', label: 'Photos' },
];

const PROFILE_UPLOAD_MAX_MB = Number(process.env.NEXT_PUBLIC_PROFILE_PHOTO_MAX_MB || 5);
const PROFILE_UPLOAD_MAX_MB_SAFE = Number.isFinite(PROFILE_UPLOAD_MAX_MB)
  ? PROFILE_UPLOAD_MAX_MB
  : 5;
const PROFILE_UPLOAD_MAX_BYTES = PROFILE_UPLOAD_MAX_MB_SAFE * 1024 * 1024;
const PROFILE_UPLOAD_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export default function ProfilePage() {
  const params = useParams();
  const router = useRouter();
  const username = typeof params?.username === 'string' ? params.username : '';

  const [profileData, setProfileData] = useState<ProfileView | null>(null);
  const [viewerIdentity, setViewerIdentity] = useState<UserIdentity | null>(null);
  const [profileIdentity, setProfileIdentity] = useState<UserIdentity | null>(null);
  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [openMenuPostId, setOpenMenuPostId] = useState<number | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('posts');
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdatingConnection, setIsUpdatingConnection] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [showEdit, setShowEdit] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  const [editState, setEditState] = useState({
    first_name: '',
    last_name: '',
    username: '',
    bio: '',
    program: '',
    graduation_year: '',
    current_occupation: '',
    contact_email: '',
    contact_phone: '',
    profile_picture_url: '',
    cover_photo_url: '',
  });
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(null);
  const maxGraduationYear = getMaxGraduationYear();

  const editProgramOptions = useMemo(() => {
    if (editState.program && !PROGRAMS.includes(editState.program)) {
      return [editState.program, ...PROGRAMS];
    }
    return PROGRAMS;
  }, [editState.program]);

  const loadProfile = useCallback(async () => {
    if (!username) {
      setErrorMessage('Invalid profile username.');
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setErrorMessage('');

    try {
      const [profileResult, identityResult, meIdentityResult] = await Promise.allSettled([
        fetchProfileByUsername(username),
        getUserIdentityByUsername(username),
        getCurrentUserIdentity(),
      ]);

      if (profileResult.status !== 'fulfilled') {
        setErrorMessage('Profile not found.');
        setIsLoading(false);
        return;
      }

      const profile = profileResult.value;
      setProfileData(profile);

      if (identityResult.status === 'fulfilled') {
        setProfileIdentity(identityResult.value);
      }
      if (meIdentityResult.status === 'fulfilled') {
        setViewerIdentity(meIdentityResult.value);
      }

      const nextProfileId = profile.profile.id;
      const [statsResult, postsResult, connectionResult] = await Promise.allSettled([
        fetchProfileStats(nextProfileId),
        fetchProfilePosts(nextProfileId),
        fetchConnectionStatus(nextProfileId),
      ]);

      if (statsResult.status === 'fulfilled') {
        setStats(statsResult.value);
      }
      if (postsResult.status === 'fulfilled') {
        setPosts(postsResult.value);
      } else {
        setPosts([]);
      }
      if (connectionResult.status === 'fulfilled') {
        setConnectionStatus(connectionResult.value);
      }

      setEditState({
        first_name: profile.user.first_name || '',
        last_name: profile.user.last_name || '',
        username: profile.user.username || '',
        bio: profile.profile.bio || '',
        program: profile.profile.program || '',
        graduation_year: profile.profile.graduation_year
          ? String(profile.profile.graduation_year)
          : '',
        current_occupation: profile.profile.current_occupation || '',
        contact_email: profile.profile.contact_email || '',
        contact_phone: profile.profile.contact_phone || '',
        profile_picture_url: profile.profile.profile_picture_url || '',
        cover_photo_url: profile.profile.cover_photo_url || '',
      });
    } catch (error) {
      setErrorMessage('Unable to load the profile.');
    } finally {
      setIsLoading(false);
    }
  }, [username]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    if (openMenuPostId === null) {
      return;
    }
    if (!posts.some((post) => post.id === openMenuPostId)) {
      setOpenMenuPostId(null);
    }
  }, [openMenuPostId, posts]);

  useEffect(() => {
    return () => {
      if (avatarPreviewUrl) {
        URL.revokeObjectURL(avatarPreviewUrl);
      }
    };
  }, [avatarPreviewUrl]);

  useEffect(() => {
    return () => {
      if (coverPreviewUrl) {
        URL.revokeObjectURL(coverPreviewUrl);
      }
    };
  }, [coverPreviewUrl]);

  const isSelf = useMemo(() => {
    if (!profileIdentity || !viewerIdentity) return false;
    return profileIdentity.id === viewerIdentity.id;
  }, [profileIdentity, viewerIdentity]);

  const viewerInfo = useMemo(() => {
    if (!viewerIdentity) {
      return null;
    }
    const numericId = Number(viewerIdentity.id);
    return {
      id: Number.isNaN(numericId) ? undefined : numericId,
      name: viewerIdentity.displayName,
      username: viewerIdentity.username,
      avatarUrl: viewerIdentity.avatarUrl,
      avatarVersion: viewerIdentity.avatarVersion,
    };
  }, [viewerIdentity]);

  useEffect(() => {
    if (!profileIdentity || !viewerIdentity) return;
    if (profileIdentity.id === viewerIdentity.id) {
      assertSameIdentity(profileIdentity, viewerIdentity, 'profile-page');
    }
  }, [profileIdentity, viewerIdentity]);

  const handleCreatePost = async (payload: {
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
    if (!profileData?.profile) {
      return { ok: false, error: 'Unable to identify your profile.' };
    }

    const tempId = -Date.now();
    const optimisticPost: SocialPost = {
      id: tempId,
      type: 'post',
      text: payload.text || '',
      visibility: payload.visibility || 'alumni',
      status: 'published',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      stats: { likeCount: 0, commentCount: 0, shareCount: 0 },
      viewer: { liked: false, canEdit: true, canDelete: true },
      author_detail: profileData.profile,
      media: payload.media?.map((item, index) => ({
        id: tempId - index - 1,
        type: item.type,
        url: item.url || '',
        media_key: item.media_key,
        mime_type: item.mime_type,
        file_size: item.file_size,
        width: item.width,
        height: item.height,
        created_at: new Date().toISOString(),
      })),
    };

    setPosts((prev) => [optimisticPost, ...prev]);

    try {
      const created = await createPost(payload);
      setPosts((prev) => prev.map((item) => (item.id === tempId ? created : item)));
      return { ok: true };
    } catch (error) {
      setPosts((prev) => prev.filter((item) => item.id !== tempId));
      let message = 'Unable to create your post.';
      if (isAxiosError(error)) {
        message = error.response?.data?.detail || error.response?.data?.error || message;
      }
      return { ok: false, error: message };
    }
  };

  const getActionErrorMessage = (error: unknown, fallback: string) => {
    if (!isAxiosError(error)) {
      return fallback;
    }
    return (
      error.response?.data?.detail ||
      error.response?.data?.error ||
      error.response?.data?.content ||
      fallback
    );
  };

  const handleEditPost = async (
    postId: number,
    payload: { content: string }
  ): Promise<{ ok: boolean; data?: SocialPost; error?: string }> => {
    try {
      const updated = await updatePost(postId, { content: payload.content });
      setPosts((prev) =>
        prev.map((post) => (post.id === postId ? updated : post))
      );
      return { ok: true, data: updated };
    } catch (error) {
      const message = getActionErrorMessage(error, 'Unable to save this post.');
      setErrorMessage(message);
      return {
        ok: false,
        error: message,
      };
    }
  };

  const handleDeletePost = async (
    postId: number
  ): Promise<{ ok: boolean; error?: string }> => {
    const snapshotIndex = posts.findIndex((post) => post.id === postId);
    if (snapshotIndex === -1) {
      return { ok: false, error: 'Post is no longer available.' };
    }
    const snapshot = posts[snapshotIndex];
    setPosts((prev) => prev.filter((post) => post.id !== postId));
    try {
      await deletePost(postId);
      return { ok: true };
    } catch (error) {
      setPosts((prev) => {
        if (prev.some((post) => post.id === snapshot.id)) {
          return prev;
        }
        const next = [...prev];
        next.splice(Math.min(snapshotIndex, next.length), 0, snapshot);
        return next;
      });
      const message = getActionErrorMessage(error, 'Unable to delete this post.');
      setErrorMessage(message);
      return { ok: false, error: message };
    }
  };

  const handleHidePost = async (
    postId: number
  ): Promise<{ ok: boolean; error?: string }> => {
    const snapshotIndex = posts.findIndex((post) => post.id === postId);
    if (snapshotIndex === -1) {
      return { ok: false, error: 'Post is no longer available.' };
    }
    const snapshot = posts[snapshotIndex];
    setPosts((prev) => prev.filter((post) => post.id !== postId));
    try {
      await hidePost(postId);
      return { ok: true };
    } catch (error) {
      setPosts((prev) => {
        if (prev.some((post) => post.id === snapshot.id)) {
          return prev;
        }
        const next = [...prev];
        next.splice(Math.min(snapshotIndex, next.length), 0, snapshot);
        return next;
      });
      const message = getActionErrorMessage(error, 'Unable to hide this post.');
      setErrorMessage(message);
      return { ok: false, error: message };
    }
  };

  const handleReportPost = async (
    postId: number,
    payload: { reason: PostReportReason; details?: string }
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      await reportPost(postId, payload);
      return { ok: true };
    } catch (error) {
      const message = getActionErrorMessage(
        error,
        'Unable to submit your report.'
      );
      setErrorMessage(message);
      return { ok: false, error: message };
    }
  };

  const handleConnect = async () => {
    if (!profileData) return;
    setIsUpdatingConnection(true);
    try {
      const response = await api.post('/connections/', {
        to_profile: profileData.profile.id,
        message: '',
      });
      const requestId = response.data?.id ?? 0;
      setConnectionStatus({
        status: response.data?.status || 'pending',
        direction: 'outgoing',
        request_id: requestId,
      });
    } catch (error) {
      setErrorMessage('Unable to send connection request.');
    } finally {
      setIsUpdatingConnection(false);
    }
  };

  const handleAccept = async () => {
    if (!profileData || !connectionStatus || connectionStatus.status !== 'pending') return;
    setIsUpdatingConnection(true);
    try {
      await api.patch(`/connections/${connectionStatus.request_id}/`, { status: 'accepted' });
      setConnectionStatus({ status: 'accepted', direction: 'incoming', request_id: connectionStatus.request_id });
    } catch {
      setErrorMessage('Unable to accept the connection request.');
    } finally {
      setIsUpdatingConnection(false);
    }
  };

  const handleDecline = async () => {
    if (!profileData || !connectionStatus || connectionStatus.status !== 'pending') return;
    setIsUpdatingConnection(true);
    try {
      await api.patch(`/connections/${connectionStatus.request_id}/`, { status: 'declined' });
      setConnectionStatus({ status: 'declined', direction: 'incoming', request_id: connectionStatus.request_id });
    } catch {
      setErrorMessage('Unable to decline the connection request.');
    } finally {
      setIsUpdatingConnection(false);
    }
  };

  const handleCancelRequest = async () => {
    if (!connectionStatus || !('request_id' in connectionStatus)) return;
    setIsUpdatingConnection(true);
    try {
      await api.patch(`/connections/${connectionStatus.request_id}/`, { status: 'canceled' });
      setConnectionStatus({ status: 'none' });
    } catch {
      setErrorMessage('Unable to cancel the request.');
    } finally {
      setIsUpdatingConnection(false);
    }
  };

  const validateProfileUpload = (file: File) => {
    if (!PROFILE_UPLOAD_TYPES.includes(file.type)) {
      return 'Only JPG, PNG, or WebP images are allowed.';
    }
    if (file.size > PROFILE_UPLOAD_MAX_BYTES) {
      return `Image must be smaller than ${PROFILE_UPLOAD_MAX_MB_SAFE}MB.`;
    }
    return '';
  };

  const applyAvatarUpdate = (nextUrl: string, nextVersion?: number | null) => {
    const resolvedVersion = nextVersion ?? profileData?.profile.avatar_version ?? null;
    setEditState((prev) => ({ ...prev, profile_picture_url: nextUrl }));
    setProfileData((prev) =>
      prev
        ? {
            ...prev,
            profile: {
              ...prev.profile,
              profile_picture_url: nextUrl,
              avatar_version: resolvedVersion,
            },
          }
        : prev
    );
    setProfileIdentity((prev) =>
      prev ? { ...prev, avatarUrl: nextUrl, avatarVersion: resolvedVersion } : prev
    );
    setViewerIdentity((prev) =>
      prev ? { ...prev, avatarUrl: nextUrl, avatarVersion: resolvedVersion } : prev
    );
    const nextIdentity = viewerIdentity ?? profileIdentity;
    if (nextIdentity) {
      broadcastIdentityUpdate({
        ...nextIdentity,
        avatarUrl: nextUrl,
        avatarVersion: resolvedVersion,
      });
    }
    if (profileData?.profile.id) {
      setPosts((prev) =>
        prev.map((post) =>
          post.author_detail.id === profileData.profile.id
            ? {
                ...post,
                author_detail: {
                  ...post.author_detail,
                  profile_picture_url: nextUrl,
                  avatar_version: resolvedVersion,
                },
              }
            : post
        )
      );
    }
  };

  const applyCoverUpdate = (nextUrl: string, nextVersion?: number | null) => {
    const resolvedVersion = nextVersion ?? profileData?.profile.cover_version ?? null;
    setEditState((prev) => ({ ...prev, cover_photo_url: nextUrl }));
    setProfileData((prev) =>
      prev
        ? {
            ...prev,
            profile: {
              ...prev.profile,
              cover_photo_url: nextUrl,
              cover_version: resolvedVersion,
            },
          }
        : prev
    );
    setProfileIdentity((prev) =>
      prev ? { ...prev, coverUrl: nextUrl, coverVersion: resolvedVersion } : prev
    );
    setViewerIdentity((prev) =>
      prev ? { ...prev, coverUrl: nextUrl, coverVersion: resolvedVersion } : prev
    );
    const nextIdentity = viewerIdentity ?? profileIdentity;
    if (nextIdentity) {
      broadcastIdentityUpdate({
        ...nextIdentity,
        coverUrl: nextUrl,
        coverVersion: resolvedVersion,
      });
    }
  };

  const getUploadErrorMessage = (error: unknown, fallback: string) => {
    if (isAxiosError(error)) {
      return error.response?.data?.detail || error.response?.data?.error || fallback;
    }
    return fallback;
  };

  const handleSaveProfile = async () => {
    setErrorMessage('');
    const graduationYearError = validateGraduationYear(editState.graduation_year);
    if (graduationYearError) {
      setErrorMessage(graduationYearError);
      return;
    }
    setIsSavingProfile(true);
    try {
      const payload = {
        first_name: editState.first_name,
        last_name: editState.last_name,
        username: editState.username,
        bio: editState.bio,
        program: editState.program,
        graduation_year: editState.graduation_year ? Number(editState.graduation_year) : null,
        current_occupation: editState.current_occupation,
        contact_email: editState.contact_email,
        contact_phone: editState.contact_phone,
        profile_picture_url: editState.profile_picture_url,
        cover_photo_url: editState.cover_photo_url,
      };
      await api.patch('/profile/me/', payload);
      clearProfileMeCache();
      setShowEdit(false);
      await loadProfile();
      if (viewerIdentity?.username && payload.username !== viewerIdentity.username) {
        router.replace(`/u/${encodeURIComponent(payload.username)}`);
      }
    } catch (error) {
      let message = 'Unable to update your profile.';
      if (isAxiosError(error)) {
        message = error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleAvatarUpload = async (file: File | null) => {
    if (!file) return;
    const validationError = validateProfileUpload(file);
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setErrorMessage('');
    const previewUrl = URL.createObjectURL(file);
    setAvatarPreviewUrl(previewUrl);
    setIsUploadingAvatar(true);
    try {
      const result = await uploadProfileAvatar(file);
      const nextUrl = result.profile?.profile_picture_url || result.avatarUrl || '';
      const nextVersion = result.profile?.avatar_version ?? result.avatarVersion ?? null;
      if (nextUrl) {
        applyAvatarUpdate(nextUrl, nextVersion);
        router.refresh();
      }
      setAvatarPreviewUrl(null);
    } catch (error) {
      setErrorMessage(getUploadErrorMessage(error, 'Unable to upload the profile image.'));
      setAvatarPreviewUrl(null);
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleCoverUpload = async (file: File | null) => {
    if (!file) return;
    const validationError = validateProfileUpload(file);
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setErrorMessage('');
    const previewUrl = URL.createObjectURL(file);
    setCoverPreviewUrl(previewUrl);
    setIsUploadingCover(true);
    try {
      const result = await uploadProfileCover(file);
      const nextUrl = result.profile?.cover_photo_url || result.coverUrl || '';
      const nextVersion = result.profile?.cover_version ?? result.coverVersion ?? null;
      if (nextUrl) {
        applyCoverUpdate(nextUrl, nextVersion);
        router.refresh();
      }
      setCoverPreviewUrl(null);
    } catch (error) {
      setErrorMessage(getUploadErrorMessage(error, 'Unable to upload the cover image.'));
      setCoverPreviewUrl(null);
    } finally {
      setIsUploadingCover(false);
    }
  };

  const handleAvatarFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] || null;
    await handleAvatarUpload(file);
    event.target.value = '';
  };

  const handleCoverFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] || null;
    await handleCoverUpload(file);
    event.target.value = '';
  };

  const mediaItems = useMemo(() => {
    const items: { id: string; url: string }[] = [];
    posts.forEach((post) => {
      post.media?.forEach((media) => {
        if (media.type === 'image') {
          items.push({ id: `${post.id}-${media.id}`, url: media.url });
        }
      });
      if (post.cover_image_url) {
        items.push({ id: `cover-${post.id}`, url: post.cover_image_url });
      }
    });
    return items.slice(0, 24);
  }, [posts]);

  if (isLoading) {
    return (
      <AppShell title="Profile">
        <DashboardLayout>
          <div className="space-y-4">
            <SkeletonLoader rows={4} />
            <SkeletonLoader rows={6} />
          </div>
        </DashboardLayout>
      </AppShell>
    );
  }

  if (!profileData) {
    return (
      <AppShell title="Profile">
        <DashboardLayout>
          <AlertBanner variant="error" title="Profile">
            {errorMessage || 'User not found.'}
          </AlertBanner>
        </DashboardLayout>
      </AppShell>
    );
  }

  const displayName = profileIdentity?.displayName || formatName(profileData.profile);
  const handleLabel = profileIdentity?.username ? `@${profileIdentity.username}` : null;
  const avatarVersion =
    profileIdentity?.avatarVersion ?? profileData.profile.avatar_version ?? null;
  const coverVersion =
    profileIdentity?.coverVersion ?? profileData.profile.cover_version ?? null;
  const coverUrl = coverPreviewUrl
    ? coverPreviewUrl
    : withImageVersion(
        profileIdentity?.coverUrl || profileData.profile.cover_photo_url,
        coverVersion
      );
  const avatarUrl = avatarPreviewUrl
    ? avatarPreviewUrl
    : getAvatarSrc(
        profileIdentity?.avatarUrl || profileData.profile.profile_picture_url,
        avatarVersion
      );
  const editAvatarUrl =
    avatarPreviewUrl ||
    withImageVersion(editState.profile_picture_url, avatarVersion);
  const editCoverUrl =
    coverPreviewUrl || withImageVersion(editState.cover_photo_url, coverVersion);

  return (
    <AppShell title={`${displayName} profile`}>
      <DashboardLayout
        rightSidebar={
          <div className="space-y-6">
            <SectionCard title="Profile stats">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg border border-border p-3">
                  <p className="text-xs text-muted-foreground">Posts</p>
                  <p className="text-lg font-semibold text-foreground">
                    {stats?.post_count ?? posts.length}
                  </p>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <p className="text-xs text-muted-foreground">Connections</p>
                  <p className="text-lg font-semibold text-foreground">
                    {stats?.connection_count ?? 0}
                  </p>
                </div>
              </div>
            </SectionCard>
            <SectionCard title="Highlights">
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>{profileData.profile.current_occupation || 'AUPP alumni community member'}</p>
                <p>{profileData.profile.program ? `Program: ${profileData.profile.program}` : 'Program not listed'}</p>
                <p>
                  {profileData.profile.graduation_year
                    ? `Class of ${profileData.profile.graduation_year}`
                    : 'Graduation year not listed'}
                </p>
              </div>
            </SectionCard>
          </div>
        }
      >
        <Card className="overflow-hidden">
          <div className="relative h-44 w-full bg-gradient-to-r from-primary-700 via-slate-800 to-primary-700">
            {coverUrl ? (
              <Image src={coverUrl} alt="Profile cover" fill className="object-cover" />
            ) : null}
            {isSelf ? (
              <>
                <button
                  type="button"
                  onClick={() => coverInputRef.current?.click()}
                  disabled={isUploadingCover}
                  className="absolute right-3 top-3 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white backdrop-blur transition hover:bg-black/70 disabled:cursor-not-allowed"
                >
                  {isUploadingCover ? 'Uploading...' : 'Change cover'}
                </button>
                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleCoverFileChange}
                  className="hidden"
                  disabled={isUploadingCover}
                />
              </>
            ) : null}
          </div>
          <CardContent className="relative -mt-12 space-y-4 pb-6">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div className="flex flex-col gap-3 md:flex-row md:items-end">
                <div className="relative h-24 w-24 overflow-hidden rounded-full border-4 border-background bg-card shadow">
                  <Image
                    src={avatarUrl}
                    alt={displayName}
                    width={96}
                    height={96}
                    className="h-full w-full object-cover"
                  />
                  {isSelf ? (
                    <>
                      <button
                        type="button"
                        onClick={() => avatarInputRef.current?.click()}
                        disabled={isUploadingAvatar}
                        className="absolute inset-0 flex items-center justify-center bg-black/50 text-xs font-semibold text-white opacity-0 transition hover:opacity-100 disabled:cursor-not-allowed"
                      >
                        {isUploadingAvatar ? 'Uploading...' : 'Change'}
                      </button>
                      <input
                        ref={avatarInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleAvatarFileChange}
                        className="hidden"
                        disabled={isUploadingAvatar}
                      />
                    </>
                  ) : null}
                </div>
                <div>
                  <p className="text-2xl font-semibold text-foreground">
                    {profileIdentity?.displayName || displayName}
                  </p>
                  {handleLabel ? (
                    <p className="text-sm text-muted-foreground">{handleLabel}</p>
                  ) : null}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {isSelf ? (
                  <>
                    <Button variant="default" onClick={() => setShowEdit(true)}>
                      Edit profile
                    </Button>
                    <Button variant="ghost">Add to story</Button>
                  </>
                ) : (
                  <>
                    {connectionStatus?.status === 'pending' &&
                    connectionStatus.direction === 'incoming' ? (
                      <>
                        <Button
                          onClick={handleAccept}
                          disabled={isUpdatingConnection}
                        >
                          Accept
                        </Button>
                        <Button
                          variant="ghost"
                          onClick={handleDecline}
                          disabled={isUpdatingConnection}
                        >
                          Decline
                        </Button>
                      </>
                    ) : connectionStatus?.status === 'pending' ? (
                      <>
                        <Button variant="secondary" disabled>
                          Requested
                        </Button>
                        <Button
                          variant="ghost"
                          onClick={handleCancelRequest}
                          disabled={isUpdatingConnection}
                        >
                          Cancel request
                        </Button>
                      </>
                    ) : connectionStatus?.status === 'accepted' ? (
                      <Button variant="secondary" disabled>
                        Connected
                      </Button>
                    ) : (
                      <Button onClick={handleConnect} disabled={isUpdatingConnection}>
                        Connect
                      </Button>
                    )}
                    <Button variant="ghost">Message</Button>
                    <Button variant="ghost">More</Button>
                  </>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span>{profileData.profile.bio || 'No bio added yet.'}</span>
            </div>
          </CardContent>
        </Card>

        <div className="sticky top-[64px] z-10 -mx-4 border-b border-border bg-background/95 px-4 py-2 backdrop-blur md:-mx-6 md:px-6 xl:-mx-8 xl:px-8">
          <div className="flex gap-2 overflow-x-auto">
            {tabLabels.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  'rounded-full px-4 py-2 text-sm font-medium transition-colors',
                  activeTab === tab.key
                    ? 'bg-primary-50 text-primary-700'
                    : 'text-muted-foreground hover:bg-muted'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {errorMessage ? (
          <AlertBanner variant="error" title="Profile">
            {errorMessage}
          </AlertBanner>
        ) : null}

        {activeTab === 'posts' ? (
          <div className="space-y-6">
            {isSelf ? (
              <PostComposer
                onCreatePost={handleCreatePost}
                avatarUrl={profileIdentity?.avatarUrl || profileData.profile.profile_picture_url}
                avatarVersion={
                  profileIdentity?.avatarVersion ?? profileData.profile.avatar_version ?? null
                }
                displayName={profileIdentity?.displayName || formatName(profileData.profile)}
              />
            ) : null}
            {posts.length === 0 ? (
              <EmptyState
                title="No posts yet"
                description="When posts are shared, they will appear here."
              />
            ) : (
              <div className="space-y-6">
                {posts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    viewerProfileId={viewerIdentity?.id ? Number(viewerIdentity.id) : undefined}
                    viewer={viewerInfo}
                    isMenuOpen={openMenuPostId === post.id}
                    onMenuOpenChange={(open) =>
                      setOpenMenuPostId(open ? post.id : null)
                    }
                    onEditPost={handleEditPost}
                    onDeletePost={handleDeletePost}
                    onHidePost={handleHidePost}
                    onReportPost={handleReportPost}
                  />
                ))}
              </div>
            )}
          </div>
        ) : null}

        {activeTab === 'about' ? (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
            <SectionCard title="About">
              <div className="space-y-3 text-sm text-muted-foreground">
                <p>{profileData.profile.bio || 'No bio provided yet.'}</p>
                <p>
                  <span className="font-semibold text-foreground">Program:</span>{' '}
                  {profileData.profile.program || 'Not listed'}
                </p>
                <p>
                  <span className="font-semibold text-foreground">Graduation:</span>{' '}
                  {profileData.profile.graduation_year || 'Not listed'}
                </p>
                <p>
                  <span className="font-semibold text-foreground">Occupation:</span>{' '}
                  {profileData.profile.current_occupation || 'Not listed'}
                </p>
              </div>
            </SectionCard>
            <SectionCard title="Contact">
              <div className="space-y-3 text-sm text-muted-foreground">
                <p>
                  <span className="font-semibold text-foreground">Email:</span>{' '}
                  {profileData.profile.contact_email || 'Private'}
                </p>
                <p>
                  <span className="font-semibold text-foreground">Phone:</span>{' '}
                  {profileData.profile.contact_phone || 'Private'}
                </p>
              </div>
            </SectionCard>
          </div>
        ) : null}

        {activeTab === 'connections' ? (
          <SectionCard title="Connections">
            <div className="space-y-2 text-sm text-muted-foreground">
              <p>
                Connections list is available when alumni opt in to share. Total
                connections: {stats?.connection_count ?? 0}.
              </p>
            </div>
          </SectionCard>
        ) : null}

        {activeTab === 'photos' ? (
          <SectionCard title="Photos & media">
            {mediaItems.length === 0 ? (
              <EmptyState
                title="No media yet"
                description="Photos shared in posts will appear here."
              />
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {mediaItems.map((item) => (
                  <div
                    key={item.id}
                    className="relative aspect-square overflow-hidden rounded-xl border border-border bg-muted"
                  >
                    <Image
                      src={normalizeImageSrc(item.url)}
                      alt="Profile media"
                      fill
                      className="object-cover"
                    />
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        ) : null}

        {showEdit ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="w-full max-w-2xl rounded-2xl bg-card p-6 shadow-xl">
              <div className="flex items-center justify-between border-b border-border pb-4">
                <h2 className="text-lg font-semibold text-foreground">
                  Edit profile
                </h2>
                <button
                  type="button"
                  onClick={() => setShowEdit(false)}
                  className="rounded-full p-2 text-muted-foreground hover:bg-muted"
                >
                  Close
                </button>
              </div>

              <div className="grid gap-4 pt-4 md:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-muted-foreground">
                    First name
                  </label>
                  <input
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                    value={editState.first_name}
                    onChange={(event) =>
                      setEditState((prev) => ({ ...prev, first_name: event.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-muted-foreground">
                    Last name
                  </label>
                  <input
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                    value={editState.last_name}
                    onChange={(event) =>
                      setEditState((prev) => ({ ...prev, last_name: event.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-muted-foreground">
                    Username
                  </label>
                  <input
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                    value={editState.username}
                    onChange={(event) =>
                      setEditState((prev) => ({ ...prev, username: event.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-muted-foreground">
                    Occupation
                  </label>
                  <input
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                    value={editState.current_occupation}
                    onChange={(event) =>
                      setEditState((prev) => ({ ...prev, current_occupation: event.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-muted-foreground">
                    Program
                  </label>
                  <select
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                    value={editState.program}
                    onChange={(event) =>
                      setEditState((prev) => ({ ...prev, program: event.target.value }))
                    }
                  >
                    <option value="">Select program</option>
                    {editProgramOptions.map((program) => (
                      <option key={program} value={program}>
                        {program}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-muted-foreground">
                    Graduation year
                  </label>
                  <input
                    type="number"
                    className="no-spinner w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                    min={MIN_GRADUATION_YEAR}
                    max={maxGraduationYear}
                    step={1}
                    placeholder="e.g., 2026"
                    value={editState.graduation_year}
                    onChange={(event) => {
                      const value = event.target.value;
                      if (!isGraduationYearInput(value)) {
                        return;
                      }
                      setEditState((prev) => ({ ...prev, graduation_year: value }));
                    }}
                  />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <label className="text-xs font-semibold text-muted-foreground">
                    Bio
                  </label>
                  <textarea
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                    rows={3}
                    value={editState.bio}
                    onChange={(event) =>
                      setEditState((prev) => ({ ...prev, bio: event.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-muted-foreground">
                    Email
                  </label>
                  <input
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                    value={editState.contact_email}
                    onChange={(event) =>
                      setEditState((prev) => ({ ...prev, contact_email: event.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-muted-foreground">
                    Phone
                  </label>
                  <input
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                    value={editState.contact_phone}
                    onChange={(event) =>
                      setEditState((prev) => ({ ...prev, contact_phone: event.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <label className="text-xs font-semibold text-muted-foreground">
                    Profile photo
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleAvatarFileChange}
                      disabled={isUploadingAvatar}
                    />
                    {editAvatarUrl ? (
                      <Image
                        src={editAvatarUrl}
                        alt="Profile preview"
                        width={48}
                        height={48}
                        className="h-12 w-12 rounded-full object-cover"
                      />
                    ) : null}
                  </div>
                </div>
                <div className="space-y-2 md:col-span-2">
                  <label className="text-xs font-semibold text-muted-foreground">
                    Cover photo
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleCoverFileChange}
                      disabled={isUploadingCover}
                    />
                    {editCoverUrl ? (
                      <Image
                        src={editCoverUrl}
                        alt="Cover preview"
                        width={120}
                        height={60}
                        className="h-12 w-24 rounded-lg object-cover"
                      />
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-end gap-2 border-t border-border pt-4">
                <Button variant="ghost" onClick={() => setShowEdit(false)}>
                  Cancel
                </Button>
                <Button onClick={handleSaveProfile} disabled={isSavingProfile}>
                  {isSavingProfile ? 'Saving...' : 'Save changes'}
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </DashboardLayout>
    </AppShell>
  );
}
