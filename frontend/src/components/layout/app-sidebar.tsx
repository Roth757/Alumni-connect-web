'use client';

import { useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronLeft, ChevronRight, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  getNavItemsByGroup,
  isAdminRole,
  isNavItemActive,
  type NavItem,
} from '@/components/layout/nav-items';
import { useProfileMe } from '@/lib/hooks/use-profile-me';
import { ProfileLink } from '@/components/profile/profile-link';
import { getAvatarSrc } from '@/lib/identity';
import { cn } from '@/lib/utils';
import auppLogo from '../../../public/images/aupp-logo.png';

type AppSidebarProps = {
  collapsed: boolean;
  isMobileOpen: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onLogout: () => void;
};

export function AppSidebar({
  collapsed,
  isMobileOpen,
  onToggleCollapse,
  onCloseMobile,
  onLogout,
}: AppSidebarProps) {
  const pathname = usePathname();
  const { data: profileData } = useProfileMe();
  const role = profileData?.profile?.role || null;

  const quickLinks = useMemo(
    () => getNavItemsByGroup('quick-links', role),
    [role]
  );
  const networkingLinks = useMemo(
    () => getNavItemsByGroup('networking', role),
    [role]
  );
  const adminLinks = useMemo(() => getNavItemsByGroup('admin', role), [role]);

  const viewer = useMemo(() => {
    const username = profileData?.user?.username || undefined;
    const fullName = `${profileData?.user?.first_name || ''} ${
      profileData?.user?.last_name || ''
    }`.trim();
    return {
      username,
      displayName: fullName || username || 'AUPP alumni',
      subtitle:
        profileData?.profile?.current_occupation ||
        (username ? `@${username}` : 'Stay connected with your cohort'),
      avatarUrl: profileData?.profile?.profile_picture_url || undefined,
      avatarVersion: profileData?.profile?.avatar_version ?? null,
    };
  }, [profileData]);

  const showAdminSection = isAdminRole(role) && adminLinks.length > 0;

  const handleNavigate = () => {
    if (isMobileOpen) {
      onCloseMobile();
    }
  };

  const renderNavLink = (item: NavItem) => {
    const Icon = item.icon;
    const isActive = isNavItemActive(item, pathname);
    return (
      <Link
        key={item.id}
        href={item.href}
        onClick={handleNavigate}
        aria-label={item.label}
        aria-current={isActive ? 'page' : undefined}
        className={cn(
          'group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2',
          isActive ? 'bg-primary-50 text-primary-900' : 'hover:bg-accent',
          collapsed && 'lg:justify-center lg:px-2'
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
            'h-5 w-5',
            isActive ? 'text-primary-700' : 'text-muted-foreground'
          )}
        />
        <span className={cn('truncate', collapsed && 'lg:hidden')}>{item.label}</span>
      </Link>
    );
  };

  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-40 flex flex-col border-r border-border bg-background/95 shadow-sm backdrop-blur transition-[width,transform] duration-300',
        collapsed ? 'w-[84px]' : 'w-[280px]',
        isMobileOpen ? 'translate-x-0' : '-translate-x-full',
        'lg:translate-x-0'
      )}
      aria-label="Primary navigation"
    >
      <div
        className={cn(
          'flex items-center gap-3 px-4 py-4',
          collapsed && 'lg:justify-center lg:px-3'
        )}
      >
        <Link
          href="/home"
          className="flex items-center gap-3"
          onClick={handleNavigate}
          aria-label="Alumni Connect dashboard"
        >
          <Image
            src={auppLogo}
            alt="AUPP Logo"
            width={40}
            height={40}
            className="h-10 w-10"
          />
          <div className={cn('flex flex-col', collapsed && 'lg:hidden')}>
            <span className="text-sm font-semibold text-primary-800">
              Alumni Connect
            </span>
            <span className="text-xs text-slate-500">AUPP</span>
          </div>
        </Link>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className={cn(
            'ml-auto hidden text-muted-foreground hover:bg-accent lg:inline-flex',
            collapsed && 'lg:ml-0'
          )}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </Button>
      </div>

      <div className="px-3 pb-3">
        <ProfileLink
          username={viewer.username}
          onClick={handleNavigate}
          className={cn(
            'flex items-center gap-3 rounded-xl border border-border bg-muted/40 px-3 py-2 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2',
            collapsed && 'lg:justify-center lg:px-2'
          )}
          title={viewer.displayName}
        >
          <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full bg-muted">
            <Image
              src={getAvatarSrc(viewer.avatarUrl, viewer.avatarVersion)}
              alt={viewer.displayName}
              fill
              sizes="40px"
              className="object-cover"
            />
          </span>
          <span className={cn('min-w-0', collapsed && 'lg:hidden')}>
            <span className="block truncate text-sm font-medium text-foreground">
              {viewer.displayName}
            </span>
            <span className="block truncate text-xs text-muted-foreground">
              {viewer.subtitle}
            </span>
          </span>
        </ProfileLink>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-4">
        <div className="space-y-4">
          <div>
            <p
              className={cn(
                'px-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground',
                collapsed && 'lg:hidden'
              )}
            >
              Quick links
            </p>
            <div className="mt-2 space-y-1">{quickLinks.map(renderNavLink)}</div>
          </div>

          {networkingLinks.length ? (
            <div>
              <p
                className={cn(
                  'px-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground',
                  collapsed && 'lg:hidden'
                )}
              >
                Networking shortcuts
              </p>
              <div className="mt-2 space-y-1">{networkingLinks.map(renderNavLink)}</div>
            </div>
          ) : null}

          {showAdminSection ? (
            <div>
              <p
                className={cn(
                  'px-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground',
                  collapsed && 'lg:hidden'
                )}
              >
                Admin
              </p>
              <div className="mt-2 space-y-1">{adminLinks.map(renderNavLink)}</div>
            </div>
          ) : null}
        </div>
      </nav>

      <div
        className={cn(
          'border-t border-border px-3 py-4',
          collapsed && 'lg:px-2'
        )}
      >
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            onLogout();
            onCloseMobile();
          }}
          aria-label="Logout"
          className={cn(
            'w-full justify-start gap-3 border-border text-foreground hover:bg-accent',
            collapsed && 'lg:justify-center lg:px-0'
          )}
        >
          <LogOut className="h-4 w-4" />
          <span className={cn(collapsed && 'lg:hidden')}>Logout</span>
        </Button>
      </div>
    </aside>
  );
}
