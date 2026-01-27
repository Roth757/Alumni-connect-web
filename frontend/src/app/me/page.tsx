'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/layout/app-shell';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { SkeletonLoader } from '@/components/ui/skeleton-loader';
import { fetchProfileMe } from '@/lib/feed';

export default function MeRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    const resolveMe = async () => {
      try {
        const response = await fetchProfileMe();
        const username = response.user?.username;
        if (username) {
          router.replace(`/u/${encodeURIComponent(username)}`);
          return;
        }
      } catch {
        // Fall through to settings.
      }
      router.replace('/settings');
    };

    resolveMe();
  }, [router]);

  return (
    <AppShell title="Profile">
      <DashboardLayout>
        <SkeletonLoader rows={3} />
      </DashboardLayout>
    </AppShell>
  );
}
