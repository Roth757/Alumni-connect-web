'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { SectionCard } from '@/components/ui/section-card';
import { SkeletonLoader } from '@/components/ui/skeleton-loader';
import {
  type CsrCategory,
  type CsrStatus,
  useCsrHistory,
  useCsrInitiatives,
} from '@/lib/hooks/use-api';
import { useProfileMe } from '@/lib/hooks/use-profile-me';
import {
  CSR_CATEGORY_LABELS,
  CSR_STATUS_LABELS,
  csrCategoryBadgeClass,
  csrStatusBadgeClass,
  formatCurrency,
  formatDateRange,
  fundingProgressPercent,
  isCsrInitiativeClosedForActions,
} from '@/lib/csr';
import { cn } from '@/lib/utils';

type CategoryFilter = 'all' | CsrCategory;
type StatusFilter = 'all' | CsrStatus;

const CATEGORY_OPTIONS: Array<{ value: CategoryFilter; label: string }> = [
  { value: 'all', label: 'All categories' },
  { value: 'donation', label: 'Donation' },
  { value: 'fundraising', label: 'Fundraising' },
  { value: 'volunteer', label: 'Volunteer' },
];

const STATUS_OPTIONS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'All statuses' },
  { value: 'published', label: 'Published' },
  { value: 'closed', label: 'Closed' },
  { value: 'completed', label: 'Completed' },
  { value: 'draft', label: 'Draft' },
  { value: 'cancelled', label: 'Cancelled' },
];

const toDisplayName = (value?: {
  username?: string;
  first_name?: string;
  last_name?: string;
}) => {
  if (!value) return 'AUPP Team';
  const fullName = `${value.first_name || ''} ${value.last_name || ''}`.trim();
  return fullName || value.username || 'AUPP Team';
};

const isManagerRole = (role?: string | null) =>
  ['staff', 'admin', 'moderator'].includes(role || '');

