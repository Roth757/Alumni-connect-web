'use client';

import Image from 'next/image';
import Link from 'next/link';
import {
  CircleGauge,
  Handshake,
  Inbox,
  MessagesSquare,
  SendHorizonal,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getAvatarSrc } from '@/lib/identity';

type DirectorySidebarViewer = {
  name: string;
  role: string | null;
  approvalStatus: string | null;
  headline: string;
  location: string;
  avatarUrl: string | null;
  avatarVersion: number | null;
};

type DirectorySidebarProps = {
  viewer: DirectorySidebarViewer;
  pendingRequestsCount?: number | null;
  connectedCount?: number | null;
  requestedCount?: number | null;
};

const toLabel = (value?: string | null) => {
  if (!value) return '';
  return value
    .replaceAll('_', ' ')
    .split(' ')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
};

export function DirectorySidebar({
  viewer,
  pendingRequestsCount,
  connectedCount,
  requestedCount,
}: DirectorySidebarProps) {
  const viewerRole = toLabel(viewer.role);
  const viewerApproval = toLabel(viewer.approvalStatus);
  const viewerRoleLine = [viewerRole, viewerApproval].filter(Boolean).join(' | ');

  return (
    <div className="space-y-4">
      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardContent className="p-5">
          <div className="flex items-center gap-3">
            <Image
              src={getAvatarSrc(viewer.avatarUrl, viewer.avatarVersion)}
              alt={`${viewer.name} profile`}
              width={48}
              height={48}
              className="h-12 w-12 rounded-full border border-[#E5E7EB] object-cover"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">{viewer.name}</p>
              <p className="truncate text-xs text-slate-500">{viewer.headline}</p>
              {viewerRoleLine ? (
                <p className="truncate text-xs text-slate-500">{viewerRoleLine}</p>
              ) : null}
              {viewer.location ? (
                <p className="truncate text-xs text-slate-500">{viewer.location}</p>
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">
            Connections
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pt-0">
          <Link
            href="/network?tab=requests"
            className="flex items-center justify-between rounded-lg px-3 py-2 text-sm text-slate-700 transition-colors hover:bg-slate-100"
          >
            <span className="flex items-center gap-2">
              <Inbox className="h-4 w-4 text-slate-500" />
              Pending requests
            </span>
            {typeof pendingRequestsCount === 'number' ? (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                {pendingRequestsCount}
              </span>
            ) : null}
          </Link>

          <Link
            href="/network?tab=connections"
            className="flex items-center justify-between rounded-lg px-3 py-2 text-sm text-slate-700 transition-colors hover:bg-slate-100"
          >
            <span className="flex items-center gap-2">
              <Handshake className="h-4 w-4 text-slate-500" />
              Connected
            </span>
            {typeof connectedCount === 'number' ? (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                {connectedCount}
              </span>
            ) : null}
          </Link>

          <Link
            href="/network?tab=requests"
            className="flex items-center justify-between rounded-lg px-3 py-2 text-sm text-slate-700 transition-colors hover:bg-slate-100"
          >
            <span className="flex items-center gap-2">
              <SendHorizonal className="h-4 w-4 text-slate-500" />
              Requested
            </span>
            {typeof requestedCount === 'number' ? (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                {requestedCount}
              </span>
            ) : null}
          </Link>
        </CardContent>
      </Card>

      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">
            Networking tips
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pt-0 text-sm text-slate-600">
          <p>Use Program and Year together to narrow results faster.</p>
          <p>Check profile details before sending connection requests.</p>
          <p>Add your program and graduation year to improve matches.</p>
          <p>Follow up from Messaging after requests are accepted.</p>
          <p className="rounded-lg border border-[#E5E7EB] bg-slate-50 p-2 text-xs text-slate-500">
            Better profile details improve discovery quality across the directory.
          </p>
        </CardContent>
      </Card>

      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">
            Quick actions
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pt-0">
          <Link href="/me" className="block">
            <Button
              type="button"
              variant="outline"
              className="h-9 w-full justify-start rounded-full border-[#E5E7EB] px-4 text-slate-700 hover:bg-slate-100"
            >
              <CircleGauge className="mr-2 h-4 w-4" />
              Edit my profile
            </Button>
          </Link>
          <Link href="/messaging" className="block">
            <Button
              type="button"
              variant="outline"
              className="h-9 w-full justify-start rounded-full border-[#E5E7EB] px-4 text-slate-700 hover:bg-slate-100"
            >
              <MessagesSquare className="mr-2 h-4 w-4" />
              Messaging hub
            </Button>
          </Link>
          <Link href="/network" className="block">
            <Button
              type="button"
              variant="outline"
              className="h-9 w-full justify-start rounded-full border-[#E5E7EB] px-4 text-slate-700 hover:bg-slate-100"
            >
              <Handshake className="mr-2 h-4 w-4" />
              Open network
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
