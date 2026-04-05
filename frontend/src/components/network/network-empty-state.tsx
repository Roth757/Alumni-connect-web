import {
  NETWORK_PRIMARY_BUTTON_CLASS,
  NETWORK_SECONDARY_BUTTON_CLASS,
} from '@/components/network/network-styles';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type NetworkEmptyStateProps = {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  actionVariant?: 'primary' | 'outline';
  align?: 'center' | 'left';
  className?: string;
};

export function NetworkEmptyState({
  title,
  description,
  icon,
  actionLabel,
  onAction,
  actionVariant = 'outline',
  align = 'center',
  className,
}: NetworkEmptyStateProps) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-dashed border-slate-200 bg-slate-50/80 p-6',
        align === 'center' ? 'text-center' : '',
        className
      )}
    >
      <div
        className={cn(
          'gap-4',
          align === 'center'
            ? 'flex flex-col items-center justify-center'
            : 'flex items-start'
        )}
      >
        {icon ? (
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-500 shadow-sm shadow-slate-100">
            {icon}
          </span>
        ) : null}

        <div
          className={cn('min-w-0 flex-1', align === 'center' ? 'max-w-sm' : '')}
        >
          <p className="text-base font-semibold text-slate-900">{title}</p>
          {description ? (
            <p className="mt-2 text-sm leading-6 text-slate-500">
              {description}
            </p>
          ) : null}
          {actionLabel && onAction ? (
            <Button
              type="button"
              variant={actionVariant === 'primary' ? 'default' : 'outline'}
              className={cn(
                'mt-4',
                actionVariant === 'primary'
                  ? NETWORK_PRIMARY_BUTTON_CLASS
                  : NETWORK_SECONDARY_BUTTON_CLASS
              )}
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
