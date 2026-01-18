'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth';

const baseClasses = 'w-full border-b border-slate-200/80 shadow-sm';

export type SiteHeaderProps = {
  fixed?: boolean;
  variant?: 'solid' | 'glass';
};

export function SiteHeader({ fixed = false, variant = 'solid' }: SiteHeaderProps) {
  const router = useRouter();
  const { isAuthenticated, logout } = useAuth();
  const position = fixed ? 'fixed top-0 z-50' : 'relative';
  const background =
    variant === 'glass'
      ? 'bg-white/80 backdrop-blur supports-[backdrop-filter]:bg-white/80'
      : 'bg-white';

  const handleLogout = () => {
    logout();
    router.push('/');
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
            <span className="text-xs text-gray-500">AUPP</span>
          </div>
        </Link>
        <nav className="flex items-center gap-3">
          {isAuthenticated ? (
            <>
              <Link href="/dashboard">
                <Button
                  variant="outline"
                  className="border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  Dashboard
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
