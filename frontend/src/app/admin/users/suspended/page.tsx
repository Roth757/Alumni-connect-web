'use client';

import { isAxiosError } from 'axios';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminPageShell } from '@/components/admin/admin-page-shell';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { SectionCard } from '@/components/ui/section-card';
import { getSuspendedUsers, unsuspendAdminUser } from '@/lib/admin-api';

export default function SuspendedAccountsPage() {
  const queryClient = useQueryClient();

  const { data: users = [], isLoading, error } = useQuery({
    queryKey: ['admin', 'users', 'suspended'],
    queryFn: getSuspendedUsers,
  });

  const unsuspendMutation = useMutation({
    mutationFn: (profileId: number) => unsuspendAdminUser(profileId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    },
  });

  return (
    <AdminPageShell
      title="Suspended / Disabled Accounts"
      subtitle="Review suspended accounts and reactivate accounts when appropriate."
      requireAdmin
      sideContent={
        <SectionCard title="Suspension Totals">
          <p className="text-sm text-muted-foreground">Suspended users: {users.length}</p>
        </SectionCard>
      }
    >
      <SectionCard>
        {error ? (
          <AlertBanner variant="error" title="Unable to load suspended users">
            {extractError(error, 'Unable to fetch suspended user list.')}
          </AlertBanner>
        ) : isLoading ? (
          <p className="text-sm text-muted-foreground">Loading suspended accounts...</p>
        ) : users.length === 0 ? (
          <p className="text-sm text-muted-foreground">No suspended or disabled accounts found.</p>
        ) : (
          <div className="space-y-3">
            {users.map((user) => (
              <div key={user.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {`${user.first_name} ${user.last_name}`.trim() || user.username}
                    </p>
                    <p className="text-xs text-slate-500">@{user.username}</p>
                    <p className="text-xs text-slate-500">{user.email || 'No email'}</p>
                  </div>
                  <Button
                    variant="outline"
                    onClick={() => unsuspendMutation.mutate(user.id)}
                    disabled={unsuspendMutation.isPending}
                  >
                    Reactivate Account
                  </Button>
                </div>
              </div>
            ))}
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
