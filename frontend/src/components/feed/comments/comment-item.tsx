'use client';

import { memo, useMemo, useState } from 'react';
import Image from 'next/image';
import { MoreHorizontal } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getAvatarSrc } from '@/lib/identity';
import { type PostComment } from '@/lib/feed';
import { ThreadedReplies } from '@/components/feed/comments/threaded-replies';

const formatRelativeTime = (dateValue: string) => {
  const date = new Date(dateValue);
  const diff = Date.now() - date.getTime();
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
};

type CommentItemProps = {
  comment: PostComment;
  onDelete?: (comment: PostComment) => void;
  isDeleting?: boolean;
  mockReplies?: PostComment[];
  mockReplyCount?: number;
  forceReaction?: 'like' | 'love' | null;
};

function CommentItemComponent({
  comment,
  onDelete,
  isDeleting,
  mockReplies,
  mockReplyCount,
  forceReaction,
}: CommentItemProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const timeAgo = useMemo(() => formatRelativeTime(comment.createdAt), [comment.createdAt]);
  const reaction = forceReaction ?? comment.reaction;
  const reactionBadge = reaction === 'love' ? '❤️' : reaction === 'like' ? '👍' : null;

  return (
    <div className="group flex items-start gap-3">
      <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full border border-border bg-background">
        <Image
          src={getAvatarSrc(comment.author.avatarUrl)}
          alt={comment.author.name}
          width={36}
          height={36}
          className="h-full w-full object-cover"
        />
      </div>
      <div className="flex min-w-0 flex-1 gap-2">
        <div className="min-w-0 flex-1">
          <div
            className={cn(
              'relative inline-flex max-w-full flex-col rounded-2xl bg-muted/60 px-3 py-2 text-sm text-foreground shadow-sm transition',
              'group-hover:bg-muted/80'
            )}
          >
            <span className="text-sm font-semibold text-foreground">
              {comment.author.name}
            </span>
            <span className="break-words text-sm text-foreground">
              {comment.content}
            </span>
            {reactionBadge ? (
              <span className="absolute -bottom-2 -right-2 rounded-full bg-background px-1.5 py-0.5 text-[10px] shadow">
                {reactionBadge}
              </span>
            ) : null}
          </div>
          <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
            <button type="button" className="font-semibold hover:text-foreground">
              Like
            </button>
            <span>·</span>
            <button type="button" className="font-semibold hover:text-foreground">
              Reply
            </button>
            <span>·</span>
            <span>{timeAgo}</span>
          </div>
          <ThreadedReplies
            replies={comment.replies}
            replyCount={comment.replyCount ?? mockReplyCount}
            mockReplies={mockReplies}
          />
        </div>
        {comment.canDelete && onDelete ? (
          <div className="relative mt-1 shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition',
                'opacity-0 group-hover:opacity-100 hover:bg-muted'
              )}
              aria-label="Comment actions"
              aria-expanded={menuOpen}
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
            {menuOpen ? (
              <div className="absolute right-0 z-10 mt-2 w-28 overflow-hidden rounded-xl border border-border bg-background shadow-lg">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onDelete(comment);
                  }}
                  disabled={isDeleting}
                  className="w-full px-3 py-2 text-left text-xs font-medium text-destructive transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Delete
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export const CommentItem = memo(CommentItemComponent);
