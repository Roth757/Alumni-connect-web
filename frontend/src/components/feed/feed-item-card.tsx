import { FeedItem, type Profile } from '@/lib/feed';
import { EventCard } from '@/components/feed/event-card';
import { PostCard } from '@/components/feed/post-card';

type FeedItemCardProps = {
  item: FeedItem;
  isUpdatingEvent: number | null;
  onRegister: (eventId: number) => void;
  onCancelRegistration: (eventId: number) => void;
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

  return <PostCard post={item.post} viewerProfileId={viewerProfile?.id ?? null} />;
}
