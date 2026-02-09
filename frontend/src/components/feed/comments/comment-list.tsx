'use client';

import { CommentItem } from '@/components/feed/comments/comment-item';
import { type PostComment } from '@/lib/feed';

type CommentListProps = {
  comments: PostComment[];
  onDelete: (_comment: PostComment) => void;
  isDeletingId: number | string | null;
};

export function CommentList({
  comments,
  onDelete,
  isDeletingId,
}: CommentListProps) {
  return (
    <div className="space-y-4">
      {comments.map((comment) => (
        <CommentItem
          key={comment.id}
          comment={comment}
          onDelete={onDelete}
          isDeleting={isDeletingId === comment.id}
        />
      ))}
    </div>
  );
}
