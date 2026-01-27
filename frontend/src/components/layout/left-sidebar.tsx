'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { navItems } from '@/components/layout/nav-items';
import { fetchProfileMe } from '@/lib/feed';
import { cn } from '@/lib/utils';
import type { UserRole } from '@/types';

const isAdminRole = (role?: UserRole | string | null) =>
  role === 'admin' || role === 'moderator';

const linkBase =
  'group relative flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2';

export type LeftSidebarProps = {
  viewer?: {
    name: string;
    roleLabel?: string;
    currentOccupation?: string;
    profilePictureUrl?: string;
  } | null;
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
        const firstName = response.user?.first_name || '';
        const lastName = response.user?.last_name || '';
        const fullName = `${firstName} ${lastName}`.trim();
        setViewer({
          name: fullName || 'AUPP Alumni',
          roleLabel: response.user?.role
            ? response.user.role.toUpperCase()
            : undefined,
          currentOccupation: response.profile?.current_occupation,
          profilePictureUrl: response.profile?.profile_picture_url,
        });
        setRole(response.user?.role || null);
      } catch (error) {
        if (isActive) {
          setViewer({
            name: 'AUPP Alumni',
            currentOccupation: 'Stay connected with your cohort',
          });
        }
      }
    };

    loadProfile();

    return () => {
      isActive = false;
    };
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
        <div className="h-14 rounded-t-xl bg-gradient-to-r from-primary-700 via-slate-800 to-primary-700" />
        <CardContent className="-mt-6 space-y-3 pb-4">
          <div className="mx-auto h-14 w-14 overflow-hidden rounded-full border-2 border-background bg-card shadow">
            <Image
              src={viewer?.profilePictureUrl || '/images/aupp-logo.png'}
              alt={viewer?.name || 'Profile'}
              width={56}
              height={56}
              className="h-full w-full object-cover"
            />
          </div>
          <div className="text-center">
            <p className="text-sm font-semibold text-foreground">
              {viewer?.name || 'AUPP Alumni'}
            </p>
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
