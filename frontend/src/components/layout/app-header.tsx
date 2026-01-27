'use client';

import { Menu, Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/lib/theme';

type AppHeaderProps = {
  title: string;
  searchSlot?: React.ReactNode;
  onMenuClick: () => void;
  onLogout: () => void;
  showMenuButton?: boolean;
};

export function AppHeader({
  title,
  searchSlot,
  onMenuClick,
  onLogout,
  showMenuButton = true,
}: AppHeaderProps) {
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur">
      <div className="flex items-center justify-between gap-4 px-6 py-4">
        <div className="flex flex-1 items-center gap-3">
          {showMenuButton ? (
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
          ) : null}
          <div>
            <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
          </div>
          {searchSlot ? (
            <div className="hidden w-full max-w-md lg:block">{searchSlot}</div>
          ) : null}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          className="text-muted-foreground"
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={onLogout}
          className="border-border text-foreground hover:bg-accent"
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
