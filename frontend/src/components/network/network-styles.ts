import { cn } from '@/lib/utils';

export const NETWORK_PANEL_CLASS =
  'rounded-[20px] border border-slate-200/80 bg-white shadow-sm shadow-slate-200/50';

export const NETWORK_SUBPANEL_CLASS =
  'rounded-2xl border border-slate-200/70 bg-slate-50/80';

export const NETWORK_BADGE_CLASS =
  'inline-flex min-h-6 items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-semibold tracking-wide text-slate-600';

export const NETWORK_META_PILL_CLASS =
  'inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600';

export const NETWORK_CONTROL_CLASS =
  'h-10 rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-700 shadow-sm shadow-slate-100 transition placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-100 focus:ring-offset-0 disabled:cursor-not-allowed disabled:opacity-50';

export const NETWORK_PRIMARY_BUTTON_CLASS =
  'h-10 rounded-xl bg-primary-800 px-4 text-white shadow-sm shadow-primary-200 transition hover:bg-primary-900';

export const NETWORK_SECONDARY_BUTTON_CLASS =
  'h-10 rounded-xl border-slate-200 bg-white px-4 text-slate-700 shadow-sm shadow-slate-100 transition hover:bg-slate-50';

export const NETWORK_ICON_WRAP_CLASS =
  'inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm shadow-slate-100';

export const networkChipClassName = (active: boolean) =>
  cn(
    'inline-flex h-10 items-center rounded-xl border px-3.5 text-sm font-medium shadow-sm transition focus:outline-none focus:ring-2 focus:ring-primary-100 focus:ring-offset-0',
    active
      ? 'border-primary-200 bg-primary-50 text-primary-800 shadow-primary-100/60'
      : 'border-slate-200 bg-white text-slate-600 shadow-slate-100 hover:border-slate-300 hover:bg-slate-50'
  );

export const networkMenuItemClassName = (active: boolean) =>
  cn(
    'group relative flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left text-sm transition',
    active
      ? 'border-primary-200 bg-primary-50/90 text-primary-900 shadow-sm shadow-primary-100/50'
      : 'border-transparent text-slate-700 hover:border-slate-200 hover:bg-slate-50'
  );
