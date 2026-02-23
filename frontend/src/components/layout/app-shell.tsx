'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { TopNav } from '@/components/layout/top-nav';
import { AppSidebar } from '@/components/layout/app-sidebar';
import { SiteHeader } from '@/components/layout/site-header';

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
  const router = useRouter();
  const { isAuthenticated, logout } = useAuth();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);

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
    <div className="min-h-screen bg-background">
      {!hideSidebar ? (
        <>
          <AppSidebar
            collapsed={isCollapsed}
            isMobileOpen={isMobileOpen}
            onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
            onCloseMobile={() => setIsMobileOpen(false)}
            onLogout={handleLogout}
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
      <div className="flex min-h-screen flex-col">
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
