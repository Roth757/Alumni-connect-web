'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { isAxiosError } from 'axios';
import { useMutation } from '@tanstack/react-query';
import { AdminPageShell } from '@/components/admin/admin-page-shell';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SectionCard } from '@/components/ui/section-card';
import { createAdminNews } from '@/lib/admin-api';

export default function CreateNewsPage() {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [postingStyle, setPostingStyle] = useState<'news' | 'feed' | 'event'>('news');
  const [status, setStatus] = useState<'draft' | 'published'>('draft');
  const [error, setError] = useState('');

  const createMutation = useMutation({
    mutationFn: () =>
      createAdminNews({
        title,
        body,
        posting_style: postingStyle,
        status,
      }),
    onSuccess: () => {
      router.push('/admin/news');
    },
    onError: (error) => {
      setError(extractError(error, 'Unable to create news post.'));
    },
  });

  return (
    <AdminPageShell
      title="Create News Post"
      subtitle="Compose and publish alumni news updates from the admin panel."
      actions={
        <Button
          onClick={() => createMutation.mutate()}
          disabled={!title.trim() || !body.trim() || createMutation.isPending}
        >
          {createMutation.isPending ? 'Saving...' : 'Save Post'}
        </Button>
      }
    >
      <SectionCard>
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
                  setStatus(event.target.value as 'draft' | 'published')
                }
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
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
