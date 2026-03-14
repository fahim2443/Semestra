'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { useSidebar } from './SidebarContext';
import { api, BOOKMARKS_ENABLED } from '@/lib/api';
import { useEffect, useState } from 'react';
import {
  Home, Search, University, Trophy, Shield, User,
  Bookmark, FolderOpen,
  ChevronDown, Settings, X, BookMarked, Pin, PinOff, HardDrive, PenTool,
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
  newTab,
}: {
  href: string;
  icon: React.ElementType;
  label: string;
  expanded: boolean;
  active: boolean;
  onClick?: () => void;
  badge?: number;
  newTab?: boolean;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      {...(newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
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

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const value = bytes / Math.pow(1024, i);
  return `${value % 1 === 0 ? value : value.toFixed(1)} ${units[i]}`;
}

export default function Sidebar() {
  const { user } = useAuth();
  const { open, expanded, setOpen, toggleExpanded } = useSidebar();
  const pathname = usePathname();
  const [collections, setCollections] = useState<Collection[]>([]);
  const [collectionsOpen, setCollectionsOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [storage, setStorage] = useState<{ storageUsedBytes: number; storageLimitBytes: number; percentUsed: number } | null>(null);
  const [browsingUniversitySlug, setBrowsingUniversitySlug] = useState<string | null>(null);

  // On desktop: expand when hovered OR when pinned open
  const isExpanded = expanded || hovered;

  // Load bookmark collections when logged in
  useEffect(() => {
    if (!BOOKMARKS_ENABLED || !user) {
      setCollections([]);
      return;
    }
    api.bookmarks.listCollections()
      .then(cols => setCollections(cols || []))
      .catch(() => {});
  }, [user]);

  // Load storage usage for the user's university OR for ADMIN browsing a university page
  useEffect(() => {
    if (!user) return;

    // For regular users with a university
    if (user.university?.id) {
      api.universities.getStorageUsage(user.university.id)
        .then(data => setStorage(data))
        .catch(() => {});
      return;
    }

    // For ADMINs: detect university from URL and load its storage
    if (user.role === 'ADMIN') {
      const match = pathname.match(/^\/university\/([^/]+)/);
      const slug = match ? match[1] : null;
      if (slug && slug !== browsingUniversitySlug) {
        setBrowsingUniversitySlug(slug);
        api.universities.getBySlug(slug)
          .then((uni) => {
            if (uni?.id) {
              return api.universities.getStorageUsage(uni.id);
            }
            return null;
          })
          .then(data => { if (data) setStorage(data); })
          .catch(() => {});
      } else if (!slug) {
        setStorage(null);
        setBrowsingUniversitySlug(null);
      }
    }
  }, [user?.university?.id, user?.role, pathname]);

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href);

  const sidebarContent = (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className={`flex h-14 items-center border-b border-surface-200 dark:border-surface-800 flex-shrink-0 ${isExpanded ? 'justify-between px-4' : 'justify-center'}`}>
        {isExpanded && (
          <span className="text-sm font-semibold text-surface-700 dark:text-surface-300 truncate">
            Navigation
          </span>
        )}
        {/* Pin toggle — only visible when hovered or already pinned */}
        <button
          onClick={toggleExpanded}
          className="hidden lg:flex h-7 w-7 items-center justify-center rounded-lg text-surface-400 hover:bg-surface-100 hover:text-surface-700 dark:hover:bg-surface-800 dark:hover:text-surface-300 transition-colors"
          aria-label={expanded ? 'Unpin sidebar' : 'Pin sidebar open'}
          title={expanded ? 'Unpin (auto-collapse on leave)' : 'Pin open'}
        >
          {expanded ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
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
          <NavItem href="/" icon={Home} label="Home" expanded={isExpanded} active={isActive('/')} onClick={() => setOpen(false)} />
          <NavItem href="/search" icon={Search} label="Search" expanded={isExpanded} active={isActive('/search')} onClick={() => setOpen(false)} />
          <NavItem href="/universities" icon={University} label="Universities" expanded={isExpanded} active={pathname === '/universities'} onClick={() => setOpen(false)} />
          {user && (
            <NavItem href="/leaderboard" icon={Trophy} label="Leaderboard" expanded={isExpanded} active={isActive('/leaderboard')} onClick={() => setOpen(false)} />
          )}
          {user && (
            <NavItem href="/assignment" icon={PenTool} label="Assignment AI" expanded={isExpanded} active={isActive('/assignment')} onClick={() => setOpen(false)} newTab />
          )}
          {user?.role === 'ADMIN' && (
            <NavItem href="/admin" icon={Shield} label="Admin Panel" expanded={isExpanded} active={isActive('/admin')} onClick={() => setOpen(false)} />
          )}
        </div>

        {user && (
          <>
            <div className="my-2 border-t border-surface-200 dark:border-surface-800" />

            {/* Profile */}
            <NavItem href="/profile" icon={User} label="My Profile" expanded={isExpanded} active={isActive('/profile')} onClick={() => setOpen(false)} />

            {BOOKMARKS_ENABLED && (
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
                  {isExpanded && (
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
                  {!isExpanded && (
                    <span className="absolute left-14 z-50 hidden group-hover:flex items-center whitespace-nowrap rounded-lg bg-surface-900 px-2.5 py-1.5 text-xs text-white dark:bg-surface-100 dark:text-surface-900 shadow-lg pointer-events-none">
                      Collections
                    </span>
                  )}
                </button>

                {isExpanded && collectionsOpen && (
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
            )}

            {/* My University – not for admin */}
            {user.university && user.role !== 'ADMIN' && (
              <>
                <div className="my-2 border-t border-surface-200 dark:border-surface-800" />
                <NavItem
                  href={`/university/${user.university.slug}`}
                  icon={University}
                  label="My University"
                  expanded={isExpanded}
                  active={isActive(`/university/${user.university.slug}`) && !pathname.endsWith('/settings')}
                  onClick={() => setOpen(false)}
                />
                {user.role === 'CLASS_REP' && (
                  <NavItem
                    href={`/university/${user.university.slug}/settings`}
                    icon={Settings}
                    label="University Settings"
                    expanded={isExpanded}
                    active={pathname.endsWith('/settings')}
                    onClick={() => setOpen(false)}
                  />
                )}
              </>
            )}

            {/* Storage Tracker – visible for users with a university or ADMINs browsing one */}
            {(user.university || user.role === 'ADMIN') && storage && (
              <div className="mt-2">
                {isExpanded ? (
                  <div className="rounded-xl bg-surface-50 dark:bg-surface-900/50 p-3 mx-1">
                    <div className="flex items-center gap-2 mb-2">
                      <HardDrive className="h-4 w-4 text-surface-500 dark:text-surface-400" />
                      <span className="text-xs font-semibold text-surface-700 dark:text-surface-300">Storage</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-surface-200 dark:bg-surface-700 overflow-hidden mb-1.5">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          storage.percentUsed >= 90
                            ? 'bg-red-500'
                            : storage.percentUsed >= 70
                            ? 'bg-amber-500'
                            : 'bg-brand-500'
                        }`}
                        style={{ width: `${Math.min(storage.percentUsed, 100)}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-surface-500 dark:text-surface-400">
                        {formatBytes(storage.storageUsedBytes)} / {formatBytes(storage.storageLimitBytes)}
                      </span>
                      <span className={`text-[10px] font-medium ${
                        storage.percentUsed >= 90
                          ? 'text-red-500'
                          : storage.percentUsed >= 70
                          ? 'text-amber-500'
                          : 'text-surface-500 dark:text-surface-400'
                      }`}>
                        {storage.percentUsed}%
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="flex justify-center px-3 py-2.5 group relative">
                    <div className="relative h-5 w-5">
                      <HardDrive className={`h-5 w-5 ${
                        storage.percentUsed >= 90
                          ? 'text-red-500'
                          : storage.percentUsed >= 70
                          ? 'text-amber-500'
                          : 'text-surface-500 dark:text-surface-400'
                      }`} />
                    </div>
                    <span className="absolute left-14 z-50 hidden group-hover:flex items-center whitespace-nowrap rounded-lg bg-surface-900 px-2.5 py-1.5 text-xs text-white dark:bg-surface-100 dark:text-surface-900 shadow-lg pointer-events-none">
                      {formatBytes(storage.storageUsedBytes)} / {formatBytes(storage.storageLimitBytes)} ({storage.percentUsed}%)
                    </span>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </nav>

    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        className={`hidden lg:flex flex-col sticky top-14 h-[calc(100vh-3.5rem)] border-r border-surface-200 dark:border-surface-800 bg-white dark:bg-surface-950 transition-all duration-200 ease-in-out flex-shrink-0 ${
          isExpanded ? 'w-60' : 'w-[68px]'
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
