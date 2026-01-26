import { FeedItem, NewsComment, NewsPost } from '@/lib/feed';
import { EventCard } from '@/components/feed/event-card';
import { NewsCard } from '@/components/feed/news-card';

type FeedItemCardProps = {
  item: FeedItem;
  comments?: NewsComment[];
  isCommentsExpanded: boolean;
  commentDraft: string;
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

export function FeedItemCard({
  item,
  comments = [],
  isCommentsExpanded,
  commentDraft,
  isTogglingLike,
  isSubmittingComment,
  isUpdatingEvent,
  onToggleComments,
  onLikeToggle,
  onDraftChange,
  onSubmitComment,
  onRegister,
  onCancelRegistration,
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

  return (
    <NewsCard
      post={item.post}
      comments={comments}
      isExpanded={isCommentsExpanded}
      commentDraft={commentDraft}
      isTogglingLike={isTogglingLike}
      isSubmittingComment={isSubmittingComment}
      onToggleComments={onToggleComments}
      onLikeToggle={onLikeToggle}
      onDraftChange={onDraftChange}
      onSubmitComment={onSubmitComment}
    />
  );
}
