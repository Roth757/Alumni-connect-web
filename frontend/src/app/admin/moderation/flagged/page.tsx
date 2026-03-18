'use client';

import Link from 'next/link';
import { useState } from 'react';
import { isAxiosError } from 'axios';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminPageShell } from '@/components/admin/admin-page-shell';
import { formatDateTime, formatUserName } from '@/components/admin/admin-utils';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SectionCard } from '@/components/ui/section-card';
import {
  getFlaggedContentQueue,
  resolveFlaggedContent,
  type ModerationQueueItem,
} from '@/lib/admin-api';

const SOURCE_OPTIONS = [
  { value: '', label: 'All flagged content' },
  { value: 'post_report', label: 'Post reports' },
  { value: 'message_report', label: 'Message reports' },
] as const;

export default function FlaggedContentQueuePage() {
  const queryClient = useQueryClient();
  const [source, setSource] = useState<'' | 'post_report' | 'message_report'>('');
  const [reasonByItem, setReasonByItem] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );

  const { data: items = [], isLoading, error } = useQuery({
    queryKey: ['admin', 'moderation', 'flagged', source],
    queryFn: () => getFlaggedContentQueue(source || undefined),
  });

  const resolveMutation = useMutation({
    mutationFn: ({
      item,
      action,
    }: {
      item: ModerationQueueItem;
      action: 'dismiss' | 'delete_post' | 'delete_message' | 'mark_action_taken';
    }) =>
      resolveFlaggedContent(item.id, action, reasonByItem[item.id] || ''),
    onSuccess: () => {
      setMessage({ type: 'success', text: 'Moderation action applied.' });
      queryClient.invalidateQueries({ queryKey: ['admin', 'moderation'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    },
    onError: (error) => {
      setMessage({ type: 'error', text: extractError(error, 'Unable to resolve flagged content.') });
    },
  });

  return (
    <AdminPageShell
      title="Flagged Content Review"
      subtitle="Review reported posts and messages, then dismiss or take moderation action."
      sideContent={
        <SectionCard title="Queue Breakdown">
          <p className="text-sm text-muted-foreground">
            Total open reports: {items.length}
          </p>
          <p className="text-sm text-muted-foreground">
            Post reports: {items.filter((item) => item.source === 'post_report').length}
          </p>
          <p className="text-sm text-muted-foreground">
            Message reports: {items.filter((item) => item.source === 'message_report').length}
          </p>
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
          <AlertBanner variant="error" title="Unable to load flagged queue">
            {extractError(error, 'Unable to fetch moderation queue.')}
          </AlertBanner>
        ) : null}

        <SectionCard title="Filters">
          <select
            className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm md:w-[280px]"
            value={source}
            onChange={(event) =>
              setSource(event.target.value as '' | 'post_report' | 'message_report')
            }
          >
            {SOURCE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </SectionCard>

        <SectionCard title="Open Flagged Items">
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading moderation queue...</p>
          ) : items.length === 0 ? (
            <p className="text-sm text-muted-foreground">No flagged content requires review.</p>
          ) : (
            <div className="space-y-3">
              {items.map((item) => (
                <article key={item.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-slate-900">
                        {item.source === 'post_report' ? 'Post report' : 'Message report'}
                      </p>
                      <p className="text-xs text-slate-500">Status: {item.status}</p>
                      <p className="text-xs text-slate-500">Reason: {item.reason_code || 'N/A'}</p>
                      <p className="text-xs text-slate-500">
                        Reporter: {formatUserName(item.reporter.user)}
                      </p>
                      <p className="text-xs text-slate-500">Created: {formatDateTime(item.created_at)}</p>
                      <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
                        {item.preview || 'No preview available'}
                      </p>
                    </div>
                    <Link href={`/admin/moderation/flagged/${item.id}`}>
                      <Button size="sm" variant="outline">
                        View Detail
                      </Button>
                    </Link>
                  </div>

                  <div className="mt-3 space-y-2">
                    <Input
                      value={reasonByItem[item.id] || ''}
                      onChange={(event) =>
                        setReasonByItem((prev) => ({ ...prev, [item.id]: event.target.value }))
                      }
                      placeholder="Moderation note (optional)"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => resolveMutation.mutate({ item, action: 'dismiss' })}
                        disabled={resolveMutation.isPending}
                      >
                        Dismiss
                      </Button>
                      {item.source === 'post_report' ? (
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => resolveMutation.mutate({ item, action: 'delete_post' })}
                          disabled={resolveMutation.isPending}
                        >
                          Delete Post
                        </Button>
                      ) : (
                        <>
                          <Button
                            size="sm"
                            onClick={() =>
                              resolveMutation.mutate({ item, action: 'mark_action_taken' })
                            }
                            disabled={resolveMutation.isPending}
                          >
                            Mark Action Taken
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() =>
                              resolveMutation.mutate({ item, action: 'delete_message' })
                            }
                            disabled={resolveMutation.isPending}
                          >
                            Delete Message
                          </Button>
                        </>
                      )}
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
