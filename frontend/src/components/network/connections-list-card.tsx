import { useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, MessageCircle, Users } from 'lucide-react';
import { ProfileLink } from '@/components/profile/profile-link';
import { NetworkAvatar } from '@/components/network/network-avatar';
import { NetworkEmptyState } from '@/components/network/network-empty-state';
import { type ConnectionListItem } from '@/components/network/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type SortMode = 'recent' | 'name';

type ConnectionsListCardProps = {
  items: ConnectionListItem[];
  isLoading: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  searchQuery?: string;
  onEmptyAction?: () => void;
};

const formatConnectedLabel = (value?: string) => {
  if (!value) return 'Connected recently';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return 'Connected recently';
  return `Connected ${parsed.toLocaleDateString()}`;
};

export function ConnectionsListCard({
  items,
  isLoading,
  errorMessage,
  onRetry,
  searchQuery = '',
  onEmptyAction,
}: ConnectionsListCardProps) {
  const [sortMode, setSortMode] = useState<SortMode>('recent');
  const normalizedSearch = searchQuery.trim().toLowerCase();

  const visibleItems = useMemo(() => {
    const filtered = items.filter((item) => {
      if (!normalizedSearch) return true;
      return item.name.toLowerCase().includes(normalizedSearch);
    });

    return [...filtered].sort((left, right) => {
      if (sortMode === 'name') {
        return left.name.localeCompare(right.name);
      }

      const rightTimestamp = right.connectedAt
        ? new Date(right.connectedAt).getTime()
        : 0;
      const leftTimestamp = left.connectedAt
        ? new Date(left.connectedAt).getTime()
        : 0;

      if (rightTimestamp !== leftTimestamp) {
        return rightTimestamp - leftTimestamp;
      }

      return left.name.localeCompare(right.name);
    });
  }, [items, normalizedSearch, sortMode]);

  return (
    <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle className="text-[18px] font-semibold text-slate-900">
            Connected alumni
          </CardTitle>
          <label className="flex items-center gap-2 text-sm text-slate-500">
            <span>Sort</span>
            <select
              value={sortMode}
              onChange={(event) => setSortMode(event.target.value as SortMode)}
              className="h-9 rounded-full border border-[#E5E7EB] bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500"
              aria-label="Sort connections"
            >
              <option value="recent">Recent</option>
              <option value="name">Name AZ</option>
            </select>
          </label>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={`connection-loading-${index}`}
                className="h-20 animate-pulse rounded-lg border border-[#E5E7EB] bg-slate-100"
              />
            ))}
          </div>
        ) : errorMessage ? (
          <NetworkEmptyState
            title={errorMessage}
            description="Try again to load your accepted connections."
            icon={<AlertTriangle className="h-4 w-4" />}
            actionLabel={onRetry ? 'Retry' : undefined}
            onAction={onRetry}
          />
        ) : visibleItems.length === 0 ? (
          <NetworkEmptyState
            title="No connections found"
            description={
              normalizedSearch
                ? 'No connected alumni match your search.'
                : 'Start connecting to build your alumni network.'
            }
            icon={<Users className="h-4 w-4" />}
            actionLabel={onEmptyAction ? 'Browse directory' : undefined}
            onAction={onEmptyAction}
          />
        ) : (
          <ul className="space-y-3">
            {visibleItems.map((item) => (
              <li
                key={item.connectionId}
                className="flex flex-col gap-3 rounded-lg border border-[#E5E7EB] p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <NetworkAvatar
                    size="sm"
                    name={item.name}
                    avatarUrl={item.avatarUrl}
                    avatarVersion={item.avatarVersion}
                  />
                  <div className="min-w-0">
                    <ProfileLink
                      username={item.username}
                      className="block truncate text-sm font-semibold text-slate-900"
                      title={item.name}
                    >
                      {item.name}
                    </ProfileLink>
                    <p className="truncate text-sm text-slate-500">{item.subtitle}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {formatConnectedLabel(item.connectedAt)}
                    </p>
                  </div>
                </div>
                <Link href="/messaging" className="sm:shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-9 rounded-full border-[#E5E7EB] px-4 text-slate-700 hover:bg-slate-50"
                  >
                    <MessageCircle className="mr-2 h-4 w-4" />
                    Send message
                  </Button>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
