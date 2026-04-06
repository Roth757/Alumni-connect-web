import Image from 'next/image';
import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';
import { PostMediaGrid } from '@/components/feed/post-media-grid';
import { snippetFromTiptap } from '@/lib/article';
import { formatName, type SocialPost } from '@/lib/feed';
import { ProfileLink } from '@/components/profile/profile-link';
import { getAvatarSrc } from '@/lib/identity';
import { normalizeImageSrc } from '@/lib/image-src';

type SocialPostCardProps = {
  post: SocialPost;
};

export function SocialPostCard({ post }: SocialPostCardProps) {
  const timestamp = new Date(post.created_at).toLocaleString();
  const isArticle = post.type === 'article';
  const snippet = isArticle ? snippetFromTiptap(post.article_content) : '';

  return (
    <Card>
      <CardContent className="space-y-4 p-4">
        <div className="flex items-center gap-3">
          <ProfileLink
            username={post.author_detail.user.username}
            className="h-12 w-12 overflow-hidden rounded-full border border-border bg-card"
            title={formatName(post.author_detail)}
          >
            <Image
              src={getAvatarSrc(
                post.author_detail.profile_picture_url,
                post.author_detail.avatar_version
              )}
              alt={formatName(post.author_detail)}
              width={48}
              height={48}
              className="h-full w-full object-cover"
            />
          </ProfileLink>
          <div>
            <ProfileLink
              username={post.author_detail.user.username}
              className="text-sm font-semibold text-foreground"
              title={formatName(post.author_detail)}
            >
              {formatName(post.author_detail)}
            </ProfileLink>
            <p className="text-xs text-muted-foreground">{timestamp}</p>
          </div>
        </div>

        {isArticle ? (
          <div className="space-y-3">
            <Link href={`/posts/${post.id}`} className="space-y-2">
              <h3 className="text-lg font-semibold text-foreground">
                {post.article_title || 'Untitled article'}
              </h3>
              {post.cover_image_url ? (
                <div className="relative aspect-[16/9] overflow-hidden rounded-lg bg-muted">
                  <Image
                    src={normalizeImageSrc(post.cover_image_url)}
                    alt={post.article_title || 'Article cover'}
                    fill
                    sizes="(max-width: 768px) 100vw, 520px"
                    className="object-cover"
                  />
                </div>
              ) : null}
              {snippet ? (
                <p className="text-sm text-muted-foreground">{snippet}</p>
              ) : null}
            </Link>
            <Link
              href={`/posts/${post.id}`}
              className="inline-flex text-sm font-semibold text-primary-600"
            >
              Read more
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {post.text ? (
              <p className="text-sm text-foreground">{post.text}</p>
            ) : null}
            {post.media && post.media.length > 0 ? (
              <PostMediaGrid media={post.media} />
            ) : null}
            <Link
              href={`/posts/${post.id}`}
              className="inline-flex text-sm font-semibold text-primary-600"
            >
              View post
            </Link>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
