'use client';

import Image, { type StaticImageData } from 'next/image';
import Link from 'next/link';
import { cn } from '@/lib/utils';

type SidebarBrandProps = {
  collapsed: boolean;
  title: string;
  subtitle: string;
  href?: string;
  onClick?: () => void;
  logoSrc?: string | StaticImageData | null;
  logoAlt?: string;
  initials?: string;
  className?: string;
};

export function SidebarBrand({
  collapsed,
  title,
  subtitle,
  href = '/home',
  onClick,
  logoSrc,
  logoAlt = 'App logo',
  initials = 'AC',
  className,
}: SidebarBrandProps) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-label={title}
      title={title}
      className={cn(
        'group flex min-w-0 items-center transition-transform duration-200 hover:-translate-y-0.5',
        collapsed ? 'flex-none justify-center' : 'gap-3',
        className
      )}
    >
      <span className="relative flex aspect-square size-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border/60 bg-white shadow-sm ring-1 ring-black/5 dark:border-white/10 dark:bg-white">
        {logoSrc ? (
          <Image
            src={logoSrc}
            alt={logoAlt}
            fill
            priority
            sizes="56px"
            className="block object-contain object-center p-3"
          />
        ) : (
          <span className="text-sm font-semibold uppercase tracking-[0.22em] text-primary-900">
            {initials}
          </span>
        )}
      </span>

      <span className={cn('min-w-0 flex-1', collapsed && 'hidden')}>
        <span className="block truncate text-sm font-semibold tracking-[-0.01em] text-primary-900">
          {title}
        </span>
        <span className="block truncate text-xs font-medium text-muted-foreground">
          {subtitle}
        </span>
      </span>
    </Link>
  );
}
