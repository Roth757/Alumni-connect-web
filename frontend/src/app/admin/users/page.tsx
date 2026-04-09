'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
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
  getAdminUsers,
  suspendAdminUser,
  unsuspendAdminUser,
  updateAdminUser,
  type AdminUser,
} from '@/lib/admin-api';
import { useProfileMe } from '@/lib/hooks/use-profile-me';

const ROLE_OPTIONS = [
  { value: 'student', label: 'Student' },
  { value: 'alumni', label: 'Alumni' },
  { value: 'staff', label: 'Faculty/Staff' },
  { value: 'moderator', label: 'Content Moderator' },
  { value: 'admin', label: 'Admin' },
];

export default function AdminUsersPage() {
  const queryClient = useQueryClient();
  const { data: profileMe } = useProfileMe();
  const currentProfileId = profileMe?.profile?.id || null;

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );
  const [dialogState, setDialogState] = useState<{
    action: 'suspend' | 'unsuspend' | 'delete';
    user: AdminUser;
  } | null>(null);

  const { data: users = [], isLoading, error } = useQuery({
    queryKey: ['admin', 'users', { search, roleFilter, statusFilter }],
    queryFn: () =>
      getAdminUsers({
        q: search || undefined,
        role: roleFilter || undefined,
        state: statusFilter || undefined,
      }),
  });

  const refreshUsers = () =>
    queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });

  const updateMutation = useMutation({
    mutationFn: ({ userId, role }: { userId: number; role: string }) =>
      updateAdminUser(userId, { role }),
    onSuccess: () => {
      setMessage({ type: 'success', text: 'User role updated.' });
      refreshUsers();
    },
    onError: (error) => {
      setMessage({ type: 'error', text: extractError(error, 'Unable to update role.') });
    },
  });

  const suspendMutation = useMutation({
    mutationFn: ({ userId, reason }: { userId: number; reason: string }) =>
      suspendAdminUser(userId, reason),
    onSuccess: () => {
      setMessage({ type: 'success', text: 'User suspended.' });
      refreshUsers();
    },
    onError: (error) => {
      setMessage({ type: 'error', text: extractError(error, 'Unable to suspend user.') });
    },
  });

  const unsuspendMutation = useMutation({
    mutationFn: (userId: number) => unsuspendAdminUser(userId),
    onSuccess: () => {
      setMessage({ type: 'success', text: 'User reactivated.' });
      refreshUsers();
    },
    onError: (error) => {
      setMessage({ type: 'error', text: extractError(error, 'Unable to reactivate user.') });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (userId: number) => deleteAdminUser(userId),
    onSuccess: () => {
      setMessage({ type: 'success', text: 'User permanently deleted.' });
      refreshUsers();
    },
    onError: (error) => {
      setMessage({
        type: 'error',
        text: extractError(error, 'Unable to permanently delete user.'),
      });
    },
  });

  const usersCount = useMemo(() => users.length, [users]);

  const handleConfirmAction = async () => {
    if (!dialogState) return;
    const target = dialogState.user;

    if (dialogState.action === 'suspend') {
      await suspendMutation.mutateAsync({ userId: target.id, reason: 'Suspended from admin panel' });
    }
    if (dialogState.action === 'unsuspend') {
      await unsuspendMutation.mutateAsync(target.id);
    }
    if (dialogState.action === 'delete') {
      await deleteMutation.mutateAsync(target.id);
    }

    setDialogState(null);
  };

  return (
    <AdminPageShell
      title="User Management"
      subtitle="View all users, assign roles, suspend accounts, and permanently remove accounts when necessary."
      requireAdmin
      sideContent={
        <SectionCard title="User Totals">
          <p className="text-sm text-muted-foreground">Loaded users: {usersCount}</p>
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
          <AlertBanner variant="error" title="Unable to load users">
            {extractError(error, 'Unable to fetch user list.')}
          </AlertBanner>
        ) : null}

        <SectionCard title="Filters">
          <div className="grid gap-3 md:grid-cols-3">
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search username, name, email, program"
            />
            <select
              className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value)}
            >
              <option value="">All roles</option>
              {ROLE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <select
              className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="">All account states</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
            </select>
          </div>
        </SectionCard>

        <SectionCard title="Users">
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading users...</p>
          ) : users.length === 0 ? (
            <p className="text-sm text-muted-foreground">No users found for the selected filters.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
                    <th className="px-2 py-2">User</th>
                    <th className="px-2 py-2">Role</th>
                    <th className="px-2 py-2">Approval</th>
                    <th className="px-2 py-2">Account</th>
                    <th className="px-2 py-2">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => {
                    const isSelf = user.id === currentProfileId;
                    return (
                      <tr key={user.id} className="border-b border-slate-100 align-top">
                        <td className="px-2 py-3">
                          <p className="font-medium text-slate-900">
                            {`${user.first_name} ${user.last_name}`.trim() || user.username}
                          </p>
                          <p className="text-xs text-slate-500">@{user.username}</p>
                          <p className="text-xs text-slate-500">{user.email || 'No email'}</p>
                        </td>
                        <td className="px-2 py-3">
                          <select
                            className="h-9 rounded-lg border border-input bg-background px-2 text-sm"
                            value={user.role}
                            disabled={isSelf || updateMutation.isPending}
                            onChange={(event) =>
                              updateMutation.mutate({ userId: user.id, role: event.target.value })
                            }
                          >
                            {ROLE_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-2 py-3">
                          <span className="rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-700">
                            {user.approval_status}
                          </span>
                        </td>
                        <td className="px-2 py-3">
                          <span
                            className={`rounded-full px-2 py-1 text-xs ${
                              user.is_active
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {user.is_active ? 'Active' : 'Suspended'}
                          </span>
                          <p className="mt-2 text-xs text-slate-500">
                            Contact: {user.contact_email || 'N/A'}
                          </p>
                        </td>
                        <td className="px-2 py-3">
                          <div className="flex flex-wrap gap-2">
                            <Link href={`/admin/users/${user.id}`}>
                              <Button size="sm" variant="outline">
                                View
                              </Button>
                            </Link>
                            {user.is_active ? (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={isSelf}
                                onClick={() => setDialogState({ action: 'suspend', user })}
                              >
                                Suspend
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setDialogState({ action: 'unsuspend', user })}
                              >
                                Unsuspend
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="destructive"
                              disabled={isSelf}
                              onClick={() => setDialogState({ action: 'delete', user })}
                            >
                              Delete
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      </div>

      <ConfirmDialog
        open={Boolean(dialogState)}
        title={dialogState ? getDialogTitle(dialogState.action) : ''}
        description={
          dialogState
            ? getDialogDescription(dialogState.action, dialogState.user)
            : ''
        }
        confirmLabel={dialogState ? getDialogConfirmLabel(dialogState.action) : 'Confirm'}
        cancelLabel="Cancel"
        onCancel={() => setDialogState(null)}
        onConfirm={handleConfirmAction}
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

function capitalize(value: string) {
  if (!value) return value;
  return `${value[0].toUpperCase()}${value.slice(1)}`;
}

function getDialogTitle(action: 'suspend' | 'unsuspend' | 'delete') {
  if (action === 'delete') {
    return 'Permanently delete account';
  }
  return `${capitalize(action)} account`;
}

function getDialogConfirmLabel(action: 'suspend' | 'unsuspend' | 'delete') {
  if (action === 'delete') {
    return 'Delete permanently';
  }
  return capitalize(action);
}

function getDialogDescription(
  action: 'suspend' | 'unsuspend' | 'delete',
  user: AdminUser
) {
  const displayName = `${user.first_name} ${user.last_name}`.trim() || user.username;

  if (action === 'delete') {
    return `Permanently delete ${displayName}. This removes the user account and related records from the database.`;
  }

  return `Confirm ${action} for ${displayName}.`;
}
