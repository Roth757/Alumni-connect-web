import { Button } from '@/components/ui/button';

type NetworkEmptyStateProps = {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  actionVariant?: 'primary' | 'outline';
};

export function NetworkEmptyState({
  title,
  description,
  icon,
  actionLabel,
  onAction,
  actionVariant = 'outline',
}: NetworkEmptyStateProps) {
  return (
    <div className="rounded-lg border border-[#E5E7EB] bg-white p-4">
      <div className="flex items-start gap-3">
        {icon ? (
          <span className="mt-0.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            {icon}
          </span>
        ) : null}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-900">{title}</p>
          {description ? <p className="mt-1 text-sm text-slate-500">{description}</p> : null}
          {actionLabel && onAction ? (
            <Button
              type="button"
              variant={actionVariant === 'primary' ? 'default' : 'outline'}
              className={
                actionVariant === 'primary'
                  ? 'mt-3 h-9 rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900'
                  : 'mt-3 h-9 rounded-full border-[#E5E7EB] px-4 text-slate-700 hover:bg-slate-50'
              }
              onClick={onAction}
            >
              {actionLabel}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
