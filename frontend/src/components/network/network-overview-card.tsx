import { AlertTriangle, BarChart3 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { NetworkEmptyState } from '@/components/network/network-empty-state';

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
  isLoading: boolean;
};

function Stat({ label, value, isLoading }: StatProps) {
  return (
    <div className="rounded-lg border border-[#E5E7EB] bg-white p-4">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      {isLoading ? (
        <div className="mt-2 h-7 w-14 animate-pulse rounded bg-slate-100" />
      ) : (
        <p className="mt-2 text-2xl font-semibold text-slate-900">{value}</p>
      )}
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
    <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
      <CardHeader className="pb-3">
        <CardTitle className="text-[18px] font-semibold text-slate-900">
          Network overview
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        {errorMessage ? (
          <NetworkEmptyState
            title={errorMessage}
            description="Try again to load your network summary."
            icon={<AlertTriangle className="h-4 w-4" />}
            actionLabel={onRetry ? 'Retry' : undefined}
            onAction={onRetry}
          />
        ) : (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <Stat
                label="Invites sent"
                value={invitesSentCount}
                isLoading={isLoading}
              />
              <Stat
                label="Connections"
                value={connectionsCount}
                isLoading={isLoading}
              />
              <Stat label="Following" value={followingCount} isLoading={isLoading} />
            </div>
            <div className="rounded-lg border border-[#E5E7EB] bg-slate-50 p-3">
              <p className="flex items-center gap-2 text-xs text-slate-500">
                <BarChart3 className="h-4 w-4 text-slate-400" />
                Keep profile details current to improve recommendation quality.
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
