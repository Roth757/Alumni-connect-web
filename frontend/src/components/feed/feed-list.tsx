import { FeedItem, type Profile } from '@/lib/feed';
import { FeedItemCard } from '@/components/feed/feed-item-card';

type FeedListProps = {
  items: FeedItem[];
  isUpdatingEvent: number | null;
  onRegister: (eventId: number) => void;
  onCancelRegistration: (eventId: number) => void;
  viewerProfile?: Profile | null;
};

export function FeedList({
  items,
  isUpdatingEvent,
  onRegister,
  onCancelRegistration,
  viewerProfile,
}: FeedListProps) {
  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-card p-6 text-sm text-muted-foreground">
        No posts yet.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {items.map((item) => (
        <FeedItemCard
          key={item.id}
          item={item}
          isUpdatingEvent={isUpdatingEvent}
          onRegister={onRegister}
          onCancelRegistration={onCancelRegistration}
          viewerProfile={viewerProfile}
        />
      ))}
    </div>
  );
}
