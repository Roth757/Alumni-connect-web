'use client';

import { Menu } from 'lucide-react';
import { Button } from '@/components/ui/button';

type AppHeaderProps = {
  title: string;
  searchSlot?: React.ReactNode;
  onMenuClick: () => void;
  onLogout: () => void;
};

export function AppHeader({
  title,
  searchSlot,
  onMenuClick,
  onLogout,
}: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur">
      <div className="flex items-center justify-between gap-4 px-6 py-4">
        <div className="flex flex-1 items-center gap-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onMenuClick}
            aria-label="Open navigation menu"
            className="lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
          </div>
          {searchSlot ? (
            <div className="hidden w-full max-w-md lg:block">{searchSlot}</div>
          ) : null}
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={onLogout}
          className="border-slate-200 text-slate-700 hover:bg-slate-50"
        >
          Logout
        </Button>
      </div>
      {searchSlot ? (
        <div className="px-6 pb-4 lg:hidden">{searchSlot}</div>
      ) : null}
    </header>
  );
}
