'use client';
import React, { type ComponentType } from 'react';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  CalendarDays,
  LayoutGrid,
  ReceiptText,
  Shield,
  Tag,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

type QuickLink = {
  href: string;
  label: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
  adminOnly?: boolean;
};

const links: QuickLink[] = [
  {
    href: '/events-discounts',
    label: 'Overview',
    description: 'Feature home',
    icon: LayoutGrid,
  },
  {
    href: '/discounts',
    label: 'Discounts',
    description: 'Partner offers',
    icon: Tag,
  },
  {
    href: '/news?style=event',
    label: 'Events',
    description: 'Alumni events',
    icon: CalendarDays,
  },
  {
    href: '/events/registrations',
    label: 'My confirmations',
    description: 'Check-in codes',
    icon: ReceiptText,
  },
  {
    href: '/admin/events-discounts',
    label: 'Admin tools',
    description: 'Partners, offers, check-ins',
    icon: Shield,
    adminOnly: true,
  },
];

const isAdminRole = (role?: string | null) =>
  role === 'admin' || role === 'moderator';

export function EventsDiscountsQuickLinksCard({
  role,
  className,
}: {
  role?: string | null;
  className?: string;
}) {
  const pathname = usePathname();

  const visibleLinks = links.filter(
    (item) => !item.adminOnly || isAdminRole(role)
  );

  return (
    <Card
      className={cn(
        'rounded-xl border border-[#E5E7EB] shadow-none',
        className
      )}
    >
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-semibold text-slate-900">
          Quick links
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 pt-0">
        {visibleLinks.map((item) => {
          const Icon = item.icon;
          const targetPath = item.href.split('?')[0];
          const isActive =
            pathname === targetPath || pathname?.startsWith(`${targetPath}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center justify-between rounded-lg border px-3 py-2 text-sm transition-colors',
                isActive
                  ? 'border-primary-200 bg-primary-50 text-primary-800'
                  : 'border-[#E5E7EB] text-slate-700 hover:bg-slate-50'
              )}
            >
              <span className="inline-flex min-w-0 items-center gap-2">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="min-w-0 truncate font-medium">
                  {item.label}
                </span>
              </span>
              <span className="truncate pl-2 text-xs text-slate-500">
                {item.description}
              </span>
            </Link>
          );
        })}
      </CardContent>
    </Card>
  );
}
