import Link from 'next/link';
import {
  BriefcaseBusiness,
  ClipboardCheck,
  Search,
  UserRound,
} from 'lucide-react';
import {
  JobsBadge,
  JobsNavItem,
  JobsPanel,
  JobsStatTile,
  jobsSurfaceClass,
} from '@/components/jobs/jobs-board-ui';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type JobsBoardOverviewProps = {
  isLoggedIn: boolean;
  isModerator: boolean;
  jobsCount: number;
  internshipsCount: number;
  openCount: number;
  appliedCount: number;
};

type JobsBoardUtilityPanelProps = {
  isLoggedIn: boolean;
  isModerator: boolean;
  jobsCount: number;
  viewerRoleLabel: string;
  viewerApprovalLabel: string;
  onBrowseJobs: () => void;
};

const APPLICATION_TIPS = [
  'Tailor your resume to the role before you upload it.',
  'Double-check the deadline and attachments before submitting.',
  'Use the optional message to connect your experience to the role.',
];

export function JobsBoardOverview({
  isLoggedIn,
  isModerator,
  jobsCount,
  internshipsCount,
  openCount,
  appliedCount,
}: JobsBoardOverviewProps) {
  return (
    <header className={cn(jobsSurfaceClass, 'p-5 sm:p-6')}>
      <div className="space-y-3 border-b border-slate-200/80 pb-5">
        <div className="flex flex-wrap items-center gap-2">
          <JobsBadge tone="brand">Career portal</JobsBadge>
          <JobsBadge tone="neutral">Approved roles</JobsBadge>
          {isModerator ? <JobsBadge tone="neutral">Admin</JobsBadge> : null}
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-[1.95rem]">
            Jobs and Internships
          </h1>
          <p className="max-w-3xl text-sm leading-6 text-slate-600 sm:text-[15px]">
            Browse approved jobs and internships first. Posting, hiring, and
            moderation tools stay nearby without taking over the page.
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <JobsStatTile
          label="Live jobs"
          value={jobsCount}
          helper="Approved roles visible now"
          tone="brand"
        />
        <JobsStatTile
          label="Internships"
          value={internshipsCount}
          helper="Experience-building opportunities"
        />
        <JobsStatTile
          label="Open to apply"
          value={openCount}
          helper="Roles currently accepting applications"
        />
        <JobsStatTile
          label="Your applications"
          value={isLoggedIn ? appliedCount : 'Sign in'}
          helper={
            isLoggedIn
              ? 'Postings you already applied to'
              : 'Track submissions after you log in'
          }
        />
      </div>
    </header>
  );
}

export function JobsBoardUtilityPanel({
  isLoggedIn,
  isModerator,
  jobsCount,
  viewerRoleLabel,
  viewerApprovalLabel,
  onBrowseJobs,
}: JobsBoardUtilityPanelProps) {
  return (
    <JobsPanel
      title="Quick actions"
      description="Keep posting and moderation tools close without interrupting browsing."
    >
      <div className="space-y-2">
        <JobsNavItem
          icon={Search}
          label="Browse jobs"
          active
          onClick={onBrowseJobs}
          meta={<JobsBadge className="bg-white">{jobsCount}</JobsBadge>}
        />
        <JobsNavItem
          href={isLoggedIn ? '/jobs/new' : '/login'}
          icon={BriefcaseBusiness}
          label={isLoggedIn ? 'Post a job' : 'Sign in to post'}
        />
        {isLoggedIn ? (
          <JobsNavItem
            href="/jobs/hiring"
            icon={ClipboardCheck}
            label="Your postings"
          />
        ) : null}
        {isModerator ? (
          <JobsNavItem
            href="/jobs/moderation"
            icon={UserRound}
            label="Moderation queue"
          />
        ) : null}
      </div>

      <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
          Your access
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <JobsBadge tone={isModerator ? 'brand' : 'neutral'}>
            {viewerRoleLabel}
          </JobsBadge>
          {viewerApprovalLabel ? (
            <JobsBadge tone="neutral">{viewerApprovalLabel}</JobsBadge>
          ) : null}
        </div>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          {isLoggedIn
            ? 'Manage postings only when you need them. The browse flow stays focused on current openings.'
            : 'Sign in to apply, post roles, and manage listings from the same jobs area.'}
        </p>

        {!isLoggedIn ? (
          <Link
            href="/login"
            className={cn(
              buttonVariants({ variant: 'outline', size: 'default' }),
              'mt-4 h-10 w-full rounded-xl border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            )}
          >
            Sign in
          </Link>
        ) : null}
      </div>
    </JobsPanel>
  );
}

export function JobsApplicationTipsPanel() {
  return (
    <JobsPanel
      title="Application tips"
      description="A few checks before you submit."
      className="border-slate-200/80 bg-slate-50/60 shadow-none"
    >
      <div className="grid gap-3 md:grid-cols-3">
        {APPLICATION_TIPS.map((tip) => (
          <div
            key={tip}
            className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm leading-6 text-slate-600"
          >
            {tip}
          </div>
        ))}
      </div>
    </JobsPanel>
  );
}
