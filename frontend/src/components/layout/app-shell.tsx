'use client';

import { type CSSProperties, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { TopNav } from '@/components/layout/top-nav';
import {
  AppSidebar,
  SIDEBAR_COLLAPSED_WIDTH,
  SIDEBAR_EXPANDED_WIDTH,
} from '@/components/layout/app-sidebar';
import { SiteHeader } from '@/components/layout/site-header';
import { cn } from '@/lib/utils';

type AppShellProps = {
  title: string;
  searchSlot?: React.ReactNode;
  children: React.ReactNode;
  hideSidebar?: boolean;
};

export function AppShell({
  title: _title,
  searchSlot,
  children,
  hideSidebar = false,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { isAuthenticated, logout } = useAuth();
  const shouldCollapseSidebar = pathname !== '/home';
  const [isCollapsed, setIsCollapsed] = useState(shouldCollapseSidebar);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const sidebarDesktopWidth = hideSidebar
    ? 0
    : isCollapsed
    ? SIDEBAR_COLLAPSED_WIDTH
    : SIDEBAR_EXPANDED_WIDTH;
  const shellStyle = {
    '--sidebar-offset': `${sidebarDesktopWidth}px`,
  } as CSSProperties;

  useEffect(() => {
    setIsCollapsed(shouldCollapseSidebar);
  }, [shouldCollapseSidebar]);

  const handleLogout = () => {
    logout();
    setIsMobileOpen(false);
    router.replace('/login');
  };

  if (!isAuthenticated) {
    return (
      <main className="min-h-screen bg-background">
        <SiteHeader fixed />
        <div className="pt-24">{children}</div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-background" style={shellStyle}>
      {!hideSidebar ? (
        <>
          <AppSidebar
            collapsed={isCollapsed}
            isMobileOpen={isMobileOpen}
            onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
            onCloseMobile={() => setIsMobileOpen(false)}
          />
          {isMobileOpen ? (
            <div
              className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
              role="presentation"
              onClick={() => setIsMobileOpen(false)}
            />
          ) : null}
        </>
      ) : null}
      <div
        className={cn(
          'flex min-h-screen flex-col transition-[padding-left] duration-300 lg:pl-[var(--sidebar-offset)]'
        )}
      >
        <TopNav
          searchSlot={searchSlot}
          onMenuClick={() => setIsMobileOpen(true)}
          onLogout={handleLogout}
          showMenuButton={!hideSidebar}
        />
        <main className="flex-1 px-0 pb-10 pt-6">{children}</main>
      </div>
    </div>
  );
}
