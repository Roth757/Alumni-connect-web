import Image from 'next/image';
import Link from 'next/link';
import {
  Briefcase,
  GraduationCap,
  HeartHandshake,
  MessagesSquare,
  Newspaper,
  Settings,
  Shield,
  Tag,
  Users,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ProfileLink } from '@/components/profile/profile-link';
import { getAvatarSrc } from '@/lib/identity';
import { cn } from '@/lib/utils';

type SidebarProps = {
  isAdmin: boolean;
  viewer?: {
    name: string;
    username?: string;
    roleLabel?: string;
    currentOccupation?: string;
    profilePictureUrl?: string;
    profilePictureVersion?: number | string | null;
  } | null;
};

const linkClasses =
  'flex items-center gap-2 rounded-lg px-2 py-2 text-sm text-foreground transition-colors hover:bg-accent';

export function Sidebar({ isAdmin, viewer }: SidebarProps) {
  return (
    <div className="space-y-4">
      <Card>
        <div className="h-14 rounded-t-xl bg-gradient-to-r from-primary-700 via-slate-800 to-primary-700" />
        <CardContent className="-mt-6 space-y-3 pb-4">
          <ProfileLink
            username={viewer?.username}
            className="mx-auto h-14 w-14 overflow-hidden rounded-full border-2 border-background bg-card shadow"
            title={viewer?.name || 'Profile'}
          >
            <Image
              src={getAvatarSrc(viewer?.profilePictureUrl, viewer?.profilePictureVersion)}
              alt={viewer?.name || 'Profile'}
              width={56}
              height={56}
              className="h-full w-full object-cover"
            />
          </ProfileLink>
          <div className="text-center">
            <ProfileLink
              username={viewer?.username}
              className="text-sm font-semibold text-foreground"
              title={viewer?.name || 'Profile'}
            >
              {viewer?.name || 'AUPP Alumni'}
            </ProfileLink>
            <p className="text-xs text-muted-foreground">
              {viewer?.currentOccupation || 'Stay connected with your cohort'}
            </p>
            {viewer?.roleLabel ? (
              <p className="mt-1 text-xs font-medium text-primary-700">
                {viewer.roleLabel}
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <Card className="h-fit">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Quick links</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Link className={linkClasses} href="/directory">
            <Users className="h-4 w-4 text-muted-foreground" />
            Alumni directory
          </Link>

          <div className="rounded-lg border border-border p-2">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <MessagesSquare className="h-4 w-4 text-muted-foreground" />
              Networking hub
            </div>
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              <Link
                href="/messages"
                className={cn(
                  'rounded-full border border-border px-3 py-1 text-muted-foreground',
                  'hover:border-primary-200 hover:text-primary-700'
                )}
              >
                Messages
              </Link>
              <Link
                href="/network?tab=connections"
                className={cn(
                  'rounded-full border border-border px-3 py-1 text-muted-foreground',
                  'hover:border-primary-200 hover:text-primary-700'
                )}
              >
                Connections
              </Link>
            </div>
          </div>

          <Link className={linkClasses} href="/news">
            <Newspaper className="h-4 w-4 text-muted-foreground" />
            News & events
          </Link>
          <Link className={linkClasses} href="/jobs">
            <Briefcase className="h-4 w-4 text-muted-foreground" />
            Jobs
          </Link>
          <Link className={linkClasses} href="/mentorship">
            <GraduationCap className="h-4 w-4 text-muted-foreground" />
            Mentorship
          </Link>
          <Link className={linkClasses} href="/csr">
            <HeartHandshake className="h-4 w-4 text-muted-foreground" />
            CSR
          </Link>
          <Link className={linkClasses} href="/discounts">
            <Tag className="h-4 w-4 text-muted-foreground" />
            Discounts
          </Link>
          <Link className={linkClasses} href="/settings">
            <Settings className="h-4 w-4 text-muted-foreground" />
            Settings
          </Link>
          {isAdmin ? (
            // TODO: Point this to the dedicated admin console route once available.
            <Link className={linkClasses} href="/admin">
              <Shield className="h-4 w-4 text-muted-foreground" />
              Admin
            </Link>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
