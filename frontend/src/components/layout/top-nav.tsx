'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bell,
  Briefcase,
  Calendar,
  ChevronDown,
  GraduationCap,
  Home,
  LogOut,
  Menu,
  MessagesSquare,
  Moon,
  Search,
  Settings,
  Sun,
  Tag,
  UserRound,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ProfileLink } from '@/components/profile/profile-link';
import {
  getAvatarSrc,
  getCurrentUserIdentity,
  subscribeIdentityUpdates,
  type UserIdentity,
} from '@/lib/identity';
import { useTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';

type TopNavProps = {
  onMenuClick: () => void;
  onLogout: () => void;
  showMenuButton?: boolean;
  searchSlot?: React.ReactNode;
};

const centerNavItems = [
  { label: 'Home', href: '/home', icon: Home, match: ['/home', '/news'] },
  { label: 'Alumni directory', href: '/directory', icon: Users, match: ['/directory', '/network'] },
  { label: 'Jobs board', href: '/jobs', icon: Briefcase },
  { label: 'Events', href: '/events', icon: Calendar },
  { label: 'Mentorship', href: '/mentorship', icon: GraduationCap },
  { label: 'Discounts & partners', href: '/discounts', icon: Tag },
];

const actionItems = [
  { label: 'Messages', href: '/messaging', icon: MessagesSquare },
  { label: 'Notifications', href: '/notifications', icon: Bell },
];

export function TopNav({
  onMenuClick,
  onLogout,
  showMenuButton = true,
  searchSlot,
}: TopNavProps) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [viewer, setViewer] = useState<UserIdentity | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let isActive = true;

    const loadProfile = async () => {
      try {
        const identity = await getCurrentUserIdentity();
        if (!isActive) return;
        setViewer(identity);
      } catch {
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
  }, []);

  useEffect(() => {
    return subscribeIdentityUpdates((nextIdentity) => {
      setViewer(nextIdentity);
    });
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMenuOpen(false);
        setIsSearchOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    setIsMenuOpen(false);
    setIsSearchOpen(false);
  }, [pathname]);

  const isActivePath = (href: string, match?: string[]) => {
    const paths = match ?? [href];
    return paths.some((path) => pathname === path || pathname?.startsWith(`${path}/`));
  };

  const searchField = useMemo(() => {
    if (searchSlot) return searchSlot;

    return (
      // IMPORTANT: wrapper controls width, input is w-full (no double w-[...] on input)
      <div className="relative w-[240px] md:w-[260px] lg:w-[280px] max-w-[280px]">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          placeholder="Search alumni, jobs, posts"
          aria-label="Search alumni, jobs, posts"
          className="h-10 w-full truncate rounded-full border-border/60 bg-muted/40 pl-9 pr-3 text-sm placeholder:truncate focus-visible:ring-primary-500"
        />
      </div>
    );
  }, [searchSlot]);

  return (
    <header className="sticky top-0 z-20 w-full border-b border-border bg-background/95 shadow-sm backdrop-blur">
      {/* 
        KEY FIX:
        - On lg+: fixed left/right columns => center nav is centered on the SCREEN
        - On mobile: 2 cols (left content + right actions)
      */}
      <div className="grid h-16 grid-cols-[1fr_auto] items-center px-6 lg:grid-cols-[420px_1fr_360px]">
        {/* LEFT */}
        <div className="flex min-w-0 items-center gap-2">
          <Link href="/home" className="flex items-center gap-2" aria-label="AUPP Alumni home">
            <Image
              src="/images/aupp-logo.png"
              alt="AUPP Alumni"
              width={36}
              height={36}
              className="h-9 w-9 shrink-0 rounded-full bg-white p-1"
            />
            <span className="hidden whitespace-nowrap text-sm font-semibold leading-none text-foreground sm:inline-flex">
              AUPP Alumni
            </span>
          </Link>

          {/* desktop search */}
          <div className="hidden lg:flex">{searchField}</div>

          {/* mobile search button */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setIsSearchOpen((prev) => !prev)}
            aria-label="Open search"
            aria-expanded={isSearchOpen}
            className="h-10 w-10 lg:hidden"
          >
            <Search className="h-5 w-5" />
          </Button>
        </div>

        {/* CENTER */}
        <div className="hidden lg:flex items-center justify-center">
          <nav className="flex items-center gap-3" aria-label="Primary">
            {centerNavItems.map((item) => {
              const active = isActivePath(item.href, item.match);
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-label={item.label}
                  aria-current={active ? 'page' : undefined}
                  title={item.label}
                  className={cn(
                    'group relative flex h-10 w-10 items-center justify-center rounded-xl text-muted-foreground transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2',
                    active ? 'bg-primary-50 text-primary-700' : 'hover:bg-muted/60 hover:text-foreground'
                  )}
                >
                  <Icon className="h-[22px] w-[22px]" />
                  <span
                    className={cn(
                      'absolute bottom-1.5 left-1/2 h-[3px] w-[22px] -translate-x-1/2 rounded-full bg-primary-600 transition-opacity',
                      active ? 'opacity-100' : 'opacity-0 group-hover:opacity-40'
                    )}
                  />
                </Link>
              );
            })}
          </nav>
        </div>

        {/* RIGHT */}
        <div className="flex items-center justify-end gap-3">
          {showMenuButton ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onMenuClick}
              aria-label="Open navigation menu"
              className="h-10 w-10 lg:hidden"
            >
              <Menu className="h-[22px] w-[22px]" />
            </Button>
          ) : null}

          {actionItems.map((item) => {
            const active = isActivePath(item.href);
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.label}
                title={item.label}
                className={cn(
                  'flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2',
                  active ? 'bg-primary-50 text-primary-700' : 'bg-muted/40 hover:bg-muted/60 hover:text-foreground'
                )}
              >
                <Icon className="h-[22px] w-[22px]" />
              </Link>
            );
          })}

          <div className="relative flex items-center gap-1" ref={menuRef}>
            <ProfileLink
              username={viewer?.username}
              className="flex h-10 items-center gap-2 rounded-full border border-border bg-muted/30 px-2 py-1 text-sm font-medium text-foreground transition-colors hover:bg-muted/60"
              title="View profile"
            >
              <span className="relative h-7 w-7 overflow-hidden rounded-full bg-muted">
                <Image
                  src={getAvatarSrc(viewer?.avatarUrl, viewer?.avatarVersion)}
                  alt={viewer?.displayName || 'Profile'}
                  fill
                  sizes="28px"
                  className="object-cover"
                />
              </span>
              <span className="hidden whitespace-nowrap text-sm sm:inline-flex">
                {viewer?.displayName?.split(' ')[0] || 'Profile'}
              </span>
            </ProfileLink>
            <button
              type="button"
              onClick={() => setIsMenuOpen((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={isMenuOpen}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-muted/30 text-muted-foreground transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
            >
              <ChevronDown className="h-4 w-4" />
            </button>

            {isMenuOpen ? (
              <div
                role="menu"
                className="absolute right-0 top-full mt-2 w-56 rounded-xl border border-border bg-background p-2 shadow-lg"
              >
                <ProfileLink
                  username={viewer?.username}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-foreground transition-colors hover:bg-accent"
                  title="View profile"
                >
                  <UserRound className="h-4 w-4 text-muted-foreground" />
                  View profile
                </ProfileLink>
                <Link
                  href="/settings"
                  role="menuitem"
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
                >
                  <UserRound className="h-4 w-4 text-muted-foreground" />
                  Profile / Dashboard
                </Link>
                <Link
                  href="/settings?tab=preferences"
                  role="menuitem"
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
                >
                  <Settings className="h-4 w-4 text-muted-foreground" />
                  Settings
                </Link>
                <button
                  type="button"
                  role="menuitem"
                  onClick={toggleTheme}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
                >
                  {theme === 'dark' ? (
                    <Sun className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <Moon className="h-4 w-4 text-muted-foreground" />
                  )}
                  Switch to {theme === 'dark' ? 'light' : 'dark'} mode
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={onLogout}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive focus-visible:ring-offset-2"
                >
                  <LogOut className="h-4 w-4" />
                  Logout
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Mobile search drop-down */}
      {isSearchOpen ? (
        <div className="border-t border-border bg-background px-6 pb-3 pt-2 lg:hidden">
          {searchField}
        </div>
      ) : null}
    </header>
  );
}
