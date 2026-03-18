'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { isAxiosError } from 'axios';
import { useMutation, useQuery } from '@tanstack/react-query';
import { AdminPageShell } from '@/components/admin/admin-page-shell';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SectionCard } from '@/components/ui/section-card';
import { getAdminNewsItem, publishAdminNews, updateAdminNews } from '@/lib/admin-api';

export default function EditNewsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const newsId = Number(params?.id || 0);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [postingStyle, setPostingStyle] = useState<'news' | 'feed' | 'event'>('news');
  const [status, setStatus] = useState<'draft' | 'published' | 'archived'>('draft');
  const [error, setError] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'news', newsId, 'detail'],
    queryFn: () => getAdminNewsItem(newsId),
    enabled: Number.isFinite(newsId) && newsId > 0,
  });

  useEffect(() => {
    if (!data) return;
    setTitle(data.title || '');
    setBody(data.body || '');
    setPostingStyle(data.posting_style || 'news');
    setStatus(data.status || 'draft');
  }, [data]);

  const updateMutation = useMutation({
    mutationFn: () =>
      updateAdminNews(newsId, {
        title,
        body,
        posting_style: postingStyle,
        status,
      }),
    onSuccess: () => {
      router.push('/admin/news');
    },
    onError: (error) => {
      setError(extractError(error, 'Unable to update news post.'));
    },
  });

  const publishMutation = useMutation({
    mutationFn: () => publishAdminNews(newsId),
    onSuccess: () => {
      router.push('/admin/news');
    },
    onError: (error) => {
      setError(extractError(error, 'Unable to publish news post.'));
    },
  });

  return (
    <AdminPageShell
      title="Edit News Post"
      subtitle="Update existing news content and manage publication state."
      actions={
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => publishMutation.mutate()}
            disabled={publishMutation.isPending}
          >
            Publish
          </Button>
          <Button
            onClick={() => updateMutation.mutate()}
            disabled={!title.trim() || !body.trim() || updateMutation.isPending}
          >
            {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      }
    >
      <SectionCard>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading post...</p>
        ) : (
          <div className="space-y-4">
            {error ? <AlertBanner variant="error">{error}</AlertBanner> : null}
            <div>
              <label className="text-sm font-medium text-slate-700">Title</label>
              <Input value={title} onChange={(event) => setTitle(event.target.value)} />
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label className="text-sm font-medium text-slate-700">Posting Style</label>
                <select
                  className="mt-1 h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                  value={postingStyle}
                  onChange={(event) =>
                    setPostingStyle(event.target.value as 'news' | 'feed' | 'event')
                  }
                >
                  <option value="news">News</option>
                  <option value="feed">Feed</option>
                  <option value="event">Event-style Update</option>
                </select>
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700">Status</label>
                <select
                  className="mt-1 h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                  value={status}
                  onChange={(event) =>
                    setStatus(event.target.value as 'draft' | 'published' | 'archived')
                  }
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-slate-700">Body</label>
              <textarea
                className="mt-1 min-h-[220px] w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                value={body}
                onChange={(event) => setBody(event.target.value)}
                placeholder="Write the post content here..."
              />
            </div>
          </div>
        )}
      </SectionCard>
    </AdminPageShell>
  );
}

function extractError(error: unknown, fallback: string) {
  if (isAxiosError(error)) {
    return error.response?.data?.detail || error.response?.data?.error || fallback;
  }
  return fallback;
}
