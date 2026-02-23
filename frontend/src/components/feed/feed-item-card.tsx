import {
  FeedItem,
  formatName,
  type PostReportReason,
  type Profile,
  type SocialPost,
} from '@/lib/feed';
import { EventCard } from '@/components/feed/event-card';
import { PostCard } from '@/components/feed/post-card';

type FeedItemCardProps = {
  item: FeedItem;
  isUpdatingEvent: number | null;
  onRegister: (_eventId: number) => void;
  onCancelRegistration: (_eventId: number) => void;
  viewerProfile?: Profile | null;
  openMenuPostId: number | null;
  onOpenMenuPostIdChange: (_postId: number | null) => void;
  onEditPost: (
    _postId: number,
    _payload: { content: string }
  ) => Promise<{ ok: boolean; data?: SocialPost; error?: string }>;
  onDeletePost: (_postId: number) => Promise<{ ok: boolean; error?: string }>;
  onHidePost: (_postId: number) => Promise<{ ok: boolean; error?: string }>;
  onReportPost: (
    _postId: number,
    _payload: { reason: PostReportReason; details?: string }
  ) => Promise<{ ok: boolean; error?: string }>;
};

export function FeedItemCard({
  item,
  isUpdatingEvent,
  onRegister,
  onCancelRegistration,
  viewerProfile,
  openMenuPostId,
  onOpenMenuPostIdChange,
  onEditPost,
  onDeletePost,
  onHidePost,
  onReportPost,
}: FeedItemCardProps) {
  if (item.type === 'event') {
    return (
      <EventCard
        event={item.event}
        isUpdating={isUpdatingEvent}
        onRegister={onRegister}
        onCancelRegistration={onCancelRegistration}
      />
    );
  }

  const viewer =
    viewerProfile?.id
      ? {
          id: viewerProfile.id,
          name: formatName(viewerProfile),
          username: viewerProfile.user.username,
          avatarUrl: viewerProfile.profile_picture_url,
          avatarVersion: viewerProfile.avatar_version ?? null,
        }
      : null;

  return (
    <PostCard
      post={item.post}
      viewerProfileId={viewerProfile?.id ?? null}
      viewer={viewer}
      isMenuOpen={openMenuPostId === item.post.id}
      onMenuOpenChange={(open) =>
        onOpenMenuPostIdChange(open ? item.post.id : null)
      }
      onEditPost={onEditPost}
      onDeletePost={onDeletePost}
      onHidePost={onHidePost}
      onReportPost={onReportPost}
    />
  );
}
