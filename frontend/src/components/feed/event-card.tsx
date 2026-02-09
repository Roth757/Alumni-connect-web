import Link from 'next/link';
import { Event } from '@/lib/feed';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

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
  const startTime = start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const endTime = event.end_at
    ? new Date(event.end_at).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <Card>
      <CardHeader className="space-y-2">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <CardTitle className="text-xl text-primary-800">{event.title}</CardTitle>
          <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700">
            Event
          </span>
        </div>
        <p className="text-sm text-muted-foreground">
          {event.description || 'Upcoming alumni gathering.'}
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-2 text-sm text-muted-foreground">
          <p>
            <span className="font-medium text-foreground">Date:</span> {startDate}
          </p>
          <p>
            <span className="font-medium text-foreground">Time:</span> {startTime}
            {endTime ? ` - ${endTime}` : ''}
          </p>
          <p>
            <span className="font-medium text-foreground">Location:</span>{' '}
            {event.location || 'AUPP campus'}
          </p>
          {event.spots_remaining !== null ? (
            <p>
              <span className="font-medium text-foreground">
                Spots remaining:
              </span>{' '}
              {event.spots_remaining}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {event.is_registered ? (
            <Button
              variant="outline"
              onClick={() => onCancelRegistration(event.id)}
              disabled={isUpdating === event.id}
            >
              {isUpdating === event.id ? 'Updating...' : 'Cancel registration'}
            </Button>
          ) : (
            <Button
              className="bg-primary-800 hover:bg-primary-900"
              onClick={() => onRegister(event.id)}
              disabled={isUpdating === event.id}
            >
              {isUpdating === event.id ? 'Registering...' : 'Register'}
            </Button>
          )}
          <Link href="/events">
            <Button variant="outline">View details</Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
