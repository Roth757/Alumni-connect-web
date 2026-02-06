'use client';

import { useEffect, useState } from 'react';
import { AlertBanner } from '@/components/ui/alert-banner';
import { fetchProfileMe } from '@/lib/feed';

export function ApprovalBanner() {
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true;

    const loadStatus = async () => {
      try {
        const response = await fetchProfileMe();
        if (!isActive) {
          return;
        }
        const nextStatus = response.profile?.approval_status || null;
        setStatus(nextStatus);
      } catch (error) {
        // Ignore approval lookup errors.
      }
    };

    loadStatus();

    return () => {
      isActive = false;
    };
  }, []);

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
