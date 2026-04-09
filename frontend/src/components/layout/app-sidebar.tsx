'use client';

import { type CSSProperties, useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronLeft, ChevronRight } from 'lucide-react';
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
import { SidebarBrand } from '@/components/layout/sidebar-brand';
import auppLogo from '../../../public/images/aupp-logo.png';

export const SIDEBAR_COLLAPSED_WIDTH = 140;
export const SIDEBAR_EXPANDED_WIDTH = 304;

type AppSidebarProps = {
  collapsed: boolean;
  isMobileOpen: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
};

export function AppSidebar({
  collapsed,
  isMobileOpen,
  onToggleCollapse,
  onCloseMobile,
}: AppSidebarProps) {
  const pathname = usePathname();
  const { data: profileData } = useProfileMe();
  const role = profileData?.profile?.role || null;
  const sidebarStyle = {
    '--sidebar-width': `${collapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_EXPANDED_WIDTH}px`,
  } as CSSProperties;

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
  const roleLabel = role
    ? role
        .split(/[_-]/)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ')
    : null;

  const handleNavigate = () => {
    if (isMobileOpen) {
      onCloseMobile();
    }
  };

  const toggleButton = (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={onToggleCollapse}
      aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      className="hidden h-10 w-10 shrink-0 rounded-2xl border border-border/70 bg-background/80 text-muted-foreground shadow-sm backdrop-blur transition-[background-color,color,border-color,transform] duration-200 hover:-translate-y-0.5 hover:bg-accent/80 hover:text-foreground focus-visible:ring-primary-500 lg:inline-flex"
    >
      {collapsed ? (
        <ChevronRight className="h-4 w-4" />
      ) : (
        <ChevronLeft className="h-4 w-4" />
      )}
    </Button>
  );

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
        title={item.label}
        className={cn(
          'group relative flex min-h-11 items-center overflow-hidden rounded-2xl text-sm font-medium transition-[background-color,color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2',
          collapsed
            ? 'mx-auto w-[3.75rem] justify-center px-0'
            : 'gap-3 px-3 py-2.5',
          isActive
            ? 'bg-primary-50 text-primary-900 shadow-sm ring-1 ring-primary-100'
            : 'text-foreground hover:bg-accent/80'
        )}
      >
        <span
          className={cn(
            'absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-primary-700 transition-opacity',
            isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-40'
          )}
        />
        <Icon
          className={cn(
            'h-5 w-5 shrink-0',
            isActive ? 'text-primary-700' : 'text-muted-foreground'
          )}
        />
        <span className={cn('min-w-0 truncate', collapsed && 'hidden')}>
          {item.label}
        </span>
      </Link>
    );
  };

  const renderNavSection = (title: string, items: NavItem[]) => {
    if (!items.length) {
      return null;
    }

    return (
      <section key={title} className="space-y-2">
        <p
          className={cn(
            'px-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground',
            collapsed && 'hidden'
          )}
        >
          {title}
        </p>
        <div className="space-y-1.5">{items.map(renderNavLink)}</div>
      </section>
    );
  };

  return (
    <aside
      style={sidebarStyle}
      className={cn(
        'fixed inset-y-0 left-0 z-40 flex flex-col border-r border-border bg-background/95 shadow-sm backdrop-blur transition-[width,transform] duration-300',
        'w-[304px] lg:w-[var(--sidebar-width)]',
        isMobileOpen ? 'translate-x-0' : '-translate-x-full',
        'lg:translate-x-0'
      )}
      aria-label="Primary navigation"
    >
<<<<<<< HEAD
      <div
        className={cn(
          'flex items-center gap-3 px-4 py-4',
          collapsed && 'lg:justify-center lg:px-3 lg: '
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
=======
      <div className={cn('pb-4 pt-4', collapsed ? 'px-2' : 'px-3')}>
        <div
>>>>>>> a582b4827bdb9ccb795f24823532a74148c566b8
          className={cn(
            'rounded-[28px] border border-border/70 bg-gradient-to-b from-primary-50/70 via-background to-background shadow-sm',
            collapsed ? 'px-2 py-3' : 'px-3.5 py-3.5'
          )}
        >
          {collapsed ? (
            <div className="mx-auto flex w-full items-center justify-center gap-2">
              <SidebarBrand
                collapsed
                title="Alumni Connect"
                subtitle="AUPP alumni network"
                logoSrc={auppLogo}
                logoAlt="AUPP logo"
                onClick={handleNavigate}
              />
              <div className="flex size-10 shrink-0 items-center justify-center">
                {toggleButton}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-start gap-3">
                <SidebarBrand
                  collapsed={false}
                  title="Alumni Connect"
                  subtitle="AUPP alumni network"
                  logoSrc={auppLogo}
                  logoAlt="AUPP logo"
                  onClick={handleNavigate}
                  className="flex-1"
                />
                <div className="flex shrink-0 items-start justify-end pt-0.5">
                  {toggleButton}
                </div>
              </div>

              <p className="text-xs leading-5 text-muted-foreground">
                Stay close to alumni updates, opportunities, and community
                activity.
              </p>
            </div>
          )}
        </div>
      </div>

      <div className={cn('pb-4', collapsed ? 'px-3.5' : 'px-3')}>
        <ProfileLink
          username={viewer.username}
          onClick={handleNavigate}
          className={cn(
            'block rounded-2xl border border-border/70 bg-muted/30 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2',
            collapsed ? 'px-3.5 py-3' : 'px-3 py-3'
          )}
          title={viewer.displayName}
        >
          <span
            className={cn(
              'flex',
              collapsed
                ? 'flex-col items-center gap-2 text-center'
                : 'items-center gap-3'
            )}
          >
            <span
              className={cn(
                'relative block aspect-square shrink-0 overflow-hidden rounded-2xl bg-muted ring-1 ring-black/5',
                collapsed ? 'size-12' : 'size-11'
              )}
            >
              <Image
                src={getAvatarSrc(viewer.avatarUrl, viewer.avatarVersion)}
                alt={viewer.displayName}
                fill
                sizes={collapsed ? '48px' : '44px'}
                className="block object-cover object-center"
              />
            </span>
            <span className={cn('min-w-0 flex-1', collapsed && 'hidden')}>
              <span className="block truncate text-sm font-medium text-foreground">
                {viewer.displayName}
              </span>
              <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                {viewer.subtitle}
              </span>
            </span>
            {!collapsed && roleLabel ? (
              <span className="shrink-0 rounded-full bg-primary-50 px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-primary-700">
                {roleLabel}
              </span>
            ) : null}
          </span>
        </ProfileLink>
      </div>

      <nav
        className={cn(
          'flex min-h-0 flex-1 flex-col pb-4',
          collapsed ? 'px-3.5' : 'px-3'
        )}
      >
        <div
          className={cn(
            'min-h-0 flex-1 space-y-5 overflow-y-auto',
            collapsed ? 'px-0' : 'pr-1'
          )}
        >
          {renderNavSection('Quick links', quickLinks)}
          {renderNavSection('Networking shortcuts', networkingLinks)}
        </div>
        {showAdminSection ? (
          <div className="mt-4 border-t border-border/70 pt-4">
            {renderNavSection('Admin', adminLinks)}
          </div>
        ) : null}
      </nav>
    </aside>
  );
}
