'use client';

import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Inbox,
  MessageSquareMore,
  PenSquare,
  SendHorizontal,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  directoryActionRowClassName,
  directoryCompactRowClassName,
  directoryPanelClassName,
} from '@/components/directory/directory-styles';
import { cn } from '@/lib/utils';

type DirectoryRightPanelCardsProps = {
  isRequestsLoading: boolean;
  incomingPendingCount: number;
  outgoingPendingCount: number;
};

type SummaryRowProps = {
  icon: typeof Inbox;
  label: string;
  value: string;
  helper: string;
};

type ActionRowProps = {
  href: string;
  icon: typeof PenSquare;
  label: string;
  helper: string;
};

function SummaryRow({ icon: Icon, label, value, helper }: SummaryRowProps) {
  return (
    <div className={directoryCompactRowClassName}>
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-slate-500">
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900">{label}</p>
          <p className="text-xs text-slate-500">{helper}</p>
        </div>
      </div>
      <span className="text-sm font-semibold text-slate-900">{value}</span>
    </div>
  );
}

function ActionRow({ href, icon: Icon, label, helper }: ActionRowProps) {
  return (
    <Link href={href} className={directoryActionRowClassName}>
      <span className="flex min-w-0 items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-500">
          <Icon className="h-4 w-4" />
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-slate-900">
            {label}
          </span>
          <span className="block truncate text-xs text-slate-500">
            {helper}
          </span>
        </span>
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

const formatCount = (isLoading: boolean, count: number) =>
  isLoading ? '...' : String(count);

export function DirectoryRightPanelCards({
  isRequestsLoading,
  incomingPendingCount,
  outgoingPendingCount,
}: DirectoryRightPanelCardsProps) {
  return (
    <div className="space-y-4">
      <Card className={directoryPanelClassName}>
        <CardHeader className="px-5 pb-3 pt-5">
          <CardTitle className="text-lg font-semibold tracking-tight text-slate-950">
            Request summary
          </CardTitle>
          <p className="text-sm leading-6 text-slate-500">
            Review the queues that need follow-up without leaving the directory.
          </p>
        </CardHeader>
        <CardContent className="space-y-2 px-5 pb-5 pt-0">
          <SummaryRow
            icon={Inbox}
            label="Incoming requests"
            value={formatCount(isRequestsLoading, incomingPendingCount)}
            helper="Requests waiting for your decision."
          />
          <SummaryRow
            icon={SendHorizontal}
            label="Outgoing requests"
            value={formatCount(isRequestsLoading, outgoingPendingCount)}
            helper="Requests you have already sent."
          />
          <Link
            href="/network?tab=requests"
            className={cn(
              directoryActionRowClassName,
              'border-primary-100 bg-primary-50/60 hover:bg-primary-50'
            )}
          >
            <span>
              <span className="block text-sm font-semibold text-slate-900">
                Manage requests
              </span>
              <span className="block text-xs text-slate-500">
                Open the full request queue in Network.
              </span>
            </span>
            <span className="flex items-center gap-1 text-sm font-semibold text-primary-800">
              Open
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </Link>
        </CardContent>
      </Card>

      <Card className={directoryPanelClassName}>
        <CardHeader className="px-5 pb-3 pt-5">
          <CardTitle className="text-lg font-semibold tracking-tight text-slate-950">
            Quick actions
          </CardTitle>
          <p className="text-sm leading-6 text-slate-500">
            Small shortcuts that support discovery and follow-up.
          </p>
        </CardHeader>
        <CardContent className="space-y-2 px-5 pb-5 pt-0">
          <ActionRow
            href="/me"
            icon={PenSquare}
            label="Edit my profile"
            helper="Improve how classmates discover you."
          />
          <ActionRow
            href="/messaging"
            icon={MessageSquareMore}
            label="Open messaging"
            helper="Continue conversations after requests are accepted."
          />
          <ActionRow
            href="/network"
            icon={Inbox}
            label="View full network"
            helper="See all requests and active connections."
          />
        </CardContent>
      </Card>

      <details className={cn(directoryPanelClassName, 'overflow-hidden')}>
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 [&::-webkit-details-marker]:hidden">
          <div>
            <p className="text-base font-semibold text-slate-950">
              Networking help
            </p>
            <p className="text-sm text-slate-500">
              Compact search and outreach tips for the directory.
            </p>
          </div>
          <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
        </summary>
        <div className="border-t border-slate-200/80 px-5 pb-5 pt-4">
          <ul className="space-y-2.5 text-sm leading-6 text-slate-600">
            <li>Pair program and graduation year to narrow large cohorts.</li>
            <li>Review profile details before sending a request.</li>
            <li>Keep your own profile updated so classmates can find you.</li>
          </ul>
        </div>
      </details>
    </div>
  );
}
