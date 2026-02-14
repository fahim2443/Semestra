'use client';

import Link from 'next/link';
import { useAuth } from '@/lib/auth';
import { BookOpen, LogOut, User, Search, Trophy } from 'lucide-react';

export default function Navbar() {
  const { user, logout } = useAuth();

  return (
    <nav className="sticky top-0 z-50 border-b border-surface-200 bg-white/80 backdrop-blur-lg">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 text-lg font-bold text-brand-700">
          <BookOpen className="h-5 w-5" />
          Semestra
        </Link>

        <div className="flex items-center gap-2">
          <Link href="/search" className="btn-ghost gap-1.5">
            <Search className="h-4 w-4" />
            <span className="hidden sm:inline">Search</span>
          </Link>

          {user ? (
            <>
              {user.university && (
                <Link
                  href={`/leaderboard/${user.university.id}`}
                  className="btn-ghost gap-1.5"
                >
                  <Trophy className="h-4 w-4" />
                  <span className="hidden sm:inline">Leaderboard</span>
                </Link>
              )}
              <Link href="/profile" className="btn-ghost gap-1.5">
                <User className="h-4 w-4" />
                <span className="hidden sm:inline">{user.displayName}</span>
              </Link>
              <button onClick={logout} className="btn-ghost gap-1.5 text-red-600 hover:text-red-700">
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link href="/auth/login" className="btn-ghost">
                Log in
              </Link>
              <Link href="/auth/register" className="btn-primary">
                Sign up
              </Link>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
