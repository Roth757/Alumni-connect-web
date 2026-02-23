import { Sparkles } from 'lucide-react';
import { FeedItem, type Profile } from '@/lib/feed';
import { FeedItemCard } from '@/components/feed/feed-item-card';
import { EmptyState } from '@/components/ui/empty-state';

type FeedListProps = {
  items: FeedItem[];
  isUpdatingEvent: number | null;
  onRegister: (_eventId: number) => void;
  onCancelRegistration: (_eventId: number) => void;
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
      <EmptyState
        variant="panel"
        title="No posts yet"
        description="Be the first to share an update with the alumni community."
        icon={<Sparkles className="h-4 w-4" />}
      />
    );
  }

  return (
    <div className="space-y-4">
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
