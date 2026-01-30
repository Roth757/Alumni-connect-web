'use client';

import Image from 'next/image';
import { ProfileLink } from '@/components/profile/profile-link';
import { getAvatarSrc } from '@/lib/identity';
import { cn } from '@/lib/utils';

type SidebarProfileCompactProps = {
  viewer?: {
    name: string;
    username?: string;
    subtitle?: string;
    profilePictureUrl?: string;
    profilePictureVersion?: number | string | null;
  } | null;
  className?: string;
};

export function SidebarProfileCompact({
  viewer,
  className,
}: SidebarProfileCompactProps) {
  return (
    <ProfileLink
      username={viewer?.username}
      className={cn(
        'flex items-center gap-3 rounded-xl border border-border bg-muted/40 px-3 py-2 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2',
        className
      )}
      title={viewer?.name || 'Profile'}
    >
      <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full bg-muted">
        <Image
          src={getAvatarSrc(viewer?.profilePictureUrl, viewer?.profilePictureVersion)}
          alt={viewer?.name || 'Profile'}
          fill
          sizes="40px"
          className="object-cover"
        />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium text-foreground">
          {viewer?.name || 'AUPP Alumni'}
        </span>
        {viewer?.subtitle ? (
          <span className="block truncate text-xs text-muted-foreground">
            {viewer.subtitle}
          </span>
        ) : null}
      </span>
    </ProfileLink>
  );
}
