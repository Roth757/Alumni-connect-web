import { useMemo } from 'react';
import { AlertTriangle, Inbox } from 'lucide-react';
import { ProfileLink } from '@/components/profile/profile-link';
import { NetworkAvatar } from '@/components/network/network-avatar';
import { NetworkEmptyState } from '@/components/network/network-empty-state';
import { type RequestListItem } from '@/components/network/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type RequestListMode = 'incoming' | 'outgoing';

type RequestListCardProps = {
  title: string;
  mode: RequestListMode;
  items: RequestListItem[];
  isLoading: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  onAccept?: (_requestId: number) => void;
  onDecline?: (_requestId: number) => void;
  onCancel?: (_requestId: number) => void;
  pendingRequestIds?: Record<number, boolean>;
  emptyTitle: string;
  emptyDescription: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  maxItems?: number;
  actions?: React.ReactNode;
  searchQuery?: string;
};

function RequestAction({
  mode,
  requestId,
  disabled,
  onAccept,
  onDecline,
  onCancel,
}: {
  mode: RequestListMode;
  requestId: number;
  disabled: boolean;
  onAccept?: (_id: number) => void;
  onDecline?: (_id: number) => void;
  onCancel?: (_id: number) => void;
}) {
  if (mode === 'incoming') {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          className="h-9 rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900"
          disabled={disabled}
          onClick={() => onAccept?.(requestId)}
        >
          Accept
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-9 rounded-full border-[#E5E7EB] px-4 text-slate-700 hover:bg-slate-50"
          disabled={disabled}
          onClick={() => onDecline?.(requestId)}
        >
          Decline
        </Button>
      </div>
    );
  }

  return (
    <Button
      type="button"
      variant="outline"
      className="h-9 rounded-full border-[#E5E7EB] px-4 text-slate-700 hover:bg-slate-50"
      disabled={disabled}
      onClick={() => onCancel?.(requestId)}
    >
      Cancel request
    </Button>
  );
}

export function RequestListCard({
  title,
  mode,
  items,
  isLoading,
  errorMessage,
  onRetry,
  onAccept,
  onDecline,
  onCancel,
  pendingRequestIds = {},
  emptyTitle,
  emptyDescription,
  emptyActionLabel,
  onEmptyAction,
  maxItems,
  actions,
  searchQuery = '',
}: RequestListCardProps) {
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleItems = useMemo(() => {
    const next = maxItems ? items.slice(0, maxItems) : items;
    if (!normalizedQuery) return next;
    return next.filter((item) => {
      const haystack = `${item.name} ${item.subtitle}`.toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [items, maxItems, normalizedQuery]);

  return (
    <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-3">
          <CardTitle className="text-[18px] font-semibold text-slate-900">
            {title}
          </CardTitle>
          {actions ? <div className="shrink-0">{actions}</div> : null}
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={`${title}-loading-${index}`}
                className="h-20 animate-pulse rounded-lg border border-[#E5E7EB] bg-slate-100"
              />
            ))}
          </div>
        ) : errorMessage ? (
          <NetworkEmptyState
            title={errorMessage}
            description="Try again to load this request list."
            icon={<AlertTriangle className="h-4 w-4" />}
            actionLabel={onRetry ? 'Retry' : undefined}
            onAction={onRetry}
          />
        ) : visibleItems.length === 0 ? (
          <NetworkEmptyState
            title={emptyTitle}
            description={emptyDescription}
            icon={<Inbox className="h-4 w-4" />}
            actionLabel={emptyActionLabel}
            onAction={onEmptyAction}
          />
        ) : (
          <ul className="space-y-3">
            {visibleItems.map((item) => (
              <li
                key={item.requestId}
                className="flex flex-col gap-3 rounded-lg border border-[#E5E7EB] p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <NetworkAvatar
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
                    {item.message ? (
                      <p className="mt-1 line-clamp-2 text-sm text-slate-600">
                        &ldquo;{item.message}&rdquo;
                      </p>
                    ) : null}
                  </div>
                </div>
                <div className="sm:shrink-0">
                  <RequestAction
                    mode={mode}
                    requestId={item.requestId}
                    disabled={Boolean(pendingRequestIds[item.requestId])}
                    onAccept={onAccept}
                    onDecline={onDecline}
                    onCancel={onCancel}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
