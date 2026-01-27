import { MessageCircle, Share2, ThumbsUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type PostActionsProps = {
  liked: boolean;
  onLike: () => void;
  onComment: () => void;
  onShare: () => void;
  likeDisabled?: boolean;
};

export function PostActions({
  liked,
  onLike,
  onComment,
  onShare,
  likeDisabled = false,
}: PostActionsProps) {
  return (
    <div className="flex items-center justify-between gap-2">
      <Button
        variant="ghost"
        size="sm"
        onClick={onLike}
        disabled={likeDisabled}
        aria-label={liked ? 'Unlike post' : 'Like post'}
        className={cn(
          'flex flex-1 items-center justify-center gap-2 text-xs font-semibold',
          liked ? 'text-primary-600' : 'text-muted-foreground'
        )}
      >
        <ThumbsUp
          className={cn('h-4 w-4', liked ? 'fill-current' : '')}
          aria-hidden="true"
        />
        Like
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={onComment}
        aria-label="Comment on post"
        className="flex flex-1 items-center justify-center gap-2 text-xs font-semibold text-muted-foreground"
      >
        <MessageCircle className="h-4 w-4" aria-hidden="true" />
        Comment
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={onShare}
        aria-label="Share post"
        className="flex flex-1 items-center justify-center gap-2 text-xs font-semibold text-muted-foreground"
      >
        <Share2 className="h-4 w-4" aria-hidden="true" />
        Share
      </Button>
    </div>
  );
}
