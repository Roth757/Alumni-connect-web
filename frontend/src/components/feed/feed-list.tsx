import { FeedItem, NewsComment, NewsPost } from '@/lib/feed';
import { FeedItemCard } from '@/components/feed/feed-item-card';

type FeedListProps = {
  items: FeedItem[];
  commentsByPost: Record<number, NewsComment[]>;
  expandedPosts: Record<number, boolean>;
  commentDrafts: Record<number, string>;
  isTogglingLike: number | null;
  isSubmittingComment: number | null;
  isUpdatingEvent: number | null;
  onToggleComments: (postId: number) => void;
  onLikeToggle: (post: NewsPost) => void;
  onDraftChange: (postId: number, value: string) => void;
  onSubmitComment: (postId: number) => void;
  onRegister: (eventId: number) => void;
  onCancelRegistration: (eventId: number) => void;
};

export function FeedList({
  items,
  commentsByPost,
  expandedPosts,
  commentDrafts,
  isTogglingLike,
  isSubmittingComment,
  isUpdatingEvent,
  onToggleComments,
  onLikeToggle,
  onDraftChange,
  onSubmitComment,
  onRegister,
  onCancelRegistration,
}: FeedListProps) {
  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-card p-6 text-sm text-muted-foreground">
        No updates have been shared yet.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {items.map((item) => (
        <FeedItemCard
          key={item.id}
          item={item}
          comments={item.type === 'news' ? commentsByPost[item.post.id] : []}
          isCommentsExpanded={
            item.type === 'news' ? Boolean(expandedPosts[item.post.id]) : false
          }
          commentDraft={
            item.type === 'news' ? commentDrafts[item.post.id] || '' : ''
          }
          isTogglingLike={isTogglingLike}
          isSubmittingComment={isSubmittingComment}
          isUpdatingEvent={isUpdatingEvent}
          onToggleComments={onToggleComments}
          onLikeToggle={onLikeToggle}
          onDraftChange={onDraftChange}
          onSubmitComment={onSubmitComment}
          onRegister={onRegister}
          onCancelRegistration={onCancelRegistration}
        />
      ))}
    </div>
  );
}
