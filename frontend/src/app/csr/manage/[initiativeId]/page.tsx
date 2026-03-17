'use client';

import { useParams, useRouter } from 'next/navigation';
import { AppShell } from '@/components/layout/app-shell';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { CsrInitiativeForm, type CsrInitiativeFormPayload } from '@/components/csr/csr-initiative-form';
import { AlertBanner } from '@/components/ui/alert-banner';
import { SkeletonLoader } from '@/components/ui/skeleton-loader';
import { updateCsrInitiative, useCsrInitiative, useInvalidateCsr } from '@/lib/hooks/use-api';
import { useProfileMe } from '@/lib/hooks/use-profile-me';

const isManagerRole = (role?: string | null) =>
  ['staff', 'admin', 'moderator'].includes(role || '');

export default function EditCsrInitiativePage() {
  const params = useParams<{ initiativeId: string }>();
  const router = useRouter();
  const invalidateCsr = useInvalidateCsr();
  const initiativeId = Number(params?.initiativeId || 0);

  const { data: profileMe } = useProfileMe();
  const canManage = isManagerRole(profileMe?.profile?.role);

  const { data: initiative, isLoading, error } = useCsrInitiative(
    initiativeId,
    Number.isFinite(initiativeId) && initiativeId > 0
  );

  const handleSubmit = async (payload: CsrInitiativeFormPayload) => {
    await updateCsrInitiative(initiativeId, payload);
    await invalidateCsr();
    router.push(`/csr/${initiativeId}`);
  };

  return (
    <AppShell title="Edit CSR initiative">
      <DashboardLayout>
        {!canManage ? (
          <AlertBanner variant="error" title="Access denied">
            Authorized personnel access is required to edit CSR initiatives.
          </AlertBanner>
        ) : isLoading ? (
          <SkeletonLoader rows={4} />
        ) : error || !initiative ? (
          <AlertBanner variant="error" title="Unable to load initiative">
            The requested initiative could not be loaded for editing.
          </AlertBanner>
        ) : (
          <CsrInitiativeForm
            mode="edit"
            initialValue={{
              title: initiative.title,
              description: initiative.description,
              objective: initiative.objective,
              category: initiative.category,
              funding_goal:
                initiative.funding_goal === null
                  ? null
                  : String(initiative.funding_goal),
              start_date: initiative.start_date,
              end_date: initiative.end_date,
              status: initiative.status,
              cover_image: initiative.cover_image,
              location: initiative.location,
              max_participants: initiative.max_participants,
            }}
            onSubmit={handleSubmit}
            onCancel={() => router.push(`/csr/${initiativeId}`)}
          />
        )}
      </DashboardLayout>
    </AppShell>
  );
}
