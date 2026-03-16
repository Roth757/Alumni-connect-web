'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { PostHeader } from '@/components/feed/post-header';
import { PostText } from '@/components/feed/post-text';
import { PostMedia, type PostMediaItem } from '@/components/feed/post-media';
import { PostActions } from '@/components/feed/post-actions';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { snippetFromTiptap } from '@/lib/article';
import {
  formatName,
  type PostReportReason,
  type SocialPost,
} from '@/lib/feed';

const DEFAULT_STATS = { likeCount: 0, commentCount: 0, shareCount: 0 };

const REPORT_REASON_OPTIONS: Array<{ value: PostReportReason; label: string }> = [
  { value: 'spam', label: 'Spam' },
  { value: 'harassment', label: 'Harassment' },
  { value: 'hate', label: 'Hate' },
  { value: 'nudity', label: 'Nudity' },
  { value: 'violence', label: 'Violence' },
  { value: 'misinformation', label: 'Misinformation' },
  { value: 'other', label: 'Other' },
];

type PostMutationResult<T = undefined> = {
  ok: boolean;
  data?: T;
  error?: string;
};

const getPrimaryMedia = (post: SocialPost): PostMediaItem | null => {
  if (post.type === 'article' && post.cover_image_url) {
    return {
      url: post.cover_image_url,
      type: 'image',
    };
  }
  const mediaItem = post.media?.find((item) => item.type === 'image');
  if (!mediaItem) {
    return null;
  }
  return {
    url: mediaItem.url,
    width: mediaItem.width ?? undefined,
    height: mediaItem.height ?? undefined,
    type: mediaItem.type,
  };
};

type PostCardProps = {
  post: SocialPost;
  viewerProfileId?: number | null;
  viewer?: {
    id?: number;
    name?: string;
    username?: string | null;
    avatarUrl?: string | null;
    avatarVersion?: number | string | null;
  } | null;
  isMenuOpen: boolean;
  onMenuOpenChange: (_open: boolean) => void;
  onEditPost: (
    _postId: number,
    _payload: { content: string }
  ) => Promise<PostMutationResult<SocialPost>>;
  onDeletePost: (_postId: number) => Promise<PostMutationResult>;
  onHidePost: (_postId: number) => Promise<PostMutationResult>;
  onReportPost: (
    _postId: number,
    _payload: { reason: PostReportReason; details?: string }
  ) => Promise<PostMutationResult>;
};

