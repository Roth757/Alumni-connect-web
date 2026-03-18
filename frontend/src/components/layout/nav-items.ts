import {
  Briefcase,
  type LucideIcon,
  GraduationCap,
  Handshake,
  HeartHandshake,
  Home,
  LayoutDashboard,
  MessagesSquare,
  Newspaper,
  Settings,
  Shield,
  Tag,
  Users,
} from 'lucide-react';
import type { UserRole } from '@/types';

export type NavItem = {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  match?: string[];
  group: 'quick-links' | 'networking' | 'admin';
  roles?: UserRole[];
};

export const navItems: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    href: '/dashboard',
    icon: LayoutDashboard,
    group: 'quick-links',
  },
  {
    id: 'home',
    label: 'Home',
    href: '/home',
    icon: Home,
    group: 'quick-links',
  },
  {
    id: 'directory',
    label: 'Alumni directory',
    href: '/directory',
    icon: Users,
    match: ['/directory', '/profile', '/u'],
    group: 'quick-links',
  },
  {
    id: 'news-events',
    label: 'News & events',
    href: '/news',
    icon: Newspaper,
    match: ['/news', '/events', '/posts', '/articles'],
    group: 'quick-links',
  },
  {
    id: 'jobs',
    label: 'Jobs',
    href: '/jobs',
    icon: Briefcase,
    group: 'quick-links',
  },
  {
    id: 'mentorship',
    label: 'Mentorship',
    href: '/mentorship',
    icon: GraduationCap,
    group: 'quick-links',
  },
  {
    id: 'csr',
    label: 'CSR',
    href: '/csr',
    icon: HeartHandshake,
    group: 'quick-links',
  },
  {
    id: 'events-discounts',
    label: 'Events & discounts',
    href: '/events-discounts',
    icon: Tag,
    match: ['/events-discounts', '/discounts', '/events/registrations', '/admin/events-discounts'],
    group: 'quick-links',
  },
  {
    id: 'networking-hub',
    label: 'Networking hub',
    href: '/network',
    icon: Handshake,
    match: ['/network', '/messaging', '/messages', '/connections'],
    group: 'quick-links',
  },
  {
    id: 'settings',
    label: 'Settings',
    href: '/settings',
    icon: Settings,
    group: 'quick-links',
  },
  {
    id: 'messages',
    label: 'Messages',
    href: '/messaging',
    icon: MessagesSquare,
    match: ['/messaging', '/messages'],
    group: 'networking',
  },
  {
    id: 'connections',
    label: 'Connections',
    href: '/network?tab=connections',
    icon: Users,
    match: ['/network', '/connections'],
    group: 'networking',
  },
  {
    id: 'admin-panel',
    label: 'Admin panel',
    href: '/admin',
    icon: Shield,
    roles: ['admin', 'moderator'],
    group: 'admin',
  },
];

const normalizePath = (path: string) => path.split('?')[0] || path;

export const isAdminRole = (role?: UserRole | string | null) =>
  role === 'admin' || role === 'moderator';

export const isNavItemVisibleForRole = (
  item: NavItem,
  role?: UserRole | string | null
) => {
  if (!item.roles?.length) {
    return true;
  }
  if (!role) {
    return false;
  }
  return item.roles.includes(role as UserRole);
};

export const getNavItemsByGroup = (
  group: NavItem['group'],
  role?: UserRole | string | null
) => {
  return navItems.filter(
    (item) => item.group === group && isNavItemVisibleForRole(item, role)
  );
};

export const isNavItemActive = (item: NavItem, pathname: string | null) => {
  const matchPaths = (item.match?.length ? item.match : [item.href]).map(normalizePath);
  return matchPaths.some(
    (path) => pathname === path || pathname?.startsWith(`${path}/`)
  );
};
