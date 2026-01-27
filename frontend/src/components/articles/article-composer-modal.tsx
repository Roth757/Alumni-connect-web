'use client';

import type { MouseEvent, ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type ArticleComposerModalProps = {
  headerLeft: ReactNode;
  headerCenter?: ReactNode;
  onClose: () => void;
  onBackdropClick?: () => void;
  actionLeft?: ReactNode;
  actionRight?: ReactNode;
  children: ReactNode;
  drawer?: ReactNode;
  mobileDrawer?: ReactNode;
  isMobileDrawerOpen?: boolean;
  onMobileDrawerClose?: () => void;
  className?: string;
};

export function ArticleComposerModal({
  headerLeft,
  headerCenter,
  onClose,
  onBackdropClick,
  actionLeft,
  actionRight,
  children,
  drawer,
  mobileDrawer,
  isMobileDrawerOpen = false,
  onMobileDrawerClose,
  className,
}: ArticleComposerModalProps) {
  const handleBackdropMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) {
      return;
    }
    if (onBackdropClick) {
      onBackdropClick();
    } else {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4"
      onMouseDown={handleBackdropMouseDown}
    >
      <div
        className={cn(
          'relative flex h-[85vh] w-full max-w-[860px] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-black/10 lg:min-w-[720px]',
          className
        )}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between border-b border-border/60 bg-white px-5 py-4">
          <div className="flex min-w-0 items-center gap-3 text-sm font-semibold text-foreground">
            {headerLeft}
          </div>
          <div className="flex min-w-0 flex-1 items-center justify-center">
            {headerCenter}
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Close editor"
            className="h-9 w-9 text-muted-foreground"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="flex items-center justify-between border-b border-border/60 bg-white px-5 py-3">
          <div className="flex items-center gap-2">{actionLeft}</div>
          <div className="flex items-center gap-2">{actionRight}</div>
        </div>

        <div className="flex min-h-0 flex-1">
          <div className="min-w-0 flex-1 overflow-y-auto px-6 py-6">
            {children}
          </div>
          {drawer ? (
            <div className="hidden h-full lg:flex">{drawer}</div>
          ) : null}
        </div>
      </div>

      {isMobileDrawerOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            className="flex-1 bg-black/40"
            aria-label="Close drafts"
            onClick={onMobileDrawerClose}
          />
          <div className="h-full w-[85%] max-w-[320px] bg-white shadow-xl">
            {mobileDrawer}
          </div>
        </div>
      ) : null}
    </div>
  );
}
