'use client';

import { useEffect, useMemo, useState } from 'react';
import { MessageCircle, Share2, ThumbsUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CommentSection } from '@/components/feed/comments/comment-section';
import { cn } from '@/lib/utils';
import { togglePostLike } from '@/lib/feed';

type ViewerInfo = {
  id?: number;
  name?: string;
  username?: string | null;
  avatarUrl?: string | null;
  avatarVersion?: number | string | null;
};

type PostActionsProps = {
  postId: number;
  initialLikeCount: number;
  initialCommentCount: number;
  initialShareCount: number;
  initialLikedByMe: boolean;
  viewer?: ViewerInfo | null;
};

export function PostActions({
  postId,
  initialLikeCount,
  initialCommentCount,
  initialShareCount,
  initialLikedByMe,
  viewer,
}: PostActionsProps) {
  const [likedByMe, setLikedByMe] = useState(initialLikedByMe);
  const [likeCount, setLikeCount] = useState(initialLikeCount);
  const [commentCount, setCommentCount] = useState(initialCommentCount);
  const shareCount = initialShareCount;
  const [isLiking, setIsLiking] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [actionMessage, setActionMessage] = useState('');

  useEffect(() => {
    setLikedByMe(initialLikedByMe);
    setLikeCount(initialLikeCount);
    setCommentCount(initialCommentCount);
  }, [postId, initialLikeCount, initialCommentCount, initialLikedByMe]);

  useEffect(() => {
    if (!actionMessage) {
      return;
    }
    const timer = window.setTimeout(() => {
      setActionMessage('');
    }, 2000);

    return () => window.clearTimeout(timer);
  }, [actionMessage]);

  const handleLike = async () => {
    if (isLiking) {
      return;
    }
    const previousLiked = likedByMe;
    const previousCount = likeCount;
    const nextLiked = !previousLiked;
    const nextCount = Math.max(0, previousCount + (nextLiked ? 1 : -1));

    setLikedByMe(nextLiked);
    setLikeCount(nextCount);
    setIsLiking(true);

    try {
      const response = await togglePostLike(postId);
      setLikedByMe(response.likedByMe);
      setLikeCount(response.likeCount);
    } catch (error) {
      setLikedByMe(previousLiked);
      setLikeCount(previousCount);
      setActionMessage('Unable to update like.');
    } finally {
      setIsLiking(false);
    }
  };

  const handleToggleComments = () => {
    setIsExpanded((prev) => !prev);
  };

  const handleShare = async () => {
    const shareUrl =
      typeof window === 'undefined'
        ? ''
        : `${window.location.origin}/posts/${postId}`;

    if (!shareUrl) {
      return;
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = shareUrl;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'absolute';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setActionMessage('Link copied');
    } catch (error) {
      setActionMessage('Unable to copy link');
    }
  };

  const formattedLikes = useMemo(
    () =>
      new Intl.NumberFormat('en', {
        notation: 'compact',
        maximumFractionDigits: 1,
      }).format(likeCount),
    [likeCount]
  );

  const commentLabel = commentCount === 1 ? 'comment' : 'comments';
  const shareLabel = shareCount === 1 ? 'share' : 'shares';

  return (
    <div className="space-y-3">
      {actionMessage ? (
        <div className="rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold text-white">
          {actionMessage}
        </div>
      ) : null}
      <div className="border-t border-border pt-2">
        <div className="flex items-center justify-between gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleLike}
            disabled={isLiking}
            aria-label={likedByMe ? 'Unlike post' : 'Like post'}
            className={cn(
              'flex flex-1 items-center justify-center gap-2 text-xs font-semibold',
              likedByMe ? 'text-primary-600' : 'text-muted-foreground'
            )}
          >
            <ThumbsUp
              className={cn('h-4 w-4', likedByMe ? 'fill-current' : '')}
              aria-hidden="true"
            />
            Like
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleToggleComments}
            aria-label="Comment on post"
            className="flex flex-1 items-center justify-center gap-2 text-xs font-semibold text-muted-foreground"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            Comment
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleShare}
            aria-label="Share post"
            className="flex flex-1 items-center justify-center gap-2 text-xs font-semibold text-muted-foreground"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            Share
          </Button>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <div className="flex -space-x-1">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-500 text-[10px] text-white">
              👍
            </span>
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-rose-500 text-[10px] text-white">
              ❤️
            </span>
          </div>
          <span className="font-semibold text-foreground">{formattedLikes}</span>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsExpanded(true)}
            className="font-semibold text-muted-foreground hover:text-foreground"
          >
            {commentCount} {commentLabel}
          </button>
          <button
            type="button"
            className="font-semibold text-muted-foreground hover:text-foreground"
          >
            {shareCount} {shareLabel}
          </button>
        </div>
      </div>

      {isExpanded ? (
        <CommentSection
          postId={postId}
          isOpen={isExpanded}
          viewer={viewer}
          commentCount={commentCount}
          onCommentCountChange={setCommentCount}
        />
      ) : null}
    </div>
  );
}
