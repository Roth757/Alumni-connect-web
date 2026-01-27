'use client';

import Image from 'next/image';
import Link from 'next/link';
import auppLogo from '../../../public/images/aupp-logo.png'
import { usePathname } from 'next/navigation';
import { ChevronLeft, ChevronRight, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { navItems } from '@/components/layout/nav-items';
import { cn } from '@/lib/utils';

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
  const primaryLinks = navItems.filter((item) => item.group === 'primary');
  const networkingLinks = navItems.filter((item) => item.group === 'networking');
  const adminLinks = navItems.filter(
    (item) => item.group === 'admin' && !item.adminOnly
  );

  const handleNavigate = () => {
    if (isMobileOpen) {
      onCloseMobile();
    }
  };

  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-40 flex w-[260px] flex-col border-r border-border bg-background/95 shadow-sm backdrop-blur transition-all duration-300 lg:hidden',
        isMobileOpen ? 'translate-x-0' : '-translate-x-full',
        collapsed ? 'lg:w-[72px]' : 'lg:w-[260px]'
      )}
      aria-label="Primary navigation"
    >
      <div
        className={cn(
          'flex items-center gap-3 px-4 py-4',
          collapsed && 'lg:justify-center'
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

      <nav className="flex-1 overflow-y-auto px-3 pb-4">
        <div className="space-y-4">
          <div>
            <p className="px-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Quick links
            </p>
            <div className="mt-2 space-y-1">
              {primaryLinks.map((item) => {
                const Icon = item.icon;
                const matchPaths = item.match ?? [item.href];
                const isActive = matchPaths.some(
                  (path) => pathname === path || pathname?.startsWith(`${path}/`)
                );
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={handleNavigate}
                    aria-label={item.label}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2',
                      isActive
                        ? 'bg-primary-50 text-primary-900'
                        : 'hover:bg-accent',
                      collapsed && 'lg:justify-center lg:px-2'
                    )}
                  >
                    <span
                      className={cn(
                        'absolute left-0 top-0 h-full w-1 rounded-r-xl bg-primary-700 transition-opacity',
                        isActive
                          ? 'opacity-100'
                          : 'opacity-0 group-hover:opacity-40'
                      )}
                    />
                    <Icon
                      className={cn(
                        'h-5 w-5',
                        isActive ? 'text-primary-700' : 'text-muted-foreground'
                      )}
                    />
                    <span
                      className={cn(
                        'transition-opacity',
                        collapsed && 'lg:hidden'
                      )}
                    >
                      {item.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>

          <div>
            <p className="px-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Networking hub
            </p>
            <div className="mt-2 space-y-1">
              {networkingLinks.map((item) => {
                const Icon = item.icon;
                const matchPaths = item.match ?? [item.href];
                const isActive = matchPaths.some(
                  (path) => pathname === path || pathname?.startsWith(`${path}/`)
                );
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={handleNavigate}
                    aria-label={item.label}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2',
                      isActive
                        ? 'bg-primary-50 text-primary-900'
                        : 'hover:bg-accent',
                      collapsed && 'lg:justify-center lg:px-2'
                    )}
                  >
                    <span
                      className={cn(
                        'absolute left-0 top-0 h-full w-1 rounded-r-xl bg-primary-700 transition-opacity',
                        isActive
                          ? 'opacity-100'
                          : 'opacity-0 group-hover:opacity-40'
                      )}
                    />
                    <Icon
                      className={cn(
                        'h-5 w-5',
                        isActive ? 'text-primary-700' : 'text-muted-foreground'
                      )}
                    />
                    <span
                      className={cn(
                        'transition-opacity',
                        collapsed && 'lg:hidden'
                      )}
                    >
                      {item.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>

          {adminLinks.length > 0 ? (
            <div>
              <p className="px-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Admin
              </p>
              <div className="mt-2 space-y-1">
                {adminLinks.map((item) => {
                  const Icon = item.icon;
                  const matchPaths = item.match ?? [item.href];
                  const isActive = matchPaths.some(
                    (path) => pathname === path || pathname?.startsWith(`${path}/`)
                  );
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={handleNavigate}
                      aria-label={item.label}
                      aria-current={isActive ? 'page' : undefined}
                      className={cn(
                        'group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2',
                        isActive
                          ? 'bg-primary-50 text-primary-900'
                          : 'hover:bg-accent',
                        collapsed && 'lg:justify-center lg:px-2'
                      )}
                    >
                      <span
                        className={cn(
                          'absolute left-0 top-0 h-full w-1 rounded-r-xl bg-primary-700 transition-opacity',
                          isActive
                            ? 'opacity-100'
                            : 'opacity-0 group-hover:opacity-40'
                        )}
                      />
                      <Icon
                        className={cn(
                          'h-5 w-5',
                          isActive ? 'text-primary-700' : 'text-muted-foreground'
                        )}
                      />
                      <span
                        className={cn(
                          'transition-opacity',
                          collapsed && 'lg:hidden'
                        )}
                      >
                        {item.label}
                      </span>
                    </Link>
                  );
                })}
              </div>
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
