'use client';

import { useMemo, useState } from 'react';
import { isAxiosError } from 'axios';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminPageShell } from '@/components/admin/admin-page-shell';
import { formatDateTime } from '@/components/admin/admin-utils';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SectionCard } from '@/components/ui/section-card';
import { assignModerator, getModerators, revokeModerator } from '@/lib/admin-api';

export default function RoleAssignmentPage() {
  const queryClient = useQueryClient();
  const [candidateId, setCandidateId] = useState('');
  const [notes, setNotes] = useState('');
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );

  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'roles', 'moderators'],
    queryFn: getModerators,
  });

  const assignmentMutation = useMutation({
    mutationFn: ({ profileId, notes }: { profileId: number; notes: string }) =>
      assignModerator(profileId, notes),
    onSuccess: () => {
      setMessage({ type: 'success', text: 'Moderator assigned.' });
      setCandidateId('');
      setNotes('');
      queryClient.invalidateQueries({ queryKey: ['admin', 'roles'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
    onError: (error) => {
      setMessage({ type: 'error', text: extractError(error, 'Unable to assign moderator.') });
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (profileId: number) => revokeModerator(profileId),
    onSuccess: () => {
      setMessage({ type: 'success', text: 'Moderator revoked.' });
      queryClient.invalidateQueries({ queryKey: ['admin', 'roles'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
    onError: (error) => {
      setMessage({ type: 'error', text: extractError(error, 'Unable to revoke moderator.') });
    },
  });

  const availableCandidates = useMemo(
    () => data?.candidates || [],
    [data?.candidates]
  );

  return (
    <AdminPageShell
      title="Role Assignment"
      subtitle="Assign users as content moderators and manage active moderation assignments."
      requireAdmin
      sideContent={
        <SectionCard title="Role Controls">
          <p className="text-sm text-muted-foreground">
            Active moderator assignments: {data?.assignments.filter((item) => item.is_active).length || 0}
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
          <AlertBanner variant="error" title="Unable to load role assignments">
            {extractError(error, 'Unable to fetch moderator assignments.')}
          </AlertBanner>
        ) : null}

        <SectionCard title="Assign Content Moderator">
          <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
            <select
              value={candidateId}
              onChange={(event) => setCandidateId(event.target.value)}
              className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
            >
              <option value="">Select candidate</option>
              {availableCandidates.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {`${candidate.user.first_name} ${candidate.user.last_name}`.trim() ||
                    candidate.user.username}{' '}
                  (@{candidate.user.username}) - {candidate.role}
                </option>
              ))}
            </select>
            <Input
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Assignment note"
            />
            <Button
              disabled={!candidateId || assignmentMutation.isPending}
              onClick={() =>
                assignmentMutation.mutate({ profileId: Number(candidateId), notes })
              }
            >
              Assign
            </Button>
          </div>
        </SectionCard>

        <SectionCard title="Current Assignments">
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading assignments...</p>
          ) : (data?.assignments || []).length === 0 ? (
            <p className="text-sm text-muted-foreground">No moderator assignments yet.</p>
          ) : (
            <div className="space-y-3">
              {data?.assignments.map((assignment) => (
                <div key={assignment.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {`${assignment.moderator_detail.user.first_name} ${assignment.moderator_detail.user.last_name}`.trim() ||
                          assignment.moderator_detail.user.username}
                      </p>
                      <p className="text-xs text-slate-500">
                        @{assignment.moderator_detail.user.username}
                      </p>
                      <p className="mt-2 text-xs text-slate-500">
                        Assigned: {formatDateTime(assignment.assigned_at)}
                      </p>
                      <p className="text-xs text-slate-500">
                        Status: {assignment.is_active ? 'Active' : 'Inactive'}
                      </p>
                      {assignment.notes ? (
                        <p className="mt-1 text-xs text-slate-600">Note: {assignment.notes}</p>
                      ) : null}
                    </div>
                    <Button
                      variant={assignment.is_active ? 'destructive' : 'outline'}
                      onClick={() => revokeMutation.mutate(assignment.moderator)}
                      disabled={!assignment.is_active || revokeMutation.isPending}
                    >
                      Revoke
                    </Button>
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
