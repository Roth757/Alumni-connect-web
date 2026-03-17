'use client';

import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/layout/app-shell';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { CsrInitiativeForm, type CsrInitiativeFormPayload } from '@/components/csr/csr-initiative-form';
import { AlertBanner } from '@/components/ui/alert-banner';
import { createCsrInitiative, useInvalidateCsr } from '@/lib/hooks/use-api';
import { useProfileMe } from '@/lib/hooks/use-profile-me';

const isManagerRole = (role?: string | null) =>
  ['staff', 'admin', 'moderator'].includes(role || '');

export default function CreateCsrInitiativePage() {
  const router = useRouter();
  const invalidateCsr = useInvalidateCsr();
  const { data: profileMe } = useProfileMe();

  const canManage = isManagerRole(profileMe?.profile?.role);

  const handleSubmit = async (payload: CsrInitiativeFormPayload) => {
    const created = await createCsrInitiative(payload);
    await invalidateCsr();
    router.push(`/csr/${created.id}`);
  };

  return (
    <AppShell title="Create CSR initiative">
      <DashboardLayout>
        {!canManage ? (
          <AlertBanner variant="error" title="Access denied">
            Authorized personnel access is required to create CSR initiatives.
          </AlertBanner>
        ) : (
          <CsrInitiativeForm
            mode="create"
            onSubmit={handleSubmit}
            onCancel={() => router.push('/csr')}
          />
        )}
      </DashboardLayout>
    </AppShell>
  );
}
