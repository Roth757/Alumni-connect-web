'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { isAxiosError } from 'axios';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminPageShell } from '@/components/admin/admin-page-shell';
import { formatDateTime, formatUserName } from '@/components/admin/admin-utils';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SectionCard } from '@/components/ui/section-card';
import { getFlaggedContentDetail, resolveFlaggedContent } from '@/lib/admin-api';

export default function FlaggedContentDetailPage() {
  const params = useParams<{ id: string }>();
  const itemId = params?.id || '';
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );

  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'moderation', 'flagged', itemId, 'detail'],
    queryFn: () => getFlaggedContentDetail(itemId),
    enabled: Boolean(itemId),
  });

  const resolveMutation = useMutation({
    mutationFn: (
      action: 'dismiss' | 'delete_post' | 'delete_message' | 'mark_action_taken'
    ) => resolveFlaggedContent(itemId, action, reason),
    onSuccess: () => {
      setMessage({ type: 'success', text: 'Moderation action applied.' });
      queryClient.invalidateQueries({ queryKey: ['admin', 'moderation'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    },
    onError: (error) => {
      setMessage({ type: 'error', text: extractError(error, 'Unable to resolve moderation item.') });
    },
  });

  return (
    <AdminPageShell
      title="Flagged Content Detail"
      subtitle="Inspect report context before taking moderation action."
      sideContent={
        <SectionCard title="Navigation">
          <Link href="/admin/moderation/flagged" className="text-sm text-primary-700 underline">
            Back to flagged queue
          </Link>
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
          <AlertBanner variant="error" title="Unable to load moderation detail">
            {extractError(error, 'Unable to fetch flagged content detail.')}
          </AlertBanner>
        ) : null}

        <SectionCard>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading flagged content detail...</p>
          ) : !data ? (
            <p className="text-sm text-muted-foreground">Moderation item not found.</p>
          ) : (
            <div className="space-y-4">
              <div>
                <p className="text-xs uppercase tracking-wide text-slate-500">Report Type</p>
                <p className="text-sm font-semibold text-slate-900">
                  {data.source === 'post_report' ? 'Post report' : 'Message report'}
                </p>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <MetaRow label="Status" value={data.status} />
                <MetaRow label="Reason" value={data.reason_code || 'N/A'} />
                <MetaRow label="Reporter" value={formatUserName(data.reporter?.user)} />
                <MetaRow label="Created" value={formatDateTime(data.created_at)} />
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs uppercase tracking-wide text-slate-500">Content Preview</p>
                <p className="mt-2 text-sm text-slate-800">{data.preview || 'No preview available'}</p>
              </div>

              <div>
                <Input
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Moderation note"
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    onClick={() => resolveMutation.mutate('dismiss')}
                    disabled={resolveMutation.isPending}
                  >
                    Dismiss
                  </Button>
                  {data.source === 'post_report' ? (
                    <Button
                      variant="destructive"
                      onClick={() => resolveMutation.mutate('delete_post')}
                      disabled={resolveMutation.isPending}
                    >
                      Delete Post
                    </Button>
                  ) : (
                    <>
                      <Button
                        onClick={() => resolveMutation.mutate('mark_action_taken')}
                        disabled={resolveMutation.isPending}
                      >
                        Mark Action Taken
                      </Button>
                      <Button
                        variant="destructive"
                        onClick={() => resolveMutation.mutate('delete_message')}
                        disabled={resolveMutation.isPending}
                      >
                        Delete Message
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
        </SectionCard>
      </div>
    </AdminPageShell>
  );
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="text-sm text-slate-900">{value}</p>
    </div>
  );
}

function extractError(error: unknown, fallback: string) {
  if (isAxiosError(error)) {
    return error.response?.data?.detail || error.response?.data?.error || fallback;
  }
  return fallback;
}
