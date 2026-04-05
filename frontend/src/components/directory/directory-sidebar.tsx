'use client';

import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  Handshake,
  Inbox,
  MapPin,
  SendHorizontal,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  directoryBadgeClassName,
  directoryCompactRowClassName,
  directoryPanelClassName,
  directorySectionEyebrowClassName,
} from '@/components/directory/directory-styles';
import { getAvatarSrc } from '@/lib/identity';
import { cn } from '@/lib/utils';

type DirectorySidebarViewer = {
  name: string;
  username: string | null;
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

type DirectorySidebarPanelsProps = {
  pendingRequestsCount?: number | null;
  connectedCount?: number | null;
  requestedCount?: number | null;
};

type SummaryLinkProps = {
  href: string;
  label: string;
  icon: typeof Inbox;
  count?: number | null;
  helper: string;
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

function SummaryLink({
  href,
  label,
  icon: Icon,
  count,
  helper,
}: SummaryLinkProps) {
  return (
    <Link
      href={href}
      className={cn(
        directoryCompactRowClassName,
        'group bg-white transition-colors hover:bg-slate-50'
      )}
    >
      <span className="flex min-w-0 items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-500">
          <Icon className="h-4 w-4" />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-slate-900">
            {label}
          </span>
          <span className="block truncate text-xs text-slate-500">
            {helper}
          </span>
        </span>
      </span>
      <span className="flex items-center gap-2">
        <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700">
          {typeof count === 'number' ? count : '--'}
        </span>
        <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}

function DirectorySidebarProfileCard({
  viewer,
}: Pick<DirectorySidebarProps, 'viewer'>) {
  const viewerRole = toLabel(viewer.role);
  const viewerApproval = toLabel(viewer.approvalStatus);

  return (
    <Card className={directoryPanelClassName}>
      <CardContent className="p-5">
        <p className={directorySectionEyebrowClassName}>My profile</p>

        <div className="mt-3 flex items-start gap-3.5">
          <Image
            src={getAvatarSrc(viewer.avatarUrl, viewer.avatarVersion)}
            alt={`${viewer.name} profile`}
            width={48}
            height={48}
            className="h-12 w-12 shrink-0 rounded-full border border-slate-200 object-cover"
          />

          <div className="min-w-0 space-y-2">
            <div>
              <p className="truncate text-base font-semibold text-slate-950">
                {viewer.name}
              </p>
              {viewer.username ? (
                <p className="mt-1 text-sm font-medium text-slate-500">
                  @{viewer.username}
                </p>
              ) : null}
              <p className="mt-1 text-sm leading-6 text-slate-600">
                {viewer.headline}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {viewerRole ? (
                <span className={directoryBadgeClassName}>{viewerRole}</span>
              ) : null}
              {viewerApproval ? (
                <span
                  className={cn(
                    directoryBadgeClassName,
                    'border-emerald-200 bg-emerald-50 text-emerald-700'
                  )}
                >
                  {viewerApproval}
                </span>
              ) : null}
              {viewer.location ? (
                <span className={directoryBadgeClassName}>
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  {viewer.location}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-slate-200/80 pt-3">
          <p className="text-sm text-slate-500">
            Keep your profile current so alumni can find you with the same
            filters.
          </p>
          <Link
            href="/me"
            className="shrink-0 text-sm font-semibold text-primary-800 hover:text-primary-900 hover:underline"
          >
            Edit profile
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

export function DirectorySidebarPanels({
  pendingRequestsCount,
  connectedCount,
  requestedCount,
}: DirectorySidebarPanelsProps) {
  return (
    <Card className={directoryPanelClassName}>
      <CardHeader className="px-5 pb-3 pt-5">
        <CardTitle className="text-lg font-semibold tracking-tight text-slate-950">
          Connections overview
        </CardTitle>
        <p className="text-sm leading-6 text-slate-500">
          Keep request activity and active alumni relationships close to the
          directory.
        </p>
      </CardHeader>
      <CardContent className="space-y-2 px-5 pb-5 pt-0">
        <SummaryLink
          href="/network?tab=requests"
          label="Pending requests"
          helper="Requests waiting for your response."
          icon={Inbox}
          count={pendingRequestsCount}
        />
        <SummaryLink
          href="/network?tab=connections"
          label="Connected"
          helper="Accepted alumni connections."
          icon={Handshake}
          count={connectedCount}
        />
        <SummaryLink
          href="/network?tab=requests"
          label="Sent requests"
          helper="Requests awaiting a reply."
          icon={SendHorizontal}
          count={requestedCount}
        />
      </CardContent>
    </Card>
  );
}

export function DirectorySidebar({
  viewer,
  pendingRequestsCount,
  connectedCount,
  requestedCount,
}: DirectorySidebarProps) {
  return (
    <div className="flex flex-col gap-4">
      <div className="order-2 xl:order-1">
        <DirectorySidebarProfileCard viewer={viewer} />
      </div>
      <div className="order-1 xl:order-2">
        <DirectorySidebarPanels
          pendingRequestsCount={pendingRequestsCount}
          connectedCount={connectedCount}
          requestedCount={requestedCount}
        />
      </div>
    </div>
  );
}
