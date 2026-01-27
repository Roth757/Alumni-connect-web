import { AlertCircle, CheckCircle2, Loader2, PenLine } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type DraftStatus = 'saving' | 'saved' | 'unsaved' | 'error';

type DraftStatusPillProps = {
  status: DraftStatus;
  onRetry?: () => void;
  message?: string;
};

const statusConfig: Record<DraftStatus, { label: string; icon: typeof Loader2; className: string }> = {
  saving: {
    label: 'Saving…',
    icon: Loader2,
    className: 'bg-blue-50 text-blue-700',
  },
  saved: {
    label: 'Draft saved',
    icon: CheckCircle2,
    className: 'bg-emerald-50 text-emerald-700',
  },
  unsaved: {
    label: 'Unsaved changes',
    icon: PenLine,
    className: 'bg-amber-50 text-amber-700',
  },
  error: {
    label: 'Save failed',
    icon: AlertCircle,
    className: 'bg-rose-50 text-rose-700',
  },
};

export function DraftStatusPill({ status, onRetry, message }: DraftStatusPillProps) {
  const config = statusConfig[status];
  const Icon = config.icon;

  return (
    <div
      className={cn(
        'inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold',
        config.className
      )}
    >
      <Icon className={cn('h-3.5 w-3.5', status === 'saving' ? 'animate-spin' : '')} />
      <span>{message || config.label}</span>
      {status === 'error' && onRetry ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={onRetry}
          className="h-6 px-2 text-xs font-semibold text-rose-700 hover:text-rose-800"
        >
          Retry
        </Button>
      ) : null}
    </div>
  );
}
