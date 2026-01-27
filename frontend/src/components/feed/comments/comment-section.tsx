'use client';

import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { CommentComposer } from '@/components/feed/comments/comment-composer';
import { CommentList } from '@/components/feed/comments/comment-list';
import {
  CommentSortDropdown,
  type CommentSortOption,
} from '@/components/feed/comments/comment-sort-dropdown';
import {
  createPostComment,
  deletePostComment,
  fetchPostComments,
  type PostComment,
} from '@/lib/feed';

const COMMENT_MAX_LENGTH = 500;

type ViewerInfo = {
  id?: number;
  name?: string;
  avatarUrl?: string | null;
  username?: string | null;
};

type CommentSectionProps = {
  postId: number;
  isOpen: boolean;
  viewer?: ViewerInfo | null;
  commentCount: number;
  onCommentCountChange: Dispatch<SetStateAction<number>>;
};

export function CommentSection({
  postId,
  isOpen,
  viewer,
  commentCount,
  onCommentCountChange,
}: CommentSectionProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [sort, setSort] = useState<CommentSortOption>('relevant');
  const [comments, setComments] = useState<PostComment[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [draft, setDraft] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeletingId, setIsDeletingId] = useState<number | string | null>(null);

  const loadComments = async (cursor?: string | null) => {
    setIsLoading(true);
    setLoadError('');
    try {
      const response = await fetchPostComments(postId, cursor ?? undefined);
      setComments((prev) => (cursor ? [...prev, ...response.items] : response.items));
      setNextCursor(response.nextCursor ?? null);
      onCommentCountChange(response.commentCount);
    } catch (error) {
      setLoadError('Unable to load comments.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (comments.length === 0) {
      void loadComments();
    }
  }, [isOpen]);

  const sortedComments = useMemo(() => {
    if (sort === 'relevant') {
      return comments;
    }
    const copy = [...comments];
    copy.sort((a, b) => {
      const timeA = new Date(a.createdAt).getTime();
      const timeB = new Date(b.createdAt).getTime();
      if (sort === 'newest') {
        return timeB - timeA;
      }
      return timeA - timeB;
    });
    return copy;
  }, [comments, sort]);

  const handleSubmit = async () => {
    const trimmed = draft.trim();
    if (!trimmed) {
      setSubmitError('Comment cannot be empty.');
      return;
    }
    if (trimmed.length > COMMENT_MAX_LENGTH) {
      setSubmitError('Comment must be 500 characters or less.');
      return;
    }
    setSubmitError('');
    setIsSubmitting(true);

    const tempId = `temp-${Date.now()}`;
    const optimisticComment: PostComment = {
      id: tempId,
      postId,
      content: trimmed,
      createdAt: new Date().toISOString(),
      author: {
        id: viewer?.id ?? 0,
        name: viewer?.name || 'You',
        avatarUrl: viewer?.avatarUrl || null,
      },
      canDelete: true,
      isPending: true,
    };

    setComments((prev) => [optimisticComment, ...prev]);
    onCommentCountChange((prev) => prev + 1);
    setDraft('');

    try {
      const response = await createPostComment(postId, trimmed);
      setComments((prev) =>
        prev.map((comment) => (comment.id === tempId ? response.comment : comment))
      );
      onCommentCountChange(response.commentCount);
    } catch (error) {
      setComments((prev) => prev.filter((comment) => comment.id !== tempId));
      onCommentCountChange((prev) => Math.max(0, prev - 1));
      setSubmitError('Unable to post comment.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (comment: PostComment) => {
    if (typeof comment.id !== 'number') return;
    const previousComments = comments;
    const previousCount = commentCount;
    setIsDeletingId(comment.id);
    setComments((prev) => prev.filter((item) => item.id !== comment.id));
    onCommentCountChange((prev) => Math.max(0, prev - 1));

    try {
      const response = await deletePostComment(comment.id);
      onCommentCountChange(response.commentCount);
    } catch (error) {
      setComments(previousComments);
      onCommentCountChange(previousCount);
      setSubmitError('Unable to delete comment.');
    } finally {
      setIsDeletingId(null);
    }
  };

  const mockReplyTargetId = useMemo(
    () => (sortedComments.length > 0 ? sortedComments[0].id : null),
    [sortedComments]
  );
  const mockReactionForId = mockReplyTargetId;
  const mockReplies = useMemo<PostComment[] | undefined>(() => {
    if (!mockReplyTargetId) return undefined;
    return [
      {
        id: `reply-${mockReplyTargetId}`,
        postId,
        content: 'Thanks for sharing this!',
        createdAt: new Date().toISOString(),
        author: {
          id: viewer?.id ?? 0,
          name: viewer?.name || 'Alumni',
          avatarUrl: viewer?.avatarUrl || null,
        },
        canDelete: false,
      },
    ];
  }, [mockReplyTargetId, postId, viewer]);

  if (!isOpen) {
    return null;
  }

  return (
    <div className="rounded-2xl border border-border bg-background">
      <div
        ref={scrollRef}
        className="relative max-h-[420px] overflow-y-auto px-4 pb-4 pt-3"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-border bg-background/95 pb-3 backdrop-blur">
          <CommentSortDropdown value={sort} onChange={setSort} />
          <span className="text-xs font-semibold text-muted-foreground">
            {commentCount} {commentCount === 1 ? 'comment' : 'comments'}
          </span>
        </div>

        <div className="mt-4 space-y-3">
          {loadError ? (
            <p className="text-sm text-rose-600">{loadError}</p>
          ) : null}
          {isLoading && comments.length === 0 ? (
            <p className="text-sm text-muted-foreground">Loading comments...</p>
          ) : sortedComments.length === 0 ? (
            <p className="text-sm text-muted-foreground">Be the first to comment.</p>
          ) : (
            <CommentList
              comments={sortedComments}
              onDelete={handleDelete}
              isDeletingId={isDeletingId}
              mockRepliesForId={mockReplyTargetId}
              mockReplies={mockReplies}
              mockReplyCount={mockReplies ? mockReplies.length : undefined}
              mockReactionForId={mockReactionForId}
              mockReaction="love"
            />
          )}
        </div>

        {nextCursor ? (
          <div className="mt-4 flex justify-center">
            <button
              type="button"
              onClick={() => loadComments(nextCursor)}
              disabled={isLoading}
              className="rounded-full border border-border px-4 py-1 text-xs font-semibold text-muted-foreground transition hover:bg-muted disabled:opacity-50"
            >
              {isLoading ? 'Loading...' : 'Load more'}
            </button>
          </div>
        ) : null}

        <div className="sticky bottom-0 mt-4 border-t border-border bg-background/95 pb-3 pt-3 backdrop-blur">
          {submitError ? (
            <p className="mb-2 text-xs text-rose-600">{submitError}</p>
          ) : null}
          <CommentComposer
            viewer={viewer}
            draft={draft}
            placeholder={`Comment as ${viewer?.name || 'you'}`}
            isSubmitting={isSubmitting}
            onDraftChange={setDraft}
            onSubmit={handleSubmit}
          />
        </div>
      </div>
    </div>
  );
}
