'use client';

import Link from 'next/link';
import { useAuth } from '@/lib/auth';
import { LogOut, User, Shield, Menu, CreditCard } from 'lucide-react';
import ThemeToggle from '@/components/ui/theme-toggle';
import BrandLogo from '@/components/BrandLogo';
import { ShimmerLink } from '@/components/ui/shimmer-button';
import NotificationBell from '@/components/NotificationBell';
import { useSidebar } from './SidebarContext';

export default function Navbar() {
  const { user, session, loading, logout } = useAuth();
  const { toggleOpen } = useSidebar();

  return (
    <nav className="sticky top-0 z-50 border-b border-surface-200/80 bg-white/80 backdrop-blur-xl dark:border-surface-800/80 dark:bg-surface-950/80">
      <div className="mx-auto flex h-14 max-w-full items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-2">
          {/* Hamburger – mobile only */}
          <button
            onClick={toggleOpen}
            className="lg:hidden btn-ghost p-2"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <Link href="/" className="text-lg font-bold text-brand-600 dark:text-brand-400 transition-colors">
            <BrandLogo
              imageSize={56}
              textClassName="text-lg font-bold text-brand-600 dark:text-brand-400"
            />
          </Link>
        </div>

        <div className="flex items-center gap-1">
          <Link
            href="/pricing"
            className="btn-ghost gap-1.5 text-brand-600 hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300"
          >
            <CreditCard className="h-4 w-4" />
            <span className="hidden sm:inline">Pricing</span>
          </Link>
          {user ? (
            <>
              {user.role === 'ADMIN' && (
                <Link href="/admin" className="btn-ghost gap-1.5 text-purple-600 hover:text-purple-700 dark:text-purple-400 dark:hover:text-purple-300">
                  <Shield className="h-4 w-4" />
                  <span className="hidden sm:inline">Admin</span>
                </Link>
              )}
              <NotificationBell />
              <Link href="/profile" className="btn-ghost gap-1.5">
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-100 text-brand-700 text-xs font-bold dark:bg-brand-900 dark:text-brand-300">
                  {user.displayName?.charAt(0).toUpperCase() || <User className="h-3 w-3" />}
                </div>
                <span className="hidden sm:inline">{user.displayName}</span>
              </Link>
              <ThemeToggle />
              <button onClick={logout} className="btn-ghost gap-1.5 text-red-500 hover:text-red-600 dark:text-red-400 dark:hover:text-red-300">
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (session || loading) ? (
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <span className="text-xs text-surface-500 dark:text-surface-400">Loading profile...</span>
            </div>
          ) : (
            <div className="flex items-center gap-1">
              <ThemeToggle />
              <Link href="/auth/login" className="btn-ghost">
                Log in
              </Link>
              <ShimmerLink href="/auth/register">
                Sign up
              </ShimmerLink>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
