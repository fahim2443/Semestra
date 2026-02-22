'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { useSidebar } from './SidebarContext';
import { api } from '@/lib/api';
import ThemeToggle from '@/components/ThemeToggle';
import { useEffect, useState } from 'react';
import {
  Home, Search, University, Trophy, Shield, User,
  Bookmark, FolderOpen, LogOut, ChevronRight, ChevronLeft,
  ChevronDown, Settings, X, BookMarked,
} from 'lucide-react';

interface Collection {
  id: string;
  name: string;
  _count?: { bookmarks: number };
}

function NavItem({
  href,
  icon: Icon,
  label,
  expanded,
  active,
  onClick,
  badge,
}: {
  href: string;
  icon: React.ElementType;
  label: string;
  expanded: boolean;
  active: boolean;
  onClick?: () => void;
  badge?: number;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all group relative ${
        active
          ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300'
          : 'text-surface-600 hover:bg-surface-100 hover:text-surface-900 dark:text-surface-400 dark:hover:bg-surface-800/60 dark:hover:text-surface-100'
      }`}
    >
      <Icon className={`h-5 w-5 flex-shrink-0 ${active ? 'text-brand-600 dark:text-brand-400' : ''}`} />
      {expanded && (
        <span className="flex-1 truncate">{label}</span>
      )}
      {expanded && badge != null && badge > 0 && (
        <span className="ml-auto text-xs bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300 rounded-full px-1.5 py-0.5 min-w-[1.25rem] text-center">
          {badge}
        </span>
      )}
      {!expanded && (
        <span className="absolute left-14 z-50 hidden group-hover:flex items-center whitespace-nowrap rounded-lg bg-surface-900 px-2.5 py-1.5 text-xs text-white dark:bg-surface-100 dark:text-surface-900 shadow-lg pointer-events-none">
          {label}
        </span>
      )}
    </Link>
  );
}

export default function Sidebar() {
  const { user, logout } = useAuth();
  const { open, expanded, setOpen, toggleExpanded } = useSidebar();
  const pathname = usePathname();
  const [collections, setCollections] = useState<Collection[]>([]);
  const [collectionsOpen, setCollectionsOpen] = useState(false);

  // Load bookmark collections when logged in
  useEffect(() => {
    if (!user) return;
    api.bookmarks.listCollections()
      .then(cols => setCollections(cols || []))
      .catch(() => {});
  }, [user]);

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href);

  const sidebarContent = (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className={`flex h-14 items-center border-b border-surface-200 dark:border-surface-800 flex-shrink-0 ${expanded ? 'justify-between px-4' : 'justify-center'}`}>
        {expanded && (
          <span className="text-sm font-semibold text-surface-700 dark:text-surface-300 truncate">
            Navigation
          </span>
        )}
        <button
          onClick={toggleExpanded}
          className="hidden lg:flex h-7 w-7 items-center justify-center rounded-lg text-surface-500 hover:bg-surface-100 hover:text-surface-700 dark:hover:bg-surface-800 dark:hover:text-surface-300 transition-colors"
          aria-label="Toggle sidebar"
        >
          {expanded ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
        {/* Mobile close */}
        <button
          onClick={() => setOpen(false)}
          className="lg:hidden flex h-7 w-7 items-center justify-center rounded-lg text-surface-500 hover:bg-surface-100 hover:text-surface-700 dark:hover:bg-surface-800 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Nav links */}
      <nav className="flex-1 overflow-y-auto p-2 space-y-0.5">
        {/* Main */}
        <div className="space-y-0.5">
          <NavItem href="/" icon={Home} label="Home" expanded={expanded} active={isActive('/')} onClick={() => setOpen(false)} />
          <NavItem href="/search" icon={Search} label="Search" expanded={expanded} active={isActive('/search')} onClick={() => setOpen(false)} />
          <NavItem href="/universities" icon={University} label="Universities" expanded={expanded} active={isActive('/universities') || isActive('/university')} onClick={() => setOpen(false)} />
          {user && (
            <NavItem href="/leaderboard" icon={Trophy} label="Leaderboard" expanded={expanded} active={isActive('/leaderboard')} onClick={() => setOpen(false)} />
          )}
          {user?.role === 'ADMIN' && (
            <NavItem href="/admin" icon={Shield} label="Admin Panel" expanded={expanded} active={isActive('/admin')} onClick={() => setOpen(false)} />
          )}
        </div>

        {user && (
          <>
            <div className="my-2 border-t border-surface-200 dark:border-surface-800" />

            {/* Profile */}
            <NavItem href="/profile" icon={User} label="My Profile" expanded={expanded} active={isActive('/profile')} onClick={() => setOpen(false)} />

            {/* My Collections */}
            <div>
              <button
                onClick={() => setCollectionsOpen(prev => !prev)}
                className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all group relative ${
                  isActive('/profile')
                    ? 'text-surface-700 dark:text-surface-300'
                    : 'text-surface-600 hover:bg-surface-100 hover:text-surface-900 dark:text-surface-400 dark:hover:bg-surface-800/60 dark:hover:text-surface-100'
                }`}
              >
                <BookMarked className="h-5 w-5 flex-shrink-0" />
                {expanded && (
                  <>
                    <span className="flex-1 text-left truncate">Collections</span>
                    {collections.length > 0 && (
                      <span className="text-xs bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300 rounded-full px-1.5 py-0.5 min-w-[1.25rem] text-center">
                        {collections.length}
                      </span>
                    )}
                    <ChevronDown className={`h-3.5 w-3.5 ml-1 transition-transform ${collectionsOpen ? 'rotate-180' : ''}`} />
                  </>
                )}
                {!expanded && (
                  <span className="absolute left-14 z-50 hidden group-hover:flex items-center whitespace-nowrap rounded-lg bg-surface-900 px-2.5 py-1.5 text-xs text-white dark:bg-surface-100 dark:text-surface-900 shadow-lg pointer-events-none">
                    Collections
                  </span>
                )}
              </button>

              {expanded && collectionsOpen && (
                <div className="ml-4 mt-0.5 space-y-0.5 border-l-2 border-surface-200 dark:border-surface-700 pl-3">
                  {collections.length === 0 ? (
                    <p className="px-2 py-1.5 text-xs text-surface-400 dark:text-surface-500">No collections yet</p>
                  ) : (
                    collections.map(col => (
                      <Link
                        key={col.id}
                        href="/profile"
                        onClick={() => setOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-surface-600 hover:bg-surface-100 hover:text-surface-900 dark:text-surface-400 dark:hover:bg-surface-800/60 dark:hover:text-surface-100 transition-colors"
                      >
                        <FolderOpen className="h-3.5 w-3.5 flex-shrink-0 text-amber-500" />
                        <span className="truncate">{col.name}</span>
                        {col._count && (
                          <span className="ml-auto text-surface-400 dark:text-surface-500 text-xs">{col._count.bookmarks}</span>
                        )}
                      </Link>
                    ))
                  )}
                  <Link
                    href="/profile"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-brand-600 hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-brand-900/20 transition-colors"
                  >
                    <Bookmark className="h-3.5 w-3.5" />
                    <span>Manage bookmarks</span>
                  </Link>
                </div>
              )}
            </div>

            <div className="my-2 border-t border-surface-200 dark:border-surface-800" />

            {/* University Settings */}
            {user.university && (
              <NavItem
                href={`/university/${user.university.slug}`}
                icon={Settings}
                label="My University"
                expanded={expanded}
                active={isActive(`/university/${user.university.slug}`)}
                onClick={() => setOpen(false)}
              />
            )}
          </>
        )}
      </nav>

      {/* Footer */}
      <div className="flex-shrink-0 border-t border-surface-200 dark:border-surface-800 p-2 space-y-1">
        {/* Theme toggle row */}
        <div className={`flex items-center rounded-xl px-3 py-2 ${expanded ? 'justify-between' : 'justify-center'}`}>
          {expanded && <span className="text-xs text-surface-500 dark:text-surface-400">Theme</span>}
          <ThemeToggle />
        </div>

        {/* User info + logout */}
        {user && (
          <div className={`flex items-center gap-2 rounded-xl px-3 py-2 ${expanded ? '' : 'justify-center'}`}>
            <Link href="/profile" onClick={() => setOpen(false)} className="flex items-center gap-2 flex-1 min-w-0 group">
              <div className="h-7 w-7 flex-shrink-0 flex items-center justify-center rounded-full bg-brand-100 text-brand-700 text-xs font-bold dark:bg-brand-900 dark:text-brand-300 group-hover:ring-2 ring-brand-300 transition-all">
                {user.displayName?.charAt(0).toUpperCase() || <User className="h-3 w-3" />}
              </div>
              {expanded && (
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-surface-800 dark:text-surface-200 truncate">{user.displayName}</p>
                  <p className="text-xs text-surface-400 dark:text-surface-500 truncate">{user.role}</p>
                </div>
              )}
            </Link>
            {expanded && (
              <button
                onClick={logout}
                title="Logout"
                className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg text-red-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-900/20 transition-colors"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        )}

        {!user && expanded && (
          <div className="flex gap-1.5 px-1">
            <Link href="/auth/login" onClick={() => setOpen(false)} className="btn-ghost flex-1 text-center text-xs py-1.5">Log in</Link>
            <Link href="/auth/register" onClick={() => setOpen(false)} className="btn-primary flex-1 text-center text-xs py-1.5">Sign up</Link>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={`hidden lg:flex flex-col sticky top-14 h-[calc(100vh-3.5rem)] border-r border-surface-200 dark:border-surface-800 bg-white dark:bg-surface-950 transition-all duration-200 ease-in-out flex-shrink-0 ${
          expanded ? 'w-60' : 'w-[68px]'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile overlay */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Mobile drawer */}
      <aside
        className={`fixed top-0 left-0 z-50 h-full w-64 flex flex-col border-r border-surface-200 dark:border-surface-800 bg-white dark:bg-surface-950 shadow-2xl transition-transform duration-250 ease-in-out lg:hidden ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {sidebarContent}
      </aside>
    </>
  );
}
