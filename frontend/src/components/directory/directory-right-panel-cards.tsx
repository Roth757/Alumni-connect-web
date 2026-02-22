'use client';

import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type DirectoryRightPanelCardsProps = {
  isProfilesLoading: boolean;
  isRequestsLoading: boolean;
  profilesCount: number;
  connectedCount: number;
  incomingPendingCount: number;
  outgoingPendingCount: number;
};

export function DirectoryRightPanelCards({
  isProfilesLoading,
  isRequestsLoading,
  profilesCount,
  connectedCount,
  incomingPendingCount,
  outgoingPendingCount,
}: DirectoryRightPanelCardsProps) {
  return (
    <div className="space-y-4">
      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-base font-semibold text-slate-900">
              Directory stats
            </CardTitle>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
              {isProfilesLoading ? '...' : profilesCount}
            </span>
          </div>
        </CardHeader>
        <CardContent className="space-y-2 pt-0 text-sm text-slate-600">
          <p>
            {isProfilesLoading ? 'Loading directory...' : `${profilesCount} profiles listed`}
          </p>
          <p>{isRequestsLoading ? 'Loading requests...' : `${connectedCount} connected`}</p>
        </CardContent>
      </Card>

      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">
            Request summary
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pt-0 text-sm text-slate-600">
          <p>{incomingPendingCount} incoming pending</p>
          <p>{outgoingPendingCount} outgoing pending</p>
          <div className="pt-1">
            <Link
              href="/network?tab=requests"
              className="text-sm font-medium text-primary-700 hover:underline"
            >
              Manage all requests
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
