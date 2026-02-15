'use client';

import { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type MessagingLayoutProps = {
  leftColumn: ReactNode;
  centerColumn: ReactNode;
  rightColumn: ReactNode;
  showThreadOnMobile: boolean;
  showDesktopRightColumn: boolean;
};

export function MessagingLayout({
  leftColumn,
  centerColumn,
  rightColumn,
  showThreadOnMobile,
  showDesktopRightColumn,
}: MessagingLayoutProps) {
  return (
    <div className="h-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex h-full">
        <section
          className={cn(
            'h-full w-full min-[900px]:w-[340px] min-[900px]:shrink-0 min-[900px]:border-r min-[900px]:border-slate-200',
            showThreadOnMobile ? 'hidden min-[900px]:block' : 'block'
          )}
          aria-label="Conversation list"
        >
          {leftColumn}
        </section>

        <section
          className={cn(
            'h-full w-full min-[900px]:flex-1',
            showThreadOnMobile ? 'block' : 'hidden min-[900px]:block'
          )}
          aria-label="Chat thread"
        >
          {centerColumn}
        </section>

        {showDesktopRightColumn ? (
          <aside
            className="hidden h-full w-[340px] shrink-0 border-l border-slate-200 min-[1200px]:block"
            aria-label="Conversation details"
          >
            {rightColumn}
          </aside>
        ) : null}
      </div>
    </div>
  );
}
