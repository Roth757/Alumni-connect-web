'use client';

import React, { type ReactNode } from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

type ProfileLinkProps = {
  username?: string | null;
  className?: string;
  title?: string;
  onClick?: () => void;
  children: ReactNode;
};

export function ProfileLink({
  username,
  className,
  title,
  onClick,
  children,
}: ProfileLinkProps) {
  if (!username) {
    return (
      <span className={className} onClick={onClick}>
        {children}
      </span>
    );
  }

  return (
    <Link
      href={`/u/${encodeURIComponent(username)}`}
      className={cn('focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2', className)}
      title={title}
      onClick={onClick}
    >
      {children}
    </Link>
  );
}
