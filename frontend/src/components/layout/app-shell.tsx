'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';
import { AppHeader } from '@/components/layout/app-header';
import { AppSidebar } from '@/components/layout/app-sidebar';
import { SiteHeader } from '@/components/layout/site-header';

type AppShellProps = {
  title: string;
  searchSlot?: React.ReactNode;
  children: React.ReactNode;
};

export function AppShell({ title, searchSlot, children }: AppShellProps) {
  const router = useRouter();
  const { isAuthenticated, logout } = useAuth();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    setIsMobileOpen(false);
    router.push('/');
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
      <div
        className={cn(
          'flex min-h-screen flex-col transition-[padding] duration-300',
          isCollapsed ? 'lg:pl-[72px]' : 'lg:pl-[260px]'
        )}
      >
        <AppHeader
          title={title}
          searchSlot={searchSlot}
          onMenuClick={() => setIsMobileOpen(true)}
          onLogout={handleLogout}
        />
        <main className="flex-1 px-0 pb-10 pt-6">{children}</main>
      </div>
    </div>
  );
}
