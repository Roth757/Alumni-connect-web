import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Sparkles } from 'lucide-react';
import { NetworkEmptyState } from '@/components/network/network-empty-state';
import { NetworkPersonRow } from '@/components/network/network-person-row';
import {
  NETWORK_BADGE_CLASS,
  NETWORK_CONTROL_CLASS,
  NETWORK_META_PILL_CLASS,
  NETWORK_PANEL_CLASS,
  NETWORK_PRIMARY_BUTTON_CLASS,
  NETWORK_SECONDARY_BUTTON_CLASS,
} from '@/components/network/network-styles';
import { type DiscoverListItem } from '@/components/network/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 12;

type DiscoverListCardProps = {
  title?: string;
  items: DiscoverListItem[];
  isLoading: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  onConnect: (_profileId: number) => void;
  pendingConnectIds?: Record<number, boolean>;
  previewLimit?: number;
  actions?: React.ReactNode;
  onEmptyAction?: () => void;
  searchQuery?: string;
  showPagination?: boolean;
};

const asFilterOptions = (values: Array<string | number>) =>
  [
    ...new Set(values.map((value) => String(value).trim()).filter(Boolean)),
  ].sort((left, right) => left.localeCompare(right));

export function DiscoverListCard({
  title = 'People you may know',
  items,
  isLoading,
  errorMessage,
  onRetry,
  onConnect,
  pendingConnectIds = {},
  previewLimit,
  actions,
  onEmptyAction,
  searchQuery = '',
  showPagination = true,
}: DiscoverListCardProps) {
  const [facultyFilter, setFacultyFilter] = useState('all');
  const [batchFilter, setBatchFilter] = useState('all');
  const [majorFilter, setMajorFilter] = useState('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const normalizedSearch = searchQuery.trim().toLowerCase();

  const facultyOptions = useMemo(
    () => asFilterOptions(items.map((item) => item.faculty || '')),
    [items]
  );
  const batchOptions = useMemo(
    () => asFilterOptions(items.map((item) => item.batch || '')),
    [items]
  );
  const majorOptions = useMemo(
    () => asFilterOptions(items.map((item) => item.major || '')),
    [items]
  );

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (normalizedSearch) {
        const haystack = `${item.name} ${item.subtitle}`.toLowerCase();
        if (!haystack.includes(normalizedSearch)) return false;
      }
      if (
        facultyFilter !== 'all' &&
        String(item.faculty || '').trim() !== facultyFilter
      ) {
        return false;
      }
      if (
        batchFilter !== 'all' &&
        String(item.batch || '').trim() !== batchFilter
      ) {
        return false;
      }
      if (
        majorFilter !== 'all' &&
        String(item.major || '').trim() !== majorFilter
      ) {
        return false;
      }
      return true;
    });
  }, [items, normalizedSearch, facultyFilter, batchFilter, majorFilter]);

  useEffect(() => {
    if (!previewLimit) {
      setVisibleCount(PAGE_SIZE);
    }
  }, [previewLimit, normalizedSearch, facultyFilter, batchFilter, majorFilter]);

  const visibleItems = useMemo(() => {
    if (previewLimit) {
      return filteredItems.slice(0, previewLimit);
    }
    return filteredItems.slice(0, visibleCount);
  }, [filteredItems, previewLimit, visibleCount]);

  const hasMore =
    !previewLimit &&
    showPagination &&
    filteredItems.length > visibleItems.length;

  const hasFacultyFilters = facultyOptions.length > 1;
  const hasBatchFilters = batchOptions.length > 1;
  const hasMajorFilters = majorOptions.length > 1;
  const hasInternalFilters =
    facultyFilter !== 'all' || batchFilter !== 'all' || majorFilter !== 'all';
  const hasSearchFilter = normalizedSearch.length > 0;
  const hasActiveFilters = hasInternalFilters || hasSearchFilter;

  const resetFilters = () => {
    setFacultyFilter('all');
    setBatchFilter('all');
    setMajorFilter('all');
  };

  return (
    <Card className={NETWORK_PANEL_CLASS}>
      <CardHeader className="border-b border-slate-200/70 pb-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <CardTitle className="truncate text-[18px] font-semibold text-slate-950">
              {title}
            </CardTitle>
            <span className={NETWORK_BADGE_CLASS}>{filteredItems.length}</span>
          </div>
          {actions ? <div className="shrink-0">{actions}</div> : null}
        </div>
      </CardHeader>
      <CardContent className="pt-5">
        {(hasFacultyFilters || hasBatchFilters || hasMajorFilters) &&
        !isLoading ? (
          <div className="mb-5 rounded-2xl border border-slate-200/70 bg-slate-50/80 p-3.5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                Refine results
              </p>
              <div className="grid flex-1 gap-2 sm:grid-cols-3">
                {hasFacultyFilters ? (
                  <select
                    value={facultyFilter}
                    onChange={(event) => setFacultyFilter(event.target.value)}
                    className={NETWORK_CONTROL_CLASS}
                    aria-label="Filter by faculty"
                  >
                    <option value="all">All faculties</option>
                    {facultyOptions.map((faculty) => (
                      <option key={faculty} value={faculty}>
                        {faculty}
                      </option>
                    ))}
                  </select>
                ) : null}
                {hasBatchFilters ? (
                  <select
                    value={batchFilter}
                    onChange={(event) => setBatchFilter(event.target.value)}
                    className={NETWORK_CONTROL_CLASS}
                    aria-label="Filter by batch"
                  >
                    <option value="all">All batches</option>
                    {batchOptions.map((batch) => (
                      <option key={batch} value={batch}>
                        {batch}
                      </option>
                    ))}
                  </select>
                ) : null}
                {hasMajorFilters ? (
                  <select
                    value={majorFilter}
                    onChange={(event) => setMajorFilter(event.target.value)}
                    className={NETWORK_CONTROL_CLASS}
                    aria-label="Filter by major"
                  >
                    <option value="all">All majors</option>
                    {majorOptions.map((major) => (
                      <option key={major} value={major}>
                        {major}
                      </option>
                    ))}
                  </select>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}

        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={`discover-loading-${index}`}
                className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-slate-100"
              />
            ))}
          </div>
        ) : errorMessage ? (
          <NetworkEmptyState
            title={errorMessage}
            description="Try again to load alumni suggestions."
            icon={<AlertTriangle className="h-4 w-4" />}
            actionLabel={onRetry ? 'Retry' : undefined}
            onAction={onRetry}
          />
        ) : visibleItems.length === 0 ? (
          <NetworkEmptyState
            title={
              hasActiveFilters
                ? 'No suggestions match your current filters'
                : 'No suggestions available'
            }
            description={
              hasSearchFilter && !hasInternalFilters
                ? 'Try another alumni name or clear the search field to see more matches.'
                : hasInternalFilters
                  ? 'Reset one or more filters to explore a broader alumni network.'
                  : 'Try updating your profile or clearing filters to discover more alumni.'
            }
            icon={<Sparkles className="h-4 w-4" />}
            actionLabel={
              hasInternalFilters
                ? 'Reset filters'
                : !hasSearchFilter && onEmptyAction
                  ? 'Update profile'
                  : undefined
            }
            onAction={
              hasInternalFilters
                ? resetFilters
                : !hasSearchFilter
                  ? onEmptyAction
                  : undefined
            }
            actionVariant="primary"
          />
        ) : (
          <div className="space-y-3">
            <ul className="space-y-3">
              {visibleItems.map((item) => {
                const isBusy = Boolean(pendingConnectIds[item.profileId]);
                const canConnect = item.status === 'available' && !isBusy;
                const detailTags = [
                  item.major ? item.major : null,
                  item.batch ? `Class ${item.batch}` : null,
                  item.faculty ? item.faculty : null,
                ].filter(Boolean) as string[];

                return (
                  <li key={item.profileId}>
                    <NetworkPersonRow
                      name={item.name}
                      username={item.username}
                      subtitle={item.subtitle}
                      avatarUrl={item.avatarUrl}
                      avatarVersion={item.avatarVersion}
                      details={
                        <div className="space-y-2">
                          {item.mutualLine ? (
                            <p className="text-xs leading-5 text-slate-500">
                              {item.mutualLine}
                            </p>
                          ) : null}
                          {detailTags.length > 0 ? (
                            <div className="flex flex-wrap gap-2">
                              {detailTags.map((tag) => (
                                <span
                                  key={tag}
                                  className={NETWORK_META_PILL_CLASS}
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      }
                      trailing={
                        canConnect ? (
                          <Button
                            type="button"
                            className={NETWORK_PRIMARY_BUTTON_CLASS}
                            disabled={isBusy}
                            onClick={() => onConnect(item.profileId)}
                          >
                            Connect
                          </Button>
                        ) : (
                          <span
                            className={cn(
                              NETWORK_META_PILL_CLASS,
                              'min-h-10 px-4 text-sm',
                              item.status === 'connected'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'bg-slate-100 text-slate-500'
                            )}
                          >
                            {isBusy
                              ? 'Connecting...'
                              : item.status === 'connected'
                                ? 'Connected'
                                : 'Pending'}
                          </span>
                        )
                      }
                    />
                  </li>
                );
              })}
            </ul>

            {hasMore ? (
              <div className="pt-2 text-center">
                <Button
                  type="button"
                  variant="outline"
                  className={NETWORK_SECONDARY_BUTTON_CLASS}
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                >
                  Show more
                </Button>
              </div>
            ) : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
