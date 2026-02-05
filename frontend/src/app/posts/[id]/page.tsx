'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { useParams, useRouter } from 'next/navigation';
import { useEditor, EditorContent, type JSONContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import LinkExtension from '@tiptap/extension-link';
import { AppShell } from '@/components/layout/app-shell';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { PageHeader } from '@/components/ui/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { AlertBanner } from '@/components/ui/alert-banner';
import { PostMediaGrid } from '@/components/feed/post-media-grid';
import { extractTextFromTiptap } from '@/lib/article';
import { ProfileLink } from '@/components/profile/profile-link';
import { getAvatarSrc } from '@/lib/identity';
import {
  deletePost,
  fetchPostDetail,
  fetchProfileMe,
  formatName,
  updatePost,
  type Profile,
  type SocialPost,
} from '@/lib/feed';

function ArticleContent({ content }: { content: JSONContent }) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2] } }),
      Underline,
      LinkExtension.configure({ openOnClick: true, protocols: ['http', 'https'] }),
    ],
    content,
    editable: false,
  });

  return (
    <div className="rounded-xl border border-border bg-background px-4 py-4 text-sm">
      <EditorContent editor={editor} className="tiptap" />
    </div>
  );
}

export default function PostDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = Number(params?.id);
  const [post, setPost] = useState<SocialPost | null>(null);
  const [viewer, setViewer] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState('');
  const [editVisibility, setEditVisibility] = useState<
    'public' | 'alumni' | 'private'
  >('alumni');
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const isAuthor = useMemo(
    () => viewer?.id && post?.author_detail?.id === viewer.id,
    [viewer, post]
  );

  useEffect(() => {
    const loadData = async () => {
      if (Number.isNaN(id)) {
        setErrorMessage('Invalid post id.');
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      try {
        const [postResult, profileResult] = await Promise.all([
          fetchPostDetail(id),
          fetchProfileMe(),
        ]);
        setPost(postResult);
        if (profileResult.profile?.id) {
          setViewer({
            id: profileResult.profile.id,
            user: {
              id: profileResult.user?.id ?? 0,
              username: profileResult.user?.username || 'alumni',
              first_name: profileResult.user?.first_name || '',
              last_name: profileResult.user?.last_name || '',
            },
            current_occupation: profileResult.profile.current_occupation || undefined,
            profile_picture_url:
              profileResult.profile.profile_picture_url || undefined,
            avatar_version: profileResult.profile.avatar_version ?? null,
          });
        }
        setEditText(postResult.text || '');
        setEditVisibility(postResult.visibility);
      } catch (error) {
        setErrorMessage('Unable to load this post.');
      } finally {
        setIsLoading(false);
      }
    };
    loadData();
  }, [id]);

  const handleSave = async () => {
    if (!post) {
      return;
    }
    setIsSaving(true);
    try {
      const updated = await updatePost(post.id, {
        text: editText,
        visibility: editVisibility,
      });
      setPost(updated);
      setIsEditing(false);
    } catch (error) {
      setErrorMessage('Unable to update the post.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!post) {
      return;
    }
    setIsDeleting(true);
    try {
      await deletePost(post.id);
      router.push('/home');
    } catch (error) {
      setErrorMessage('Unable to delete the post.');
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading) {
    return (
      <AppShell title="Post">
        <DashboardLayout>
          <div className="space-y-4">
            <div className="h-10 w-full rounded-xl bg-muted" />
            <div className="h-64 w-full rounded-xl bg-muted" />
          </div>
        </DashboardLayout>
      </AppShell>
    );
  }

  if (!post) {
    return (
      <AppShell title="Post">
        <DashboardLayout>
          <AlertBanner variant="error" title="Post">
            {errorMessage || 'Post not found.'}
          </AlertBanner>
        </DashboardLayout>
      </AppShell>
    );
  }

  const timestamp = new Date(post.created_at).toLocaleString();

  return (
    <AppShell title="Post">
      <DashboardLayout>
        <PageHeader
          title={post.type === 'article' ? post.article_title || 'Article' : 'Post'}
          subtitle={`Shared on ${timestamp}`}
          actions={
            isAuthor ? (
              post.type === 'article' ? (
                <div className="flex items-center gap-2">
                  <Button
                    variant="destructive"
                    onClick={handleDelete}
                    disabled={isDeleting}
                  >
                    {isDeleting ? 'Deleting...' : 'Delete'}
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    onClick={() => setIsEditing((prev) => !prev)}
                  >
                    {isEditing ? 'Cancel' : 'Edit'}
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={handleDelete}
                    disabled={isDeleting}
                  >
                    {isDeleting ? 'Deleting...' : 'Delete'}
                  </Button>
                </div>
              )
            ) : null
          }
        />

        {errorMessage ? (
          <AlertBanner variant="error" title="Post">
            {errorMessage}
          </AlertBanner>
        ) : null}

        <Card>
          <CardContent className="space-y-4 p-6">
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

            {post.type === 'article' ? (
              <div className="space-y-4">
                {post.cover_image_url ? (
                  <div className="relative aspect-[16/9] overflow-hidden rounded-xl bg-muted">
                    <Image
                      src={post.cover_image_url}
                      alt={post.article_title || 'Article cover'}
                      fill
                      sizes="(max-width: 768px) 100vw, 720px"
                      className="object-cover"
                    />
                  </div>
                ) : null}
                {post.article_content ? (
                  <ArticleContent content={post.article_content as JSONContent} />
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {extractTextFromTiptap(post.article_content) || 'No content yet.'}
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {isEditing ? (
                  <div className="space-y-3">
                    <textarea
                      value={editText}
                      onChange={(event) => setEditText(event.target.value)}
                      className="min-h-[140px] w-full rounded-xl border border-border bg-background px-4 py-3 text-sm"
                      maxLength={3000}
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={editVisibility}
                        onChange={(event) =>
                          setEditVisibility(
                            event.target.value as typeof editVisibility
                          )
                        }
                        className="h-10 rounded-xl border border-border bg-background px-3 text-sm"
                      >
                        <option value="public">Public</option>
                        <option value="alumni">Alumni</option>
                        <option value="private">Private</option>
                      </select>
                      <Button onClick={handleSave} disabled={isSaving}>
                        {isSaving ? 'Saving...' : 'Save'}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-foreground">{post.text}</p>
                )}
                {post.media && post.media.length > 0 ? (
                  <PostMediaGrid media={post.media} />
                ) : null}
              </div>
            )}
          </CardContent>
        </Card>
      </DashboardLayout>
    </AppShell>
  );
}
