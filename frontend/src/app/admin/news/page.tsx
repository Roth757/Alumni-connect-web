'use client';

import Link from 'next/link';
import { useState } from 'react';
import { isAxiosError } from 'axios';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminPageShell } from '@/components/admin/admin-page-shell';
import { formatDateTime } from '@/components/admin/admin-utils';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SectionCard } from '@/components/ui/section-card';
import { deleteAdminNews, getAdminNews, publishAdminNews } from '@/lib/admin-api';

export default function NewsManagementPage() {
  const queryClient = useQueryClient();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );

  const { data: posts = [], isLoading, error } = useQuery({
    queryKey: ['admin', 'news', { query, statusFilter }],
    queryFn: () => getAdminNews({ q: query || undefined, status: statusFilter || undefined }),
  });

  const publishMutation = useMutation({
    mutationFn: (id: number) => publishAdminNews(id),
    onSuccess: () => {
      setMessage({ type: 'success', text: 'News post published.' });
      queryClient.invalidateQueries({ queryKey: ['admin', 'news'] });
    },
    onError: (error) => {
      setMessage({ type: 'error', text: extractError(error, 'Unable to publish news post.') });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteAdminNews(id),
    onSuccess: () => {
      setMessage({ type: 'success', text: 'News post deleted.' });
      queryClient.invalidateQueries({ queryKey: ['admin', 'news'] });
    },
    onError: (error) => {
      setMessage({ type: 'error', text: extractError(error, 'Unable to delete news post.') });
    },
  });

  return (
    <AdminPageShell
      title="News Management"
      subtitle="Create, edit, publish, and delete news content for the alumni platform."
      actions={
        <Link href="/admin/news/new">
          <Button>Create News Post</Button>
        </Link>
      }
      sideContent={
        <SectionCard title="News Status">
          <p className="text-sm text-muted-foreground">Loaded posts: {posts.length}</p>
        </SectionCard>
      }
    >
      <div className="space-y-4">
        {message ? (
          <AlertBanner variant={message.type === 'error' ? 'error' : 'success'}>
            {message.text}
          </AlertBanner>
        ) : null}

        {error ? (
          <AlertBanner variant="error" title="Unable to load news posts">
            {extractError(error, 'Unable to fetch news posts.')}
          </AlertBanner>
        ) : null}

        <SectionCard title="Filters">
          <div className="grid gap-3 md:grid-cols-[1fr_220px]">
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search title or body"
            />
            <select
              className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="">All statuses</option>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
          </div>
        </SectionCard>

        <SectionCard title="News Posts">
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading news posts...</p>
          ) : posts.length === 0 ? (
            <p className="text-sm text-muted-foreground">No news posts found for current filters.</p>
          ) : (
            <div className="space-y-3">
              {posts.map((post) => (
                <article key={post.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">{post.title}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        Status: {post.status} | Style: {post.posting_style}
                      </p>
                      <p className="text-xs text-slate-500">
                        Updated: {formatDateTime(post.updated_at)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Link href={`/admin/news/${post.id}/edit`}>
                        <Button size="sm" variant="outline">
                          Edit
                        </Button>
                      </Link>
                      {post.status !== 'published' ? (
                        <Button
                          size="sm"
                          onClick={() => publishMutation.mutate(post.id)}
                          disabled={publishMutation.isPending}
                        >
                          Publish
                        </Button>
                      ) : null}
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => deleteMutation.mutate(post.id)}
                        disabled={deleteMutation.isPending}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </AdminPageShell>
  );
}

function extractError(error: unknown, fallback: string) {
  if (isAxiosError(error)) {
    return error.response?.data?.detail || error.response?.data?.error || fallback;
  }
  return fallback;
}
