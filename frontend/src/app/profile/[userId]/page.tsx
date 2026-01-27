'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { AppShell } from '@/components/layout/app-shell';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { AlertBanner } from '@/components/ui/alert-banner';
import { SkeletonLoader } from '@/components/ui/skeleton-loader';
import { getUserIdentityById, type UserIdentity } from '@/lib/identity';

export default function ProfileIdPage() {
  const params = useParams();
  const router = useRouter();
  const profileId = Number(params?.userId);
  const [identity, setIdentity] = useState<UserIdentity | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const loadProfile = async () => {
      if (Number.isNaN(profileId)) {
        setErrorMessage('Invalid profile id.');
        return;
      }
      try {
        const response = await getUserIdentityById(profileId);
        setIdentity(response);
        if (response.username) {
          router.replace(`/u/${encodeURIComponent(response.username)}`);
        }
      } catch {
        setErrorMessage('Profile not found.');
      }
    };

    loadProfile();
  }, [profileId, router]);

  if (!identity && !errorMessage) {
    return (
      <AppShell title="Profile">
        <DashboardLayout>
          <SkeletonLoader rows={3} />
        </DashboardLayout>
      </AppShell>
    );
  }

  if (errorMessage) {
    return (
      <AppShell title="Profile">
        <DashboardLayout>
          <AlertBanner variant="error" title="Profile">
            {errorMessage}
          </AlertBanner>
        </DashboardLayout>
      </AppShell>
    );
  }

  return (
    <AppShell title="Profile">
      <DashboardLayout>
        <AlertBanner variant="info" title={identity?.displayName || 'Profile'}>
          Redirecting to profile.
        </AlertBanner>
      </DashboardLayout>
    </AppShell>
  );
}
