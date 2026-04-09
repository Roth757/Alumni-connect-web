'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Briefcase,
  GraduationCap,
  HeartHandshake,
  MessagesSquare,
  Newspaper,
  Settings,
  Shield,
  Tag,
  Users,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ProfileLink } from '@/components/profile/profile-link';
import { getAvatarSrc } from '@/lib/identity';
import { cn } from '@/lib/utils';

type SidebarProps = {
  isAdmin: boolean;
  viewer?: {
    name: string;
    username?: string;
    roleLabel?: string;
    currentOccupation?: string;
    profilePictureUrl?: string;
    profilePictureVersion?: number | string | null;
  } | null;
};

export function Sidebar({ isAdmin, viewer }: SidebarProps) {
  const pathname = usePathname();

  const links = [
    { href: '/directory', label: 'Alumni directory', icon: Users },
    { href: '/news', label: 'News & events', icon: Newspaper },
    { href: '/jobs', label: 'Jobs', icon: Briefcase },
    { href: '/mentorship', label: 'Mentorship', icon: GraduationCap },
    { href: '/csr', label: 'CSR', icon: HeartHandshake },
    { href: '/events-discounts', label: 'Discounts', icon: Tag },
    { href: '/settings', label: 'Settings', icon: Settings },
  ];

  const isActive = (href: string) =>
    pathname === href || pathname?.startsWith(`${href}/`);

  const linkClasses = (active: boolean) =>
    cn(
      'flex items-center gap-2 rounded-lg px-2 py-2 text-sm transition-colors',
      active
        ? 'bg-primary-50 text-primary-900'
        : 'text-slate-700 hover:bg-slate-100'
    );

  const hubLinkClasses = (active: boolean) =>
    cn(
      'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
      active
        ? 'border-primary-200 bg-primary-50 text-primary-700'
        : 'border-[#E5E7EB] text-slate-500 hover:border-primary-200 hover:text-primary-700'
    );

  return (
    <div className="space-y-4">
      <Card variant="panel">
        <CardContent className="p-5">
          <div className="flex items-center gap-3">
            <ProfileLink
              username={viewer?.username}
              className="h-12 w-12 overflow-hidden rounded-full border border-[#E5E7EB] bg-white"
              title={viewer?.name || 'Profile'}
            >
              <Image
                src={getAvatarSrc(
                  viewer?.profilePictureUrl,
                  viewer?.profilePictureVersion
                )}
                alt={viewer?.name || 'Profile'}
                width={48}
                height={48}
                className="h-full w-full object-cover"
              />
            </ProfileLink>
            <div className="min-w-0">
              <ProfileLink
                username={viewer?.username}
                className="block truncate text-sm font-semibold text-slate-900"
                title={viewer?.name || 'Profile'}
              >
                {viewer?.name || 'AUPP Alumni'}
              </ProfileLink>
              <p className="truncate text-xs text-slate-500">
                {viewer?.currentOccupation || 'Stay connected with your cohort'}
              </p>
              {viewer?.roleLabel ? (
                <p className="mt-1 truncate text-xs font-medium text-primary-700">
                  {viewer.roleLabel}
                </p>
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card variant="panel" className="h-fit">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">
            Quick links
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1">
            {links.map((item) => {
              const active = isActive(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  className={linkClasses(active)}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                >
                  <Icon
                    className={cn(
                      'h-4 w-4',
                      active ? 'text-primary-700' : 'text-slate-500'
                    )}
                  />
                  {item.label}
                </Link>
              );
            })}
          </div>

          <div className="rounded-lg border border-[#E5E7EB] p-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <MessagesSquare className="h-4 w-4 text-slate-400" />
              Networking hub
            </div>
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              <Link
                href="/messaging"
                className={hubLinkClasses(isActive('/messaging'))}
              >
                Messages
              </Link>
              <Link
                href="/network?tab=connections"
                className={hubLinkClasses(isActive('/network'))}
              >
                Connections
              </Link>
            </div>
          </div>

          {isAdmin ? (
            // TODO: Point this to the dedicated admin console route once available.
            <Link className={linkClasses(isActive('/admin'))} href="/admin">
              <Shield
                className={cn(
                  'h-4 w-4',
                  isActive('/admin') ? 'text-primary-700' : 'text-slate-500'
                )}
              />
              Admin
            </Link>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
