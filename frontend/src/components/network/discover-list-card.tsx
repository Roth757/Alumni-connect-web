import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Sparkles } from 'lucide-react';
import { ProfileLink } from '@/components/profile/profile-link';
import { NetworkAvatar } from '@/components/network/network-avatar';
import { NetworkEmptyState } from '@/components/network/network-empty-state';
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
  [...new Set(values.map((value) => String(value).trim()).filter(Boolean))].sort(
    (left, right) => left.localeCompare(right)
  );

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
      if (facultyFilter !== 'all' && String(item.faculty || '').trim() !== facultyFilter) {
        return false;
      }
      if (batchFilter !== 'all' && String(item.batch || '').trim() !== batchFilter) {
        return false;
      }
      if (majorFilter !== 'all' && String(item.major || '').trim() !== majorFilter) {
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
    !previewLimit && showPagination && filteredItems.length > visibleItems.length;

  const hasFacultyFilters = facultyOptions.length > 1;
  const hasBatchFilters = batchOptions.length > 1;
  const hasMajorFilters = majorOptions.length > 1;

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
        {(hasFacultyFilters || hasBatchFilters || hasMajorFilters) && !isLoading ? (
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {hasFacultyFilters ? (
              <select
                value={facultyFilter}
                onChange={(event) => setFacultyFilter(event.target.value)}
                className="h-9 rounded-full border border-[#E5E7EB] bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500"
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
                className="h-9 rounded-full border border-[#E5E7EB] bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500"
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
                className="h-9 rounded-full border border-[#E5E7EB] bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500"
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
        ) : null}

        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={`discover-loading-${index}`}
                className="h-20 animate-pulse rounded-lg border border-[#E5E7EB] bg-slate-100"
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
            title="No suggestions available"
            description="Try updating your profile or clearing filters to discover more alumni."
            icon={<Sparkles className="h-4 w-4" />}
            actionLabel={onEmptyAction ? 'Update profile' : undefined}
            onAction={onEmptyAction}
            actionVariant="primary"
          />
        ) : (
          <div className="space-y-3">
            <ul className="space-y-3">
              {visibleItems.map((item) => {
                const isBusy = Boolean(pendingConnectIds[item.profileId]);
                const canConnect = item.status === 'available' && !isBusy;

                return (
                  <li
                    key={item.profileId}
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
                        {item.mutualLine ? (
                          <p className="mt-1 truncate text-xs text-slate-500">
                            {item.mutualLine}
                          </p>
                        ) : null}
                      </div>
                    </div>
                    <div className="sm:shrink-0">
                      {canConnect ? (
                        <Button
                          type="button"
                          className="h-9 rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900"
                          disabled={isBusy}
                          onClick={() => onConnect(item.profileId)}
                        >
                          Connect
                        </Button>
                      ) : (
                        <span
                          className={cn(
                            'inline-flex h-9 items-center rounded-full border px-4 text-xs font-medium',
                            item.status === 'connected'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-[#E5E7EB] bg-slate-100 text-slate-500'
                          )}
                        >
                          {isBusy
                            ? 'Connecting...'
                            : item.status === 'connected'
                              ? 'Connected'
                              : 'Pending'}
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>

            {hasMore ? (
              <div className="pt-2 text-center">
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 rounded-full border-[#E5E7EB] px-6 text-slate-700"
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
