import { FeedItem, formatName, type Profile } from '@/lib/feed';
import { EventCard } from '@/components/feed/event-card';
import { PostCard } from '@/components/feed/post-card';

type FeedItemCardProps = {
  item: FeedItem;
  isUpdatingEvent: number | null;
  onRegister: (_eventId: number) => void;
  onCancelRegistration: (_eventId: number) => void;
  viewerProfile?: Profile | null;
};

export function FeedItemCard({
  item,
  isUpdatingEvent,
  onRegister,
  onCancelRegistration,
  viewerProfile,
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
    />
  );
}
