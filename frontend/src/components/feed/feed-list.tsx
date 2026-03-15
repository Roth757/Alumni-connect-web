import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import {
  FeedItem,
  type PostReportReason,
  type Profile,
  type SocialPost,
} from '@/lib/feed';
import { FeedItemCard } from '@/components/feed/feed-item-card';
import { EmptyState } from '@/components/ui/empty-state';

type FeedListProps = {
  items: FeedItem[];
  isUpdatingEvent: number | null;
  onRegister: (_eventId: number) => void;
  onCancelRegistration: (_eventId: number) => void;
  viewerProfile?: Profile | null;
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

export function FeedList({
  items,
  isUpdatingEvent,
  onRegister,
  onCancelRegistration,
  viewerProfile,
  onEditPost,
  onDeletePost,
  onHidePost,
  onReportPost,
}: FeedListProps) {
  const [openMenuPostId, setOpenMenuPostId] = useState<number | null>(null);

  useEffect(() => {
    if (openMenuPostId === null) {
      return;
    }
    const hasOpenPost = items.some(
      (item) => item.type === 'social' && item.post.id === openMenuPostId
    );
    if (!hasOpenPost) {
      setOpenMenuPostId(null);
    }
  }, [items, openMenuPostId]);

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
          openMenuPostId={openMenuPostId}
          onOpenMenuPostIdChange={setOpenMenuPostId}
          onEditPost={onEditPost}
          onDeletePost={onDeletePost}
          onHidePost={onHidePost}
          onReportPost={onReportPost}
        />
      ))}
    </div>
  );
}
