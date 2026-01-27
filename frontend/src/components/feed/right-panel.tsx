import Link from 'next/link';
import { CalendarClock, UserPlus } from 'lucide-react';
import { PrimaryButton, SecondaryButton } from '@/components/ui/action-button';
import { EmptyState } from '@/components/ui/empty-state';
import { SectionCard } from '@/components/ui/section-card';
import { Event, Profile, formatName } from '@/lib/feed';
import { ProfileLink } from '@/components/profile/profile-link';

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
      <SectionCard title="Upcoming events">
        <div className="space-y-4">
          {upcomingEvents.length === 0 ? (
            <EmptyState
              title="No events scheduled yet"
              description="Check back for reunions, mixers, and alumni updates."
            />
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
            <SecondaryButton className="w-full">View all events</SecondaryButton>
          </Link>
        </div>
      </SectionCard>

      <SectionCard title="Suggested connections">
        <div className="space-y-4">
          {suggestedConnections.length === 0 ? (
            <EmptyState
              title="Suggestions coming soon"
              description="We will highlight alumni to connect with."
            />
          ) : (
            suggestedConnections.map((profile) => (
              <div
                key={profile.id}
                className="flex items-start justify-between gap-3 rounded-lg border border-border p-3"
              >
                <div>
                  <ProfileLink
                    username={profile.user.username}
                    className="text-sm font-medium text-foreground"
                    title={formatName(profile)}
                  >
                    {formatName(profile)}
                  </ProfileLink>
                  <p className="text-xs text-muted-foreground">
                    {profile.current_occupation || 'AUPP alumni'}
                  </p>
                </div>
                <UserPlus className="h-4 w-4 text-muted-foreground" />
              </div>
            ))
          )}
          <Link href="/directory">
            <PrimaryButton className="w-full">Browse directory</PrimaryButton>
          </Link>
        </div>
      </SectionCard>
    </div>
  );
}