export function PostCard({
  post,
  viewerProfileId,
  viewer,
  isMenuOpen,
  onMenuOpenChange,
  onEditPost,
  onDeletePost,
  onHidePost,
  onReportPost,
}: PostCardProps) {
  const router = useRouter();
  const stats = post.stats ?? DEFAULT_STATS;

  const canEdit = viewerProfileId
    ? post.author_detail.id === viewerProfileId
    : Boolean(post.viewer?.canEdit);
  const canDelete = canEdit || Boolean(post.viewer?.canDelete);
  const authorName = formatName(post.author_detail);
  const isArticle = post.type === 'article';
  const snippet = isArticle ? snippetFromTiptap(post.article_content) : '';
  const text = isArticle ? snippet : post.text || '';
  const title = isArticle ? post.article_title || 'Untitled article' : undefined;
  const linkHref = `/posts/${post.id}`;
  const media = useMemo(() => getPrimaryMedia(post), [post]);
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(post.text || '');
  const [editError, setEditError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isHiding, setIsHiding] = useState(false);
  const [actionError, setActionError] = useState('');
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState<PostReportReason>('spam');
  const [reportDetails, setReportDetails] = useState('');
  const [reportError, setReportError] = useState('');
  const [isReporting, setIsReporting] = useState(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setEditValue(post.text || '');
    if (!isEditing) {
      setEditError('');
    }
  }, [post.id, post.text, isEditing]);

  useEffect(() => {
    if (!isReportModalOpen) {
      return;
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isReporting) {
        setIsReportModalOpen(false);
      }
    };

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isReportModalOpen, isReporting]);

  const handleStartEdit = () => {
    setActionError('');
    if (post.type === 'article') {
      router.push(`/posts/${post.id}`);
      return;
    }
    setEditValue(post.text || '');
    setEditError('');
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setEditValue(post.text || '');
    setEditError('');
    setIsEditing(false);
  };

  const handleSaveEdit = async () => {
    if (isSaving) {
      return;
    }
    const content = editValue.trim();
    if (!content) {
      setEditError('Post content cannot be empty.');
      return;
    }
    setIsSaving(true);
    setEditError('');
    const result = await onEditPost(post.id, { content });
    if (!isMountedRef.current) {
      return;
    }
    if (result.ok) {
      setIsEditing(false);
    } else {
      setEditError(result.error || 'Unable to save this post.');
    }
    setIsSaving(false);
  };

  const handleDeletePost = async () => {
    if (isDeleting) {
      return;
    }
    setIsDeleting(true);
    setActionError('');
    const result = await onDeletePost(post.id);
    if (!isMountedRef.current) {
      return;
    }
    if (!result.ok) {
      setActionError(result.error || 'Unable to delete this post.');
      setIsDeleting(false);
      setIsDeleteConfirmOpen(false);
      return;
    }
    setIsDeleting(false);
    setIsDeleteConfirmOpen(false);
  };

  const handleHidePost = async () => {
    if (isHiding) {
      return;
    }
    setIsHiding(true);
    setActionError('');
    const result = await onHidePost(post.id);
    if (!isMountedRef.current) {
      return;
    }
    if (!result.ok) {
      setActionError(result.error || 'Unable to hide this post.');
      setIsHiding(false);
      return;
    }
  };

  const handleOpenReport = () => {
    setReportReason('spam');
    setReportDetails('');
    setReportError('');
    setIsReportModalOpen(true);
  };

  const handleSubmitReport = async () => {
    if (isReporting) {
      return;
    }
    setIsReporting(true);
    setReportError('');
    const result = await onReportPost(post.id, {
      reason: reportReason,
      details: reportDetails.trim() || undefined,
    });
    if (!isMountedRef.current) {
      return;
    }
    if (result.ok) {
      setIsReportModalOpen(false);
      setIsReporting(false);
      return;
    }
    setReportError(result.error || 'Unable to submit your report.');
    setIsReporting(false);
  };

  return (
    <>
      <Card variant="panel" className="relative">
        <div className="space-y-3 p-5">
          <PostHeader
            authorName={authorName}
            authorUsername={post.author_detail.user.username}
            avatarUrl={post.author_detail.profile_picture_url}
            avatarVersion={post.author_detail.avatar_version}
            createdAt={post.created_at}
            visibility={post.visibility}
            canEdit={canEdit}
            canDelete={canDelete}
            isMenuOpen={isMenuOpen}
            onMenuOpenChange={onMenuOpenChange}
            onEdit={handleStartEdit}
            onDelete={() => setIsDeleteConfirmOpen(true)}
            onHide={handleHidePost}
            onReport={handleOpenReport}
          />
          {actionError ? (
            <p className="text-sm text-red-600">{actionError}</p>
          ) : null}
          {isEditing ? (
            <div className="space-y-2">
              <textarea
                value={editValue}
                onChange={(event) => {
                  setEditValue(event.target.value);
                  if (editError) {
                    setEditError('');
                  }
                }}
                className="min-h-[120px] w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-sm text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
                maxLength={3000}
              />
              <div className="flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleCancelEdit}
                  disabled={isSaving}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleSaveEdit}
                  disabled={isSaving || !editValue.trim()}
                  className="min-w-[92px]"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    'Save'
                  )}
                </Button>
              </div>
              {editError ? (
                <p className="text-sm text-red-600">{editError}</p>
              ) : null}
            </div>
          ) : (
            <PostText
              title={title}
              text={text}
              linkHref={isArticle ? linkHref : undefined}
              showReadMore={isArticle}
            />
          )}
          {media ? (
            <PostMedia
              media={media}
              alt={title || post.text || 'Post image'}
            />
          ) : null}
          <PostActions
            postId={post.id}
            initialLikeCount={stats.likeCount ?? DEFAULT_STATS.likeCount}
            initialCommentCount={stats.commentCount ?? DEFAULT_STATS.commentCount}
            initialShareCount={stats.shareCount ?? DEFAULT_STATS.shareCount}
            initialLikedByMe={post.viewer?.liked ?? false}
            viewer={viewer}
          />
        </div>
      </Card>
      <ConfirmDialog
        open={isDeleteConfirmOpen}
        title="Delete post?"
        description="This cant be undone."
        confirmLabel={isDeleting ? 'Deleting...' : 'Delete'}
        cancelLabel="Cancel"
        onCancel={() => {
          if (!isDeleting) {
            setIsDeleteConfirmOpen(false);
          }
        }}
        onConfirm={handleDeletePost}
      />
      {isReportModalOpen ? (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isReporting) {
              setIsReportModalOpen(false);
            }
          }}
        >
          <div className="w-full max-w-[460px] rounded-2xl bg-white p-6 shadow-2xl ring-1 ring-black/10">
            <h2 className="text-lg font-semibold text-slate-900">Report post</h2>
            <p className="mt-1 text-sm text-slate-500">
              Tell us why you are reporting this content.
            </p>
            <div className="mt-4 space-y-3">
              <div className="space-y-1.5">
                <label
                  htmlFor={`post-report-reason-${post.id}`}
                  className="text-sm font-medium text-slate-700"
                >
                  Reason
                </label>
                <select
                  id={`post-report-reason-${post.id}`}
                  value={reportReason}
                  onChange={(event) =>
                    setReportReason(event.target.value as PostReportReason)
                  }
                  className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-sm text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
                >
                  {REPORT_REASON_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor={`post-report-details-${post.id}`}
                  className="text-sm font-medium text-slate-700"
                >
                  Details (optional)
                </label>
                <textarea
                  id={`post-report-details-${post.id}`}
                  value={reportDetails}
                  onChange={(event) => setReportDetails(event.target.value)}
                  maxLength={2000}
                  className="min-h-[120px] w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-sm text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
                />
              </div>
              {reportError ? (
                <p className="text-sm text-red-600">{reportError}</p>
              ) : null}
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setIsReportModalOpen(false)}
                disabled={isReporting}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleSubmitReport}
                disabled={isReporting}
              >
                {isReporting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  'Submit report'
                )}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
