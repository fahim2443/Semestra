'use client';

import { useEffect, useState } from 'react';
import { Bookmark, BookmarkCheck, ChevronDown, FolderOpen } from 'lucide-react';
import { api, BOOKMARKS_ENABLED } from '@/lib/api';
import { useAuth } from '@/lib/auth';

type ItemType = 'UNIVERSITY' | 'MAJOR' | 'SEMESTER' | 'SUBJECT';

interface Props {
  itemType: ItemType;
  itemId: string;
  /** compact mode: icon-only button */
  compact?: boolean;
  className?: string;
  initialIsBookmarked?: boolean;
  skipStatusFetch?: boolean;
  onBookmarkChange?: (bookmarked: boolean, itemId: string) => void;
}

interface Collection {
  id: string;
  name: string;
}

let collectionsCacheByUser: { userId: string; collections: Collection[] } | null = null;

export default function FolderBookmarkButton({
  itemType,
  itemId,
  compact = false,
  className = '',
  initialIsBookmarked,
  skipStatusFetch = false,
  onBookmarkChange,
}: Props) {
  const { user, session } = useAuth();
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [activeCollectionId, setActiveCollectionId] = useState<string | null>(null);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);
  const [showPicker, setShowPicker] = useState(false);

  useEffect(() => {
    let cancelled = false;

    if (!BOOKMARKS_ENABLED) {
      setLoading(false);
      setCollections([]);
      setIsBookmarked(false);
      setActiveCollectionId(null);
      return;
    }

    if (!user || !session?.access_token) {
      setLoading(false);
      return;
    }

    if (skipStatusFetch) {
      setIsBookmarked(!!initialIsBookmarked);
      setLoading(false);
      return;
    }

    setLoading(true);

    const loadStatusOnly = async () => {
      const status = await api.bookmarks.getFolderStatus(itemType, itemId);
      if (cancelled) return;
      setIsBookmarked(status.isBookmarked);
      setActiveCollectionId(status.collectionIds?.[0] ?? null);
      setCollections([]);
    };

    const loadStatusAndCollections = async () => {
      const statusPromise = api.bookmarks.getFolderStatus(itemType, itemId);
      const collectionsPromise =
        collectionsCacheByUser?.userId === user.id
          ? Promise.resolve(collectionsCacheByUser.collections)
          : api.bookmarks.listCollections().then((cols) => {
              const list = cols || [];
              collectionsCacheByUser = { userId: user.id, collections: list };
              return list;
            });

      const [status, cols] = await Promise.all([statusPromise, collectionsPromise]);
      if (cancelled) return;
      setIsBookmarked(status.isBookmarked);
      setActiveCollectionId(status.collectionIds?.[0] ?? null);
      setCollections(cols || []);
    };

    (compact ? loadStatusOnly() : loadStatusAndCollections())
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user, session?.access_token, itemType, itemId, compact, skipStatusFetch, initialIsBookmarked]);

  if (!BOOKMARKS_ENABLED || !user || loading) return null;

  const handleToggle = async (collectionId?: string) => {
    setToggling(true);
    try {
      const res = await api.bookmarks.toggleFolder(itemType, itemId, collectionId);
      setIsBookmarked(res.bookmarked);
      setActiveCollectionId(res.bookmarked ? (collectionId ?? null) : null);
      onBookmarkChange?.(res.bookmarked, itemId);
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : undefined;
      // 401/403 can happen briefly during session refresh; avoid noisy console spam.
      if (status !== 401 && status !== 403) {
        console.error(err);
      }
    } finally {
      setToggling(false);
      setShowPicker(false);
    }
  };

  const label = isBookmarked ? 'Bookmarked' : 'Bookmark';

  if (compact) {
    return (
      <button
        onClick={() => handleToggle(activeCollectionId ?? undefined)}
        disabled={toggling}
        title={label}
        className={`inline-flex items-center justify-center rounded-lg p-1.5 transition-colors ${
          isBookmarked
            ? 'text-brand-600 hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300'
            : 'text-surface-400 hover:text-brand-500 dark:text-surface-500 dark:hover:text-brand-400'
        } ${className}`}
      >
        {isBookmarked ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
      </button>
    );
  }

  return (
    <div className={`relative inline-flex ${className}`}>
      <button
        onClick={() => {
          if (isBookmarked) {
            handleToggle(activeCollectionId ?? undefined);
          } else if (collections.length > 1) {
            setShowPicker((p) => !p);
          } else {
            handleToggle(collections[0]?.id);
          }
        }}
        disabled={toggling}
        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm font-medium transition-all ${
          isBookmarked
            ? 'border-brand-300 bg-brand-50 text-brand-700 hover:bg-brand-100 dark:border-brand-700 dark:bg-brand-900/30 dark:text-brand-300 dark:hover:bg-brand-900/50'
            : 'border-surface-200 bg-white text-surface-600 hover:border-brand-300 hover:text-brand-600 dark:border-surface-700 dark:bg-surface-900 dark:text-surface-400 dark:hover:border-brand-700 dark:hover:text-brand-400'
        }`}
      >
        {isBookmarked ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
        <span>{toggling ? '…' : label}</span>
        {!isBookmarked && collections.length > 1 && (
          <ChevronDown className="h-3.5 w-3.5 opacity-60" />
        )}
      </button>

      {/* Collection picker dropdown */}
      {showPicker && !isBookmarked && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setShowPicker(false)} />
          <div className="absolute top-full right-0 z-40 mt-1.5 w-52 rounded-xl border border-surface-200 bg-white shadow-lg dark:border-surface-700 dark:bg-surface-900">
            <p className="px-3 pt-2.5 pb-1.5 text-xs font-semibold uppercase tracking-wide text-surface-500 dark:text-surface-400">
              Save to collection
            </p>
            {collections.map((col) => (
              <button
                key={col.id}
                onClick={() => handleToggle(col.id)}
                className="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-surface-700 hover:bg-surface-50 dark:text-surface-300 dark:hover:bg-surface-800 transition-colors"
              >
                <FolderOpen className="h-4 w-4 text-amber-500 flex-shrink-0" />
                <span className="truncate">{col.name}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
