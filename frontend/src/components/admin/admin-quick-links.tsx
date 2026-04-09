'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { SectionCard } from '@/components/ui/section-card';
import { cn } from '@/lib/utils';

type MatchMode = 'exact' | 'section';

type AdminLink = {
  href: string;
  label: string;
  matchMode: MatchMode;
};

export const ADMIN_LINKS: readonly AdminLink[] = [
  { href: '/admin', label: 'Dashboard', matchMode: 'exact' },
  { href: '/admin/users', label: 'User Management', matchMode: 'section' },
  { href: '/admin/users/approvals', label: 'Approval Queue', matchMode: 'exact' },
  { href: '/admin/users/suspended', label: 'Suspended Accounts', matchMode: 'exact' },
  { href: '/admin/roles', label: 'Role Assignment', matchMode: 'exact' },
  { href: '/admin/moderation', label: 'Moderation Dashboard', matchMode: 'section' },
  { href: '/admin/moderation/flagged', label: 'Flagged Content', matchMode: 'section' },
  { href: '/admin/jobs/approvals', label: 'Job Approvals', matchMode: 'exact' },
  { href: '/admin/news', label: 'News Management', matchMode: 'section' },
  { href: '/admin/events', label: 'Events Management', matchMode: 'section' },
  { href: '/admin/reports', label: 'Reports Dashboard', matchMode: 'section' },
  { href: '/admin/reports/csr', label: 'CSR Participation', matchMode: 'exact' },
  { href: '/admin/settings', label: 'System Settings', matchMode: 'exact' },
  { href: '/admin/audit-log', label: 'Audit Log', matchMode: 'exact' },
];

const normalizePath = (path: string | null) => {
  if (!path) {
    return null;
  }

  if (path === '/') {
    return path;
  }

  return path.replace(/\/+$/, '');
};

const isSectionMatch = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

const isLinkMatch = (pathname: string, link: AdminLink) =>
  link.matchMode === 'section'
    ? isSectionMatch(pathname, link.href)
    : pathname === link.href;

export const getAdminQuickLinkStates = (pathname: string | null) => {
  const normalizedPathname = normalizePath(pathname);
  const activeHref =
    normalizedPathname
      ? ADMIN_LINKS.filter((link) => isLinkMatch(normalizedPathname, link)).sort(
          (left, right) => right.href.length - left.href.length
        )[0]?.href
      : null;

  return ADMIN_LINKS.map((link) => ({
    ...link,
    isActive: link.href === activeHref,
    isSectionOpen:
      activeHref !== null &&
      link.href !== activeHref &&
      activeHref.startsWith(`${link.href}/`),
  }));
};

export function AdminQuickLinksCard() {
  const pathname = usePathname();
  const links = getAdminQuickLinkStates(pathname);

  return (
    <SectionCard title="Quick Links" description="Jump between admin sections quickly.">
      <div className="space-y-1">
        {links.map((link) => {
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={link.isActive ? 'page' : undefined}
              className={cn(
                'flex rounded-lg px-3 py-2 text-sm transition-colors',
                link.isActive
                  ? 'bg-primary-50 text-primary-800'
                  : link.isSectionOpen
                    ? 'text-primary-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              )}
            >
              {link.label}
            </Link>
          );
        })}
      </div>
    </SectionCard>
  );
}
