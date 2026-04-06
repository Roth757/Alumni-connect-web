import { useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, MessageCircle, Users } from 'lucide-react';
import { NetworkEmptyState } from '@/components/network/network-empty-state';
import { NetworkPersonRow } from '@/components/network/network-person-row';
import {
  NETWORK_BADGE_CLASS,
  NETWORK_CONTROL_CLASS,
  NETWORK_META_PILL_CLASS,
  NETWORK_PANEL_CLASS,
  NETWORK_SECONDARY_BUTTON_CLASS,
} from '@/components/network/network-styles';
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
    <Card className={NETWORK_PANEL_CLASS}>
      <CardHeader className="border-b border-slate-200/70 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <CardTitle className="truncate text-[18px] font-semibold text-slate-950">
              Connected alumni
            </CardTitle>
            <span className={NETWORK_BADGE_CLASS}>{visibleItems.length}</span>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-500">
            <span>Sort</span>
            <select
              value={sortMode}
              onChange={(event) => setSortMode(event.target.value as SortMode)}
              className={NETWORK_CONTROL_CLASS}
              aria-label="Sort connections"
            >
              <option value="recent">Recent</option>
              <option value="name">Name AZ</option>
            </select>
          </label>
        </div>
      </CardHeader>
      <CardContent className="pt-5">
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={`connection-loading-${index}`}
                className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-slate-100"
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
            title={
              normalizedSearch
                ? 'No connections match your search'
                : 'No connections found'
            }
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
              <li key={item.connectionId}>
                <NetworkPersonRow
                  avatarSize="sm"
                  name={item.name}
                  username={item.username}
                  subtitle={item.subtitle}
                  avatarUrl={item.avatarUrl}
                  avatarVersion={item.avatarVersion}
                  meta={
                    <span className={NETWORK_META_PILL_CLASS}>
                      {formatConnectedLabel(item.connectedAt)}
                    </span>
                  }
                  details={
                    <p className="text-xs leading-5 text-slate-500">
                      Stay in touch through messaging and shared alumni
                      activity.
                    </p>
                  }
                  trailing={
                    <Link href="/messaging">
                      <Button
                        type="button"
                        variant="outline"
                        className={NETWORK_SECONDARY_BUTTON_CLASS}
                      >
                        <MessageCircle className="mr-2 h-4 w-4" />
                        Send message
                      </Button>
                    </Link>
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
