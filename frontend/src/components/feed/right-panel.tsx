import Link from 'next/link';
import { CalendarClock, UserPlus } from 'lucide-react';
import { PrimaryButton, SecondaryButton } from '@/components/ui/action-button';
import { EmptyState } from '@/components/ui/empty-state';
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { ListItemRow } from '@/components/ui/list-item-row';
import { NetworkAvatar } from '@/components/network/network-avatar';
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
  const showEventsEmpty = upcomingEvents.length === 0;
  const showConnectionsEmpty = suggestedConnections.length === 0;

  return (
    <div className="space-y-4">
      <Card variant="panel">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-3">
            <CardTitle className="text-[18px] font-semibold text-slate-900">
              Upcoming events
            </CardTitle>
            {!showEventsEmpty ? (
              <CardAction>
                <Link href="/news?style=event">
                  <SecondaryButton size="sm">View all</SecondaryButton>
                </Link>
              </CardAction>
            ) : null}
          </div>
        </CardHeader>
        <CardContent className="space-y-3 pt-0">
          {showEventsEmpty ? (
            <EmptyState
              variant="panel"
              title="No events scheduled yet"
              description="Check back for reunions, mixers, and alumni updates."
              icon={<CalendarClock className="h-4 w-4" />}
              action={
                <Link href="/news?style=event">
                  <SecondaryButton size="sm">View all events</SecondaryButton>
                </Link>
              }
            />
          ) : (
            upcomingEvents.map((event) => (
              <div
                key={event.id}
                className="rounded-lg border border-[#E5E7EB] p-3"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <CalendarClock className="h-4 w-4 text-primary-700" />
                  {event.title}
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {new Date(event.start_at).toLocaleString()}
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  {event.location || 'AUPP campus'}
                </p>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card variant="panel">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-3">
            <CardTitle className="text-[18px] font-semibold text-slate-900">
              People You May Know
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 pt-0">
          {showConnectionsEmpty ? (
            <EmptyState
              variant="panel"
              title="Suggestions coming soon"
              description="We will highlight alumni to connect with."
              icon={<UserPlus className="h-4 w-4" />}
              action={
                <Link href="/directory">
                  <PrimaryButton size="sm">Browse directory</PrimaryButton>
                </Link>
              }
            />
          ) : (
            <div className="space-y-3">
              {suggestedConnections.map((profile) => (
                <ListItemRow
                  key={profile.id}
                  leading={
                    <NetworkAvatar
                      name={formatName(profile)}
                      avatarUrl={profile.profile_picture_url}
                      avatarVersion={profile.avatar_version ?? null}
                      size="sm"
                    />
                  }
                  title={
                    <ProfileLink
                      username={profile.user.username}
                      className="block truncate"
                      title={formatName(profile)}
                    >
                      {formatName(profile)}
                    </ProfileLink>
                  }
                  subtitle={profile.current_occupation || 'AUPP alumni'}
                  action={
                    <Link href="/network?tab=discover">
                      <SecondaryButton size="sm" className="h-8 px-3">
                        <UserPlus className="mr-1 h-4 w-4" />
                        Connect
                      </SecondaryButton>
                    </Link>
                  }
                />
              ))}
              <Link href="/directory">
                <PrimaryButton className="w-full" size="sm">
                  Browse directory
                </PrimaryButton>
              </Link>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
