'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { isAxiosError } from 'axios';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminPageShell } from '@/components/admin/admin-page-shell';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { SectionCard } from '@/components/ui/section-card';
import {
  deleteAdminUser,
  getAdminUser,
  suspendAdminUser,
  unsuspendAdminUser,
  updateAdminUser,
} from '@/lib/admin-api';

export default function AdminUserDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const profileId = Number(params?.id || 0);
  const queryClient = useQueryClient();

  const [role, setRole] = useState('');
  const [approvalStatus, setApprovalStatus] = useState('');
  const [reason, setReason] = useState('');
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );

  const { data: user, isLoading, error } = useQuery({
    queryKey: ['admin', 'users', profileId, 'detail'],
    queryFn: () => getAdminUser(profileId),
    enabled: Number.isFinite(profileId) && profileId > 0,
  });

  useEffect(() => {
    if (!user) return;
    setRole(user.role);
    setApprovalStatus(user.approval_status);
  }, [user]);

  const updateMutation = useMutation({
    mutationFn: () => updateAdminUser(profileId, { role, approval_status: approvalStatus }),
    onSuccess: () => {
      setMessage({ type: 'success', text: 'User updated.' });
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
    onError: (error) => {
      setMessage({ type: 'error', text: extractError(error, 'Unable to update user.') });
    },
  });

  const suspendMutation = useMutation({
    mutationFn: () => suspendAdminUser(profileId, reason || 'Suspended from user detail page'),
    onSuccess: () => {
      setMessage({ type: 'success', text: 'User suspended.' });
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
    onError: (error) => {
      setMessage({ type: 'error', text: extractError(error, 'Unable to suspend user.') });
    },
  });

  const unsuspendMutation = useMutation({
    mutationFn: () => unsuspendAdminUser(profileId),
    onSuccess: () => {
      setMessage({ type: 'success', text: 'User reactivated.' });
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
    onError: (error) => {
      setMessage({ type: 'error', text: extractError(error, 'Unable to reactivate user.') });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteAdminUser(profileId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      router.push('/admin/users');
    },
    onError: (error) => {
      setMessage({
        type: 'error',
        text: extractError(error, 'Unable to permanently delete user.'),
      });
    },
  });

  const handleConfirmDelete = () => {
    deleteMutation.mutate();
  };

  return (
    <AdminPageShell
      title="User Detail / Review"
      subtitle="Review account details, role, approval status, and apply account-level actions."
      requireAdmin
    >
      <div className="space-y-4">
        {message ? (
          <AlertBanner variant={message.type === 'error' ? 'error' : 'success'}>
            {message.text}
          </AlertBanner>
        ) : null}

        {error ? (
          <AlertBanner variant="error" title="Unable to load user detail">
            {extractError(error, 'Unable to fetch user profile detail.')}
          </AlertBanner>
        ) : null}

        <SectionCard>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading user detail...</p>
          ) : !user ? (
            <p className="text-sm text-muted-foreground">User not found.</p>
          ) : (
            <div className="space-y-4">
              <div>
                <p className="text-lg font-semibold text-slate-900">
                  {`${user.first_name} ${user.last_name}`.trim() || user.username}
                </p>
                <p className="text-xs text-slate-500">@{user.username}</p>
                <p className="text-xs text-slate-500">{user.email || 'No email'}</p>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <label className="text-sm font-medium text-slate-700">Role</label>
                  <select
                    className="mt-1 h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                    value={role}
                    onChange={(event) => setRole(event.target.value)}
                  >
                    <option value="student">Student</option>
                    <option value="alumni">Alumni</option>
                    <option value="staff">Faculty/Staff</option>
                    <option value="moderator">Content Moderator</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium text-slate-700">Approval Status</label>
                  <select
                    className="mt-1 h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                    value={approvalStatus}
                    onChange={(event) => setApprovalStatus(event.target.value)}
                  >
                    <option value="pending">Pending</option>
                    <option value="approved">Approved</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>
              </div>

              <Button onClick={() => updateMutation.mutate()} disabled={updateMutation.isPending}>
                Save User Changes
              </Button>

              <div className="rounded-xl border border-rose-200 bg-rose-50 p-4">
                <p className="text-sm font-semibold text-rose-700">Danger Zone</p>
                <p className="mt-1 text-xs text-rose-600">
                  Use these actions carefully. Permanent deletion removes the user account and
                  related records from the database.
                </p>
                <Input
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Action reason"
                  className="mt-3"
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  {user.is_active ? (
                    <Button
                      variant="outline"
                      onClick={() => suspendMutation.mutate()}
                      disabled={suspendMutation.isPending}
                    >
                      Suspend Account
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      onClick={() => unsuspendMutation.mutate()}
                      disabled={unsuspendMutation.isPending}
                    >
                      Unsuspend Account
                    </Button>
                  )}
                  <Button
                    variant="destructive"
                    onClick={() => setIsDeleteDialogOpen(true)}
                    disabled={deleteMutation.isPending}
                  >
                    Delete Account Permanently
                  </Button>
                </div>
              </div>
            </div>
          )}
        </SectionCard>
      </div>

      <ConfirmDialog
        open={isDeleteDialogOpen}
        title="Permanently delete account"
        description={
          user
            ? `Permanently delete ${
                `${user.first_name} ${user.last_name}`.trim() || user.username
              }. This removes the user account and related records from the database.`
            : 'Permanently delete this account.'
        }
        confirmLabel={deleteMutation.isPending ? 'Deleting...' : 'Delete permanently'}
        cancelLabel="Cancel"
        onCancel={() => {
          if (!deleteMutation.isPending) {
            setIsDeleteDialogOpen(false);
          }
        }}
        onConfirm={handleConfirmDelete}
      />
    </AdminPageShell>
  );
}

function extractError(error: unknown, fallback: string) {
  if (isAxiosError(error)) {
    return error.response?.data?.detail || error.response?.data?.error || fallback;
  }
  return fallback;
}
