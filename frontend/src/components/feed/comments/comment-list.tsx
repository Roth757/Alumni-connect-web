'use client';

import { CommentItem } from '@/components/feed/comments/comment-item';
import { type PostComment } from '@/lib/feed';

type CommentListProps = {
  comments: PostComment[];
  onDelete: (comment: PostComment) => void;
  isDeletingId: number | string | null;
  mockRepliesForId?: number | string | null;
  mockReplies?: PostComment[];
  mockReplyCount?: number;
  mockReactionForId?: number | string | null;
  mockReaction?: 'like' | 'love' | null;
};

export function CommentList({
  comments,
  onDelete,
  isDeletingId,
  mockRepliesForId,
  mockReplies,
  mockReplyCount,
  mockReactionForId,
  mockReaction,
}: CommentListProps) {
  return (
    <div className="space-y-4">
      {comments.map((comment) => (
        <CommentItem
          key={comment.id}
          comment={comment}
          onDelete={onDelete}
          isDeleting={isDeletingId === comment.id}
          mockReplies={comment.id === mockRepliesForId ? mockReplies : undefined}
          mockReplyCount={comment.id === mockRepliesForId ? mockReplyCount : undefined}
          forceReaction={comment.id === mockReactionForId ? mockReaction : undefined}
        />
      ))}
    </div>
  );
}
