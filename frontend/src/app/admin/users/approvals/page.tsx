'use client';

import { useState } from 'react';
import { isAxiosError } from 'axios';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminPageShell } from '@/components/admin/admin-page-shell';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SectionCard } from '@/components/ui/section-card';
import {
  approveRegistration,
  getRegistrationQueue,
  rejectRegistration,
} from '@/lib/admin-api';

export default function RegistrationApprovalsPage() {
  const queryClient = useQueryClient();
  const [notesById, setNotesById] = useState<Record<number, string>>({});
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );

  const { data: pendingUsers = [], isLoading, error } = useQuery({
    queryKey: ['admin', 'registrations', 'pending'],
    queryFn: getRegistrationQueue,
  });

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ['admin', 'registrations'] });

  const approveMutation = useMutation({
    mutationFn: ({ id, notes }: { id: number; notes: string }) => approveRegistration(id, notes),
    onSuccess: () => {
      setMessage({ type: 'success', text: 'Registration approved.' });
      refresh();
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    },
    onError: (error) => {
      setMessage({ type: 'error', text: extractError(error, 'Unable to approve registration.') });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, notes }: { id: number; notes: string }) => rejectRegistration(id, notes),
    onSuccess: () => {
      setMessage({ type: 'success', text: 'Registration rejected.' });
      refresh();
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    },
    onError: (error) => {
      setMessage({ type: 'error', text: extractError(error, 'Unable to reject registration.') });
    },
  });

  return (
    <AdminPageShell
      title="Alumni Registration Approval Queue"
      subtitle="Review pending alumni registrations and approve or reject with documented notes."
      requireAdmin
      sideContent={
        <SectionCard title="Queue Count">
          <p className="text-sm text-muted-foreground">Pending approvals: {pendingUsers.length}</p>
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
          <AlertBanner variant="error" title="Unable to load approvals">
            {extractError(error, 'Unable to fetch pending registrations.')}
          </AlertBanner>
        ) : null}

        <SectionCard>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading approval queue...</p>
          ) : pendingUsers.length === 0 ? (
            <p className="text-sm text-muted-foreground">No pending registration requests.</p>
          ) : (
            <div className="space-y-3">
              {pendingUsers.map((user) => (
                <div key={user.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {`${user.first_name} ${user.last_name}`.trim() || user.username}
                      </p>
                      <p className="text-xs text-slate-500">@{user.username}</p>
                      <div className="mt-2 flex flex-wrap gap-2 text-xs">
                        <span className="rounded-full bg-slate-100 px-2 py-1">Role: {user.role}</span>
                        <span className="rounded-full bg-slate-100 px-2 py-1">
                          Program: {user.program || 'N/A'}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-1">
                          Graduation: {user.graduation_year || 'N/A'}
                        </span>
                      </div>
                    </div>
                    <div className="w-full lg:w-[440px]">
                      <Input
                        value={notesById[user.id] || ''}
                        onChange={(event) =>
                          setNotesById((prev) => ({ ...prev, [user.id]: event.target.value }))
                        }
                        placeholder="Review note (optional)"
                      />
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Button
                          onClick={() =>
                            approveMutation.mutate({ id: user.id, notes: notesById[user.id] || '' })
                          }
                          disabled={approveMutation.isPending || rejectMutation.isPending}
                        >
                          Approve
                        </Button>
                        <Button
                          variant="destructive"
                          onClick={() =>
                            rejectMutation.mutate({ id: user.id, notes: notesById[user.id] || '' })
                          }
                          disabled={approveMutation.isPending || rejectMutation.isPending}
                        >
                          Reject
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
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
