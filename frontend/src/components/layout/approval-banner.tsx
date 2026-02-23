'use client';

import { AlertBanner } from '@/components/ui/alert-banner';
import { useProfileMe } from '@/lib/hooks/use-profile-me';

export function ApprovalBanner() {
  const { data } = useProfileMe();
  const status = data?.profile?.approval_status ?? null;

  if (status !== 'pending') {
    return null;
  }

  return (
    <AlertBanner variant="warning" title="Account pending approval">
      Your account is awaiting verification by the alumni office. Some actions may
      be limited until approval is complete.
    </AlertBanner>
  );
}
