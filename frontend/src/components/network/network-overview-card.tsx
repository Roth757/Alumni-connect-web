import {
  AlertTriangle,
  BarChart3,
  Handshake,
  SendHorizonal,
  Users,
} from 'lucide-react';
import { NetworkEmptyState } from '@/components/network/network-empty-state';
import {
  NETWORK_BADGE_CLASS,
  NETWORK_ICON_WRAP_CLASS,
  NETWORK_PANEL_CLASS,
} from '@/components/network/network-styles';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

type NetworkOverviewCardProps = {
  invitesSentCount: number;
  connectionsCount: number;
  followingCount: number;
  isLoading?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
};

type StatProps = {
  label: string;
  value: number;
  description: string;
  icon: React.ReactNode;
  isLoading: boolean;
  featured?: boolean;
};

function Stat({
  label,
  value,
  description,
  icon,
  isLoading,
  featured = false,
}: StatProps) {
  return (
    <div
      className={cn(
        'rounded-2xl border p-4 shadow-sm',
        featured
          ? 'border-primary-200 bg-primary-50/80 shadow-primary-100/40'
          : 'border-slate-200 bg-white shadow-slate-100/80'
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
            {label}
          </p>
          {isLoading ? (
            <div className="mt-3 h-8 w-16 animate-pulse rounded-lg bg-slate-100" />
          ) : (
            <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">
              {value}
            </p>
          )}
        </div>
        <span
          className={cn(
            NETWORK_ICON_WRAP_CLASS,
            featured ? 'border-primary-200 bg-white text-primary-700' : ''
          )}
        >
          {icon}
        </span>
      </div>
      <p className="mt-4 text-sm leading-6 text-slate-600">{description}</p>
    </div>
  );
}

export function NetworkOverviewCard({
  invitesSentCount,
  connectionsCount,
  followingCount,
  isLoading = false,
  errorMessage,
  onRetry,
}: NetworkOverviewCardProps) {
  return (
    <Card className={NETWORK_PANEL_CLASS}>
      <CardHeader className="border-b border-slate-200/70 pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="text-[18px] font-semibold text-slate-950">
              Network overview
            </CardTitle>
            <p className="mt-1 text-sm text-slate-500">
              A quick snapshot of your current alumni networking activity.
            </p>
          </div>
          <span className={NETWORK_BADGE_CLASS}>Live summary</span>
        </div>
      </CardHeader>
      <CardContent className="pt-5">
        {errorMessage ? (
          <NetworkEmptyState
            title={errorMessage}
            description="Try again to load your network summary."
            icon={<AlertTriangle className="h-4 w-4" />}
            actionLabel={onRetry ? 'Retry' : undefined}
            onAction={onRetry}
            align="left"
          />
        ) : (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Stat
                label="Invites sent"
                value={invitesSentCount}
                description="Requests you have sent and are still waiting to hear back on."
                icon={<SendHorizonal className="h-4 w-4" />}
                isLoading={isLoading}
              />
              <Stat
                label="Connections"
                value={connectionsCount}
                description="Accepted alumni connections currently active in your network."
                icon={<Handshake className="h-4 w-4" />}
                isLoading={isLoading}
                featured
              />
              <Stat
                label="Following"
                value={followingCount}
                description="People whose updates and alumni activity stay visible in your hub."
                icon={<Users className="h-4 w-4" />}
                isLoading={isLoading}
              />
            </div>

            <div className="rounded-2xl border border-primary-100 bg-primary-50/70 p-4">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-primary-100 bg-white text-primary-700">
                  <BarChart3 className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">
                    Improve recommendation quality
                  </p>
                  <p className="mt-1 text-sm leading-6 text-slate-600">
                    Keep your program, graduation year, and current occupation
                    up to date so the hub can surface stronger alumni matches.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
