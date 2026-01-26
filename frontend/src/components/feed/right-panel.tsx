import Link from 'next/link';
import { CalendarClock, UserPlus } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Event, Profile, formatName } from '@/lib/feed';

type RightPanelProps = {
  upcomingEvents: Event[];
  suggestedConnections: Profile[];
};

export function RightPanel({
  upcomingEvents,
  suggestedConnections,
}: RightPanelProps) {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Upcoming events</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {upcomingEvents.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No events scheduled yet.
            </p>
          ) : (
            upcomingEvents.map((event) => (
              <div
                key={event.id}
                className="rounded-lg border border-border p-3"
              >
                <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <CalendarClock className="h-4 w-4 text-primary-700" />
                  {event.title}
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {new Date(event.start_at).toLocaleString()}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {event.location || 'AUPP campus'}
                </p>
              </div>
            ))
          )}
          <Link href="/events">
            <Button variant="outline" className="w-full">
              View all events
            </Button>
          </Link>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Suggested connections</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {suggestedConnections.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Suggestions will appear once more alumni join.
            </p>
          ) : (
            suggestedConnections.map((profile) => (
              <div
                key={profile.id}
                className="flex items-start justify-between gap-3 rounded-lg border border-border p-3"
              >
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {formatName(profile)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {profile.current_occupation || 'AUPP alumni'}
                  </p>
                </div>
                <UserPlus className="h-4 w-4 text-muted-foreground" />
              </div>
            ))
          )}
          <Link href="/directory">
            <Button className="w-full bg-primary-800 hover:bg-primary-900">
              Browse directory
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
