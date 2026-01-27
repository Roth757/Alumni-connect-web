'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card } from '@/components/ui/card';
import { PostHeader } from '@/components/feed/post-header';
import { PostText } from '@/components/feed/post-text';
import { PostMedia, type PostMediaItem } from '@/components/feed/post-media';
import { PostStats } from '@/components/feed/post-stats';
import { PostActions } from '@/components/feed/post-actions';
import { snippetFromTiptap } from '@/lib/article';
import { formatName, togglePostLike, type SocialPost } from '@/lib/feed';

const DEFAULT_STATS = { likeCount: 0, commentCount: 0, shareCount: 0 };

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
};

export function PostCard({ post, viewerProfileId }: PostCardProps) {
  const router = useRouter();
  const [liked, setLiked] = useState(post.viewer?.liked ?? false);
  const [likeCount, setLikeCount] = useState(
    post.stats?.likeCount ?? DEFAULT_STATS.likeCount
  );
  const [isLiking, setIsLiking] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const stats = post.stats ?? DEFAULT_STATS;
  const commentCount = stats.commentCount ?? 0;
  const shareCount = stats.shareCount ?? 0;

  const canEdit = post.viewer?.canEdit ??
    (viewerProfileId ? post.author_detail.id === viewerProfileId : false);
  const authorName = formatName(post.author_detail);
  const isArticle = post.type === 'article';
  const snippet = isArticle ? snippetFromTiptap(post.article_content) : '';
  const text = isArticle ? snippet : post.text || '';
  const title = isArticle ? post.article_title || 'Untitled article' : undefined;
  const linkHref = `/posts/${post.id}`;
  const media = useMemo(() => getPrimaryMedia(post), [post]);

  useEffect(() => {
    setLiked(post.viewer?.liked ?? false);
    setLikeCount(post.stats?.likeCount ?? DEFAULT_STATS.likeCount);
  }, [post.id, post.viewer?.liked, post.stats?.likeCount]);

  useEffect(() => {
    if (!toastMessage) {
      return;
    }
    const timer = window.setTimeout(() => {
      setToastMessage('');
    }, 2000);

    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const handleLike = async () => {
    if (isLiking) {
      return;
    }
    const previousLiked = liked;
    const previousCount = likeCount;
    const nextLiked = !previousLiked;
    const nextCount = Math.max(0, previousCount + (nextLiked ? 1 : -1));

    setLiked(nextLiked);
    setLikeCount(nextCount);
    setIsLiking(true);

    try {
      await togglePostLike(post.id, nextLiked);
    } catch (error) {
      setLiked(previousLiked);
      setLikeCount(previousCount);
    } finally {
      setIsLiking(false);
    }
  };

  const handleComment = () => {
    router.push(`${linkHref}#comments`);
  };

  const handleShare = async () => {
    const shareUrl =
      typeof window === 'undefined'
        ? ''
        : `${window.location.origin}${linkHref}`;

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
      setToastMessage('Link copied');
    } catch (error) {
      setToastMessage('Unable to copy link');
    }
  };

  return (
    <Card className="relative rounded-xl border border-slate-200/80 bg-white shadow-sm">
      {toastMessage ? (
        <div
          className="absolute right-4 top-3 rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold text-white"
          role="status"
          aria-live="polite"
        >
          {toastMessage}
        </div>
      ) : null}
      <div className="space-y-3 p-4">
        <PostHeader
          authorName={authorName}
          authorUsername={post.author_detail.user.username}
          avatarUrl={post.author_detail.profile_picture_url}
          createdAt={post.created_at}
          visibility={post.visibility}
          canEdit={canEdit}
        />
        <PostText
          title={title}
          text={text}
          linkHref={isArticle ? linkHref : undefined}
          showReadMore={isArticle}
        />
        {media ? (
          <PostMedia
            media={media}
            alt={title || post.text || 'Post image'}
          />
        ) : null}
        <div className="border-t border-border pt-2">
          <PostStats
            likeCount={likeCount}
            commentCount={commentCount}
            shareCount={shareCount}
          />
        </div>
        <div className="border-t border-border pt-2">
          <PostActions
            liked={liked}
            onLike={handleLike}
            onComment={handleComment}
            onShare={handleShare}
            likeDisabled={isLiking}
          />
        </div>
      </div>
    </Card>
  );
}
