'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { navItems } from '@/components/layout/nav-items';
import { fetchProfileMe } from '@/lib/feed';
import { SidebarProfileCompact } from '@/components/layout/sidebar-profile-compact';
import { subscribeIdentityUpdates, type UserIdentity } from '@/lib/identity';
import { cn } from '@/lib/utils';
import type { UserRole } from '@/types';

const isAdminRole = (role?: UserRole | string | null) =>
  role === 'admin' || role === 'moderator';

const linkBase =
  'group relative flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2';

export type LeftSidebarProps = {
  viewer?: UserIdentity | null;
  role?: UserRole | string | null;
};

export function LeftSidebar({ viewer: viewerProp, role: roleProp }: LeftSidebarProps) {
  const pathname = usePathname();
  const [viewer, setViewer] = useState<LeftSidebarProps['viewer']>(
    viewerProp ?? null
  );
  const [role, setRole] = useState<UserRole | string | null>(roleProp ?? null);

  useEffect(() => {
    let isActive = true;

    if (viewerProp) {
      return () => {};
    }

    const loadProfile = async () => {
      try {
        const response = await fetchProfileMe();
        if (!isActive) {
          return;
        }
        const user = response.user;
        const profile = response.profile;
        const username = user?.username || null;
        const fullName = `${user?.first_name || ''} ${user?.last_name || ''}`.trim();
        setViewer({
          id: String(profile?.id || user?.id || ''),
          username,
          displayName: fullName || username || 'User',
          avatarUrl: profile?.profile_picture_url || null,
          avatarVersion: profile?.avatar_version ?? null,
          coverUrl: profile?.cover_photo_url || null,
          coverVersion: profile?.cover_version ?? null,
          bio: null,
        });
        setRole(response.profile?.role || null);
      } catch (error) {
        if (isActive) {
          setViewer({
            id: '',
            username: null,
            displayName: 'User',
            avatarUrl: null,
            avatarVersion: null,
            coverUrl: null,
            coverVersion: null,
            bio: null,
          });
        }
      }
    };

    loadProfile();

    return () => {
      isActive = false;
    };
  }, [viewerProp]);

  useEffect(() => {
    if (viewerProp) {
      return () => {};
    }
    return subscribeIdentityUpdates((nextIdentity) => {
      setViewer(nextIdentity);
    });
  }, [viewerProp]);

  const isAdmin = isAdminRole(role);

  const { primaryLinks, networkingLinks, adminLinks } = useMemo(() => {
    const primaryLinks = navItems.filter((item) => item.group === 'primary');
    const networkingLinks = navItems.filter((item) => item.group === 'networking');
    const adminLinks = navItems.filter((item) => item.group === 'admin');
    return { primaryLinks, networkingLinks, adminLinks };
  }, []);

  const renderLink = (item: (typeof navItems)[number]) => {
    const matchPaths = item.match ?? [item.href];
    const isActive = matchPaths.some(
      (path) => pathname === path || pathname?.startsWith(`${path}/`)
    );
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-label={item.label}
        aria-current={isActive ? 'page' : undefined}
        className={cn(
          linkBase,
          isActive ? 'bg-primary-50 text-primary-900' : 'hover:bg-accent'
        )}
      >
        <span
          className={cn(
            'absolute left-0 top-0 h-full w-1 rounded-r-xl bg-primary-700 transition-opacity',
            isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-40'
          )}
        />
        <Icon
          className={cn(
            'h-4 w-4',
            isActive ? 'text-primary-700' : 'text-muted-foreground'
          )}
        />
        {item.label}
      </Link>
    );
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-3">
          <SidebarProfileCompact
            viewer={{
              name: viewer?.displayName || 'User',
              username: viewer?.username || undefined,
              subtitle:
                viewer?.bio ||
                (viewer?.username ? `@${viewer.username}` : undefined),
              profilePictureUrl: viewer?.avatarUrl || undefined,
              profilePictureVersion: viewer?.avatarVersion ?? null,
            }}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Quick links</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1">{primaryLinks.map(renderLink)}</div>

          <div className="rounded-lg border border-border p-3">
            <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Networking hub
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {networkingLinks.map((item) => {
                const matchPaths = item.match ?? [item.href];
                const isActive = matchPaths.some(
                  (path) => pathname === path || pathname?.startsWith(`${path}/`)
                );
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                      isActive
                        ? 'border-primary-200 bg-primary-50 text-primary-700'
                        : 'border-border text-muted-foreground hover:border-primary-200 hover:text-primary-700'
                    )}
                  >
                    {item.label.replace(' hub', '')}
                  </Link>
                );
              })}
            </div>
          </div>

          {isAdmin ? (
            <div className="space-y-1">{adminLinks.map(renderLink)}</div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
