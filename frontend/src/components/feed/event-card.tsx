import Link from 'next/link';
import { Event } from '@/lib/feed';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PrimaryButton, SecondaryButton } from '@/components/ui/action-button';

type EventCardProps = {
  event: Event;
  isUpdating: number | null;
  onRegister: (_eventId: number) => void;
  onCancelRegistration: (_eventId: number) => void;
};

export function EventCard({
  event,
  isUpdating,
  onRegister,
  onCancelRegistration,
}: EventCardProps) {
  const start = new Date(event.start_at);
  const startDate = start.toLocaleDateString();
  const startTime = start.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
  const endTime = event.end_at
    ? new Date(event.end_at).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <Card variant="panel">
      <CardHeader className="space-y-2 pb-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <CardTitle className="text-[18px] font-semibold text-slate-900">
            {event.title}
          </CardTitle>
          <span className="rounded-full bg-primary-50 px-2 py-1 text-xs font-semibold text-primary-700">
            Event
          </span>
        </div>
        <p className="text-sm text-slate-500">
          {event.description || 'Upcoming alumni gathering.'}
        </p>
      </CardHeader>
      <CardContent className="space-y-4 pt-0">
        <div className="grid gap-2 text-sm text-slate-500">
          <p>
            <span className="font-medium text-slate-900">Date:</span>{' '}
            {startDate}
          </p>
          <p>
            <span className="font-medium text-slate-900">Time:</span>{' '}
            {startTime}
            {endTime ? ` - ${endTime}` : ''}
          </p>
          <p>
            <span className="font-medium text-slate-900">Location:</span>{' '}
            {event.location || 'AUPP campus'}
          </p>
          {event.spots_remaining !== null ? (
            <p>
              <span className="font-medium text-slate-900">
                Spots remaining:
              </span>{' '}
              {event.spots_remaining}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {event.is_registered ? (
            <SecondaryButton
              size="sm"
              onClick={() => onCancelRegistration(event.id)}
              disabled={isUpdating === event.id}
            >
              {isUpdating === event.id ? 'Updating...' : 'Cancel registration'}
            </SecondaryButton>
          ) : (
            <PrimaryButton
              size="sm"
              onClick={() => onRegister(event.id)}
              disabled={isUpdating === event.id}
            >
              {isUpdating === event.id ? 'Registering...' : 'Register'}
            </PrimaryButton>
          )}
          <Link href="/news?style=event">
            <SecondaryButton size="sm">View details</SecondaryButton>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
