import Image from 'next/image';
import { MoreHorizontal } from 'lucide-react';
import { NewsComment, NewsPost, formatName } from '@/lib/feed';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CommentSection } from '@/components/feed/comment-section';
import { PostMediaGrid } from '@/components/feed/post-media-grid';
import { ProfileLink } from '@/components/profile/profile-link';
import { getAvatarSrc } from '@/lib/identity';

type NewsCardProps = {
  post: NewsPost;
  comments: NewsComment[];
  isExpanded: boolean;
  commentDraft: string;
  isTogglingLike: number | null;
  isSubmittingComment: number | null;
  onToggleComments: (_postId: number) => void;
  onLikeToggle: (_post: NewsPost) => void;
  onDraftChange: (_postId: number, _value: string) => void;
  onSubmitComment: (_postId: number) => void;
};

export function NewsCard({
  post,
  comments,
  isExpanded,
  commentDraft,
  isTogglingLike,
  isSubmittingComment,
  onToggleComments,
  onLikeToggle,
  onDraftChange,
  onSubmitComment,
}: NewsCardProps) {
  const media = (
    post.media ??
    post.image_urls ??
    (post.image_url ? [post.image_url] : [])
  ).filter(Boolean) as string[];

  return (
    <Card>
      <CardHeader className="space-y-3 pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <ProfileLink
              username={post.author_detail.user.username}
              className="relative h-12 w-12 overflow-hidden rounded-full border border-border bg-muted"
              title={formatName(post.author_detail)}
            >
              <Image
                src={getAvatarSrc(
                  post.author_detail.profile_picture_url,
                  post.author_detail.avatar_version
                )}
                alt={formatName(post.author_detail)}
                fill
                sizes="48px"
                className="object-cover"
              />
            </ProfileLink>
            <div>
              <ProfileLink
                username={post.author_detail.user.username}
                className="text-base text-foreground"
                title={formatName(post.author_detail)}
              >
                <CardTitle>{formatName(post.author_detail)}</CardTitle>
              </ProfileLink>
              <p className="text-xs text-muted-foreground">
                {new Date(post.published_at || post.created_at).toLocaleString()}
              </p>
            </div>
          </div>
          <Button variant="ghost" size="icon" className="text-muted-foreground">
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700">
            News
          </span>
          <h3 className="text-lg font-semibold text-foreground">{post.title}</h3>
        </div>
        <p className="text-sm text-muted-foreground">{post.body}</p>
      </CardHeader>
      <CardContent className="space-y-4">
        <PostMediaGrid media={media} />
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          <span>{post.like_count} likes</span>
          <span>{post.comment_count} comments</span>
        </div>

        {isExpanded ? (
          <CommentSection
            comments={comments}
            draft={commentDraft}
            isSubmitting={isSubmittingComment === post.id}
            onDraftChange={(value) => onDraftChange(post.id, value)}
            onSubmit={() => onSubmitComment(post.id)}
          />
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onLikeToggle(post)}
            disabled={isTogglingLike === post.id}
          >
            {post.is_liked ? 'Liked' : 'Like'}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onToggleComments(post.id)}
          >
            {isExpanded ? 'Hide comments' : 'Comment'}
          </Button>
          <Button variant="ghost" size="sm">
            Share
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
