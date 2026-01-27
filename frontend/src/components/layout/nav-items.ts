import {
  Briefcase,
  GraduationCap,
  Handshake,
  HeartHandshake,
  Home,
  MessagesSquare,
  Newspaper,
  Settings,
  Shield,
  Tag,
  Users,
} from 'lucide-react';

export type NavItem = {
  label: string;
  href: string;
  icon: typeof Home;
  match?: string[];
  group?: 'primary' | 'networking' | 'settings' | 'admin';
  adminOnly?: boolean;
};

export const navItems: NavItem[] = [
  { label: 'Home', href: '/home', icon: Home, group: 'primary' },
  {
    label: 'Alumni directory',
    href: '/directory',
    icon: Users,
    group: 'primary',
  },
  {
    label: 'Connections',
    href: '/connections',
    icon: Handshake,
    group: 'networking',
  },
  {
    label: 'Messaging hub',
    href: '/messages',
    icon: MessagesSquare,
    group: 'networking',
  },
  {
    label: 'News & events',
    href: '/news',
    icon: Newspaper,
    match: ['/news', '/events'],
    group: 'primary',
  },
  {
    label: 'Jobs board',
    href: '/jobs',
    icon: Briefcase,
    group: 'primary',
  },
  {
    label: 'Mentorship',
    href: '/mentorship',
    icon: GraduationCap,
    group: 'primary',
  },
  {
    label: 'CSR initiatives',
    href: '/csr',
    icon: HeartHandshake,
    group: 'primary',
  },
  {
    label: 'Discounts & partners',
    href: '/discounts',
    icon: Tag,
    group: 'primary',
  },
  {
    label: 'Profile settings',
    href: '/settings',
    icon: Settings,
    group: 'settings',
  },
  {
    label: 'Admin',
    href: '/admin',
    icon: Shield,
    group: 'admin',
    adminOnly: true,
  },
];
