'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/lib/theme';

const baseClasses = 'w-full border-b border-border shadow-sm';

export type SiteHeaderProps = {
  fixed?: boolean;
  variant?: 'solid' | 'glass';
};

export function SiteHeader({ fixed = false, variant = 'solid' }: SiteHeaderProps) {
  const router = useRouter();
  const { isAuthenticated, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const position = fixed ? 'fixed top-0 z-50' : 'relative';
  const background =
    variant === 'glass'
      ? 'bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/80'
      : 'bg-background';

  const handleLogout = () => {
    logout();
    router.replace('/login');
  };

  return (
    <header className={`${position} ${baseClasses} ${background}`}>
      <div className="container mx-auto flex h-16 items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-3">
          <Image
            src="/images/aupp-logo.png"
            alt="AUPP Logo"
            width={44}
            height={44}
            className="h-11 w-11"
          />
          <div className="flex flex-col">
            <span className="text-sm font-semibold leading-tight text-primary-800">
              Alumni Connect
            </span>
            <span className="text-xs text-muted-foreground">AUPP</span>
          </div>
        </Link>
        <nav className="flex items-center gap-3">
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
          {isAuthenticated ? (
            <>
              <Link href="/home">
                <Button
                  variant="outline"
                  className="border-border text-foreground hover:bg-accent"
                >
                  Home
                </Button>
              </Link>
              <Button
                type="button"
                onClick={handleLogout}
                className="bg-primary-800 text-white hover:bg-primary-900"
              >
                Logout
              </Button>
            </>
          ) : (
            <>
              <Link href="/login">
                <Button
                  variant="ghost"
                  className="text-primary-800 hover:bg-blue-50"
                >
                  Login
                </Button>
              </Link>
              <Link href="/register">
                <Button className="bg-primary-800 hover:bg-white text-white  hover:text-primary-800">
                  Get Started
                </Button>
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
