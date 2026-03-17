import type { CsrCategory, CsrStatus } from '@/lib/hooks/use-api';

export const CSR_CATEGORY_LABELS: Record<CsrCategory, string> = {
  donation: 'Donation',
  fundraising: 'Fundraising',
  volunteer: 'Volunteer',
};

export const CSR_STATUS_LABELS: Record<CsrStatus, string> = {
  draft: 'Draft',
  published: 'Published',
  closed: 'Closed',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const csrCategoryBadgeClass = (category: CsrCategory) => {
  if (category === 'donation') {
    return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  }
  if (category === 'fundraising') {
    return 'border-blue-200 bg-blue-50 text-blue-700';
  }
  return 'border-amber-200 bg-amber-50 text-amber-700';
};

export const csrStatusBadgeClass = (status: CsrStatus) => {
  if (status === 'published') {
    return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  }
  if (status === 'closed') {
    return 'border-amber-200 bg-amber-50 text-amber-700';
  }
  if (status === 'completed') {
    return 'border-blue-200 bg-blue-50 text-blue-700';
  }
  if (status === 'cancelled') {
    return 'border-rose-200 bg-rose-50 text-rose-700';
  }
  return 'border-slate-200 bg-slate-100 text-slate-700';
};

export const toAmountNumber = (value: string | number | null | undefined) => {
  const amount = Number(value ?? 0);
  return Number.isFinite(amount) ? amount : 0;
};

export const formatCurrency = (value: string | number | null | undefined) =>
  `USD ${toAmountNumber(value).toFixed(2)}`;

export const formatDate = (value?: string | null) => {
  if (!value) return 'Not set';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return 'Not set';
  return parsed.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

export const formatDateRange = (
  startDate?: string | null,
  endDate?: string | null
) => {
  if (!startDate && !endDate) return 'Date to be announced';
  if (!startDate) return `Until ${formatDate(endDate)}`;
  if (!endDate) return `From ${formatDate(startDate)}`;
  return `${formatDate(startDate)} - ${formatDate(endDate)}`;
};

export const fundingProgressPercent = (
  raised: string | number,
  goal: string | number | null
) => {
  const raisedValue = toAmountNumber(raised);
  const goalValue = toAmountNumber(goal);
  if (goalValue <= 0) return 0;
  const ratio = (raisedValue / goalValue) * 100;
  return Math.max(0, Math.min(100, Math.round(ratio)));
};

export const isCsrInitiativeClosedForActions = (status: CsrStatus) =>
  status === 'closed' || status === 'completed' || status === 'cancelled';
