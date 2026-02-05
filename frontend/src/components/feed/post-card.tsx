'use client';

import { useMemo } from 'react';
import { Card } from '@/components/ui/card';
import { PostHeader } from '@/components/feed/post-header';
import { PostText } from '@/components/feed/post-text';
import { PostMedia, type PostMediaItem } from '@/components/feed/post-media';
import { PostActions } from '@/components/feed/post-actions';
import { snippetFromTiptap } from '@/lib/article';
import { formatName, type SocialPost } from '@/lib/feed';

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
  viewer?: {
    id?: number;
    name?: string;
    username?: string | null;
    avatarUrl?: string | null;
    avatarVersion?: number | string | null;
  } | null;
};

export function PostCard({ post, viewerProfileId, viewer }: PostCardProps) {
  const stats = post.stats ?? DEFAULT_STATS;

  const canEdit = post.viewer?.canEdit ??
    (viewerProfileId ? post.author_detail.id === viewerProfileId : false);
  const authorName = formatName(post.author_detail);
  const isArticle = post.type === 'article';
  const snippet = isArticle ? snippetFromTiptap(post.article_content) : '';
  const text = isArticle ? snippet : post.text || '';
  const title = isArticle ? post.article_title || 'Untitled article' : undefined;
  const linkHref = `/posts/${post.id}`;
  const media = useMemo(() => getPrimaryMedia(post), [post]);

  return (
    <Card className="relative rounded-xl border border-slate-200/80 bg-white shadow-sm">
      <div className="space-y-3 p-4">
        <PostHeader
          authorName={authorName}
          authorUsername={post.author_detail.user.username}
          avatarUrl={post.author_detail.profile_picture_url}
          avatarVersion={post.author_detail.avatar_version}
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
  );
}