export default function CsrPage() {
  const { data: profileMe } = useProfileMe();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const filters = useMemo(
    () => ({
      q: query.trim() || undefined,
      category: category === 'all' ? undefined : category,
      status: statusFilter === 'all' ? undefined : statusFilter,
    }),
    [category, query, statusFilter]
  );

  const {
    data: initiatives = [],
    isLoading: initiativesLoading,
    error: initiativesError,
    isFetching: initiativesFetching,
  } = useCsrInitiatives(filters);
  const {
    data: historyData,
    isLoading: historyLoading,
    error: historyError,
  } = useCsrHistory();

  const canManage = isManagerRole(profileMe?.profile?.role);
  const historyItems = historyData?.results || [];
  const historySummary = historyData?.summary;

  const publishedCount = initiatives.filter(
    (item) => item.status === 'published'
  ).length;
  const volunteerCount = initiatives.filter(
    (item) => item.category === 'volunteer'
  ).length;
  const openForParticipationCount = initiatives.filter(
    (item) => item.can_participate
  ).length;

  return (
    <AppShell title="CSR initiatives">
      <DashboardLayout
        rightSidebar={
          <div className="space-y-6">
            <SectionCard title="Your CSR history">
              {historyLoading ? (
                <SkeletonLoader rows={3} />
              ) : historyError ? (
                <AlertBanner variant="error" title="Unable to load history">
                  Contribution history is unavailable right now.
                </AlertBanner>
              ) : historySummary ? (
                <div className="space-y-2 text-sm text-muted-foreground">
                  <p>
                    <span className="font-medium text-foreground">
                      Total contributed:
                    </span>{' '}
                    {formatCurrency(historySummary.total_amount_contributed)}
                  </p>
                  <p>
                    <span className="font-medium text-foreground">Donations:</span>{' '}
                    {historySummary.donation_count}
                  </p>
                  <p>
                    <span className="font-medium text-foreground">Fundraising:</span>{' '}
                    {historySummary.fundraising_count}
                  </p>
                  <p>
                    <span className="font-medium text-foreground">Volunteer records:</span>{' '}
                    {historySummary.volunteer_count}
                  </p>
                </div>
              ) : (
                <EmptyState
                  title="No CSR activity yet"
                  description="Once you donate or volunteer, your history appears here."
                />
              )}
            </SectionCard>

            <SectionCard title="Recent contributions">
              {historyItems.length === 0 ? (
                <EmptyState
                  title="No records"
                  description="Recent participation will be listed here."
                />
              ) : (
                <div className="space-y-3">
                  {historyItems.slice(0, 4).map((item) => (
                    <div
                      key={item.id}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm"
                    >
                      <p className="font-medium text-foreground">
                        {item.initiative_detail?.title || 'CSR initiative'}
                      </p>
                      <p className="text-muted-foreground">
                        {CSR_CATEGORY_LABELS[item.participation_type]}
                        {item.amount ? ` • ${formatCurrency(item.amount)}` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>

            {canManage ? (
              <SectionCard title="Management">
                <div className="space-y-2">
                  <Link href="/csr/manage/new" className="block">
                    <Button className="w-full">Create initiative</Button>
                  </Link>
                </div>
              </SectionCard>
            ) : null}
          </div>
        }
      >
        <PageHeader
          title="CSR initiatives"
          subtitle="Discover donation drives, fundraising activities, and volunteer programs for the AUPP community."
        />

        <SectionCard
          title="Overview"
          description={initiativesFetching ? 'Refreshing initiatives…' : undefined}
        >
          <div className="grid gap-3 text-sm sm:grid-cols-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="text-muted-foreground">Published</p>
              <p className="text-xl font-semibold text-foreground">{publishedCount}</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="text-muted-foreground">Volunteer programs</p>
              <p className="text-xl font-semibold text-foreground">{volunteerCount}</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="text-muted-foreground">Open for participation</p>
              <p className="text-xl font-semibold text-foreground">
                {openForParticipationCount}
              </p>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="Find initiatives"
          actions={
            canManage ? (
              <Link href="/csr/manage/new">
                <Button size="sm">Create initiative</Button>
              </Link>
            ) : null
          }
        >
          <div className="grid gap-3 md:grid-cols-[2fr_1fr_1fr]">
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by title, objective, or location"
            />
            <select
              className="h-10 w-full rounded-xl border border-[#E5E7EB] px-3 text-sm"
              value={category}
              onChange={(event) => setCategory(event.target.value as CategoryFilter)}
            >
              {CATEGORY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <select
              className="h-10 w-full rounded-xl border border-[#E5E7EB] px-3 text-sm"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </SectionCard>

        {initiativesError ? (
          <AlertBanner variant="error" title="Unable to load initiatives">
            Please try again in a moment.
          </AlertBanner>
        ) : null}

        {initiativesLoading ? (
          <SkeletonLoader rows={5} />
        ) : initiatives.length === 0 ? (
          <EmptyState
            title="No initiatives found"
            description="Try adjusting your filters or check back for new community programs."
          />
        ) : (
          <div className="grid gap-4">
            {initiatives.map((initiative) => {
              const fundingPercent = fundingProgressPercent(
                initiative.amount_raised,
                initiative.funding_goal
              );
              const isClosed = isCsrInitiativeClosedForActions(initiative.status);
              const creatorName = toDisplayName(initiative.created_by_detail?.user);
              return (
                <Card key={initiative.id} className="rounded-xl border border-[#E5E7EB] shadow-none">
                  <CardHeader className="pb-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-lg text-slate-900">
                        {initiative.title}
                      </CardTitle>
                      <span
                        className={cn(
                          'rounded-full border px-2 py-0.5 text-xs font-medium',
                          csrCategoryBadgeClass(initiative.category)
                        )}
                      >
                        {CSR_CATEGORY_LABELS[initiative.category]}
                      </span>
                      <span
                        className={cn(
                          'rounded-full border px-2 py-0.5 text-xs font-medium',
                          csrStatusBadgeClass(initiative.status)
                        )}
                      >
                        {CSR_STATUS_LABELS[initiative.status]}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {formatDateRange(initiative.start_date, initiative.end_date)} • Created
                      by {creatorName}
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-4 pt-0">
                    <p className="text-sm text-muted-foreground">
                      {initiative.description || initiative.objective || 'No description provided.'}
                    </p>

                    <div className="grid gap-3 text-sm text-muted-foreground sm:grid-cols-2">
                      <p>
                        <span className="font-medium text-foreground">Objective:</span>{' '}
                        {initiative.objective || 'N/A'}
                      </p>
                      <p>
                        <span className="font-medium text-foreground">Location:</span>{' '}
                        {initiative.location || 'Not specified'}
                      </p>
                    </div>

                    {initiative.category !== 'volunteer' ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">
                            Raised {formatCurrency(initiative.amount_raised)}
                          </span>
                          <span className="font-medium text-foreground">
                            Goal {formatCurrency(initiative.funding_goal)}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-200">
                          <div
                            className="h-2 rounded-full bg-primary-700"
                            style={{ width: `${fundingPercent}%` }}
                          />
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {fundingPercent}% funded
                        </p>
                      </div>
                    ) : (
                      <div className="text-sm text-muted-foreground">
                        <p>
                          <span className="font-medium text-foreground">Volunteers:</span>{' '}
                          {initiative.participant_count}
                          {initiative.max_participants
                            ? ` / ${initiative.max_participants}`
                            : ''}
                        </p>
                        <p>
                          <span className="font-medium text-foreground">Spots remaining:</span>{' '}
                          {initiative.spots_remaining ?? 'Unlimited'}
                        </p>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2">
                      <Link href={`/csr/${initiative.id}`}>
                        <Button size="sm">View details</Button>
                      </Link>
                      {canManage ? (
                        <Link href={`/csr/manage/${initiative.id}`}>
                          <Button size="sm" variant="outline">
                            Edit
                          </Button>
                        </Link>
                      ) : null}
                      {!initiative.can_participate || isClosed ? (
                        <Button size="sm" variant="outline" disabled>
                          Participation closed
                        </Button>
                      ) : initiative.category !== 'volunteer' ? (
                        <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700">
                          Payment required
                        </span>
                      ) : null}
                      {initiative.category === 'volunteer' && initiative.user_is_volunteering ? (
                        <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700">
                          You are registered
                        </span>
                      ) : null}
                      {initiative.category !== 'volunteer' && initiative.user_has_contributed ? (
                        <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700">
                          Contributed
                        </span>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </DashboardLayout>
    </AppShell>
  );
}
