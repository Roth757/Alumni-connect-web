import { useMemo } from 'react';
import { AlertTriangle, Inbox } from 'lucide-react';
import { NetworkEmptyState } from '@/components/network/network-empty-state';
import { NetworkPersonRow } from '@/components/network/network-person-row';
import {
  NETWORK_BADGE_CLASS,
  NETWORK_META_PILL_CLASS,
  NETWORK_PANEL_CLASS,
  NETWORK_PRIMARY_BUTTON_CLASS,
  NETWORK_SECONDARY_BUTTON_CLASS,
} from '@/components/network/network-styles';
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
          className={NETWORK_PRIMARY_BUTTON_CLASS}
          disabled={disabled}
          onClick={() => onAccept?.(requestId)}
        >
          Accept
        </Button>
        <Button
          type="button"
          variant="outline"
          className={NETWORK_SECONDARY_BUTTON_CLASS}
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
      className={NETWORK_SECONDARY_BUTTON_CLASS}
      disabled={disabled}
      onClick={() => onCancel?.(requestId)}
    >
      Cancel request
    </Button>
  );
}

const formatRequestDate = (value?: string, mode?: RequestListMode) => {
  const fallback = mode === 'incoming' ? 'New invite' : 'Awaiting reply';
  if (!value) return fallback;

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return fallback;

  return `${mode === 'incoming' ? 'Received' : 'Sent'} ${parsed.toLocaleDateString(
    undefined,
    {
      month: 'short',
      day: 'numeric',
    }
  )}`;
};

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

  const isSearchFiltered = Boolean(normalizedQuery);

  return (
    <Card className={NETWORK_PANEL_CLASS}>
      <CardHeader className="border-b border-slate-200/70 pb-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <CardTitle className="truncate text-[18px] font-semibold text-slate-950">
              {title}
            </CardTitle>
            <span className={NETWORK_BADGE_CLASS}>{items.length}</span>
          </div>
          {actions ? <div className="shrink-0">{actions}</div> : null}
        </div>
      </CardHeader>
      <CardContent className="pt-5">
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={`${title}-loading-${index}`}
                className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-slate-100"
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
            title={
              isSearchFiltered ? 'No requests match your search' : emptyTitle
            }
            description={
              isSearchFiltered
                ? 'Try another alumni name or clear the search to view all requests.'
                : emptyDescription
            }
            icon={<Inbox className="h-4 w-4" />}
            actionLabel={!isSearchFiltered ? emptyActionLabel : undefined}
            onAction={!isSearchFiltered ? onEmptyAction : undefined}
          />
        ) : (
          <ul className="space-y-3">
            {visibleItems.map((item) => (
              <li key={item.requestId}>
                <NetworkPersonRow
                  name={item.name}
                  username={item.username}
                  subtitle={item.subtitle}
                  avatarUrl={item.avatarUrl}
                  avatarVersion={item.avatarVersion}
                  meta={
                    <span className={NETWORK_META_PILL_CLASS}>
                      {formatRequestDate(item.createdAt, mode)}
                    </span>
                  }
                  details={
                    item.message ? (
                      <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 text-sm leading-6 text-slate-600">
                        &ldquo;{item.message}&rdquo;
                      </div>
                    ) : (
                      <p className="text-xs leading-5 text-slate-500">
                        {mode === 'incoming'
                          ? 'Review this invite and respond from here.'
                          : 'This request stays pending until the alumni member replies.'}
                      </p>
                    )
                  }
                  trailing={
                    <RequestAction
                      mode={mode}
                      requestId={item.requestId}
                      disabled={Boolean(pendingRequestIds[item.requestId])}
                      onAccept={onAccept}
                      onDecline={onDecline}
                      onCancel={onCancel}
                    />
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
