'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { SectionCard } from '@/components/ui/section-card';
import { cn } from '@/lib/utils';

const ADMIN_LINKS = [
  { href: '/admin', label: 'Dashboard' },
  { href: '/admin/users', label: 'User Management' },
  { href: '/admin/users/approvals', label: 'Approval Queue' },
  { href: '/admin/users/suspended', label: 'Suspended Accounts' },
  { href: '/admin/roles', label: 'Role Assignment' },
  { href: '/admin/moderation', label: 'Moderation Dashboard' },
  { href: '/admin/moderation/flagged', label: 'Flagged Content' },
  { href: '/admin/jobs/approvals', label: 'Job Approvals' },
  { href: '/admin/news', label: 'News Management' },
  { href: '/admin/events', label: 'Events Management' },
  { href: '/admin/reports', label: 'Reports Dashboard' },
  { href: '/admin/reports/csr', label: 'CSR Participation' },
  { href: '/admin/settings', label: 'System Settings' },
  { href: '/admin/audit-log', label: 'Audit Log' },
] as const;

export function AdminQuickLinksCard() {
  const pathname = usePathname();

  return (
    <SectionCard title="Quick Links" description="Jump between admin sections quickly.">
      <div className="space-y-1">
        {ADMIN_LINKS.map((link) => {
          const isActive =
            pathname === link.href ||
            (link.href !== '/admin' && pathname?.startsWith(`${link.href}/`));
          return (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                'flex rounded-lg px-3 py-2 text-sm transition-colors',
                isActive
                  ? 'bg-primary-50 text-primary-800'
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
