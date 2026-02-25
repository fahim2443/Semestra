'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, ThumbsUp, MessageSquare, Reply, CheckCircle2, ShieldCheck, X, Check, Inbox } from 'lucide-react';
import { api } from '@/lib/api';
import { AppNotification, NotificationType } from '@/types';

const TYPE_ICON: Record<NotificationType, React.ReactNode> = {
  UPVOTE:            <ThumbsUp className="h-3.5 w-3.5 text-blue-500" />,
  COMMENT:           <MessageSquare className="h-3.5 w-3.5 text-green-500" />,
  REPLY:             <Reply className="h-3.5 w-3.5 text-purple-500" />,
  REQUEST_FULFILLED: <CheckCircle2 className="h-3.5 w-3.5 text-amber-500" />,
  ROLE_UPDATED:      <ShieldCheck className="h-3.5 w-3.5 text-red-500" />,
  ADMIN_REQUEST:     <Inbox className="h-3.5 w-3.5 text-emerald-500" />,
};

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

export default function NotificationBell() {
  const router = useRouter();
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);

  // Poll unread count every 30 s
  const fetchUnread = useCallback(async () => {
    try {
      const data = await api.notifications.unreadCount();
      setUnread(data.count);
    } catch {/* ignore */}
  }, []);

  useEffect(() => {
    fetchUnread();
    const id = setInterval(fetchUnread, 30_000);
    return () => clearInterval(id);
  }, [fetchUnread]);

  // Load full list when dropdown opens
  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.notifications.list(1);
      setNotifications(data.notifications as AppNotification[]);
      setUnread(data.unreadCount);
      setHasLoaded(true);
    } catch {/* ignore */}
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    if (open) loadNotifications();
  }, [open, loadNotifications]);

  // Close on outside click
  useEffect(() => {
    const handle = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, [open]);

  const handleClick = async (n: AppNotification) => {
    if (!n.isRead) {
      await api.notifications.markRead(n.id).catch(() => {});
      setNotifications(prev => prev.map(x => x.id === n.id ? { ...x, isRead: true } : x));
      setUnread(u => Math.max(0, u - 1));
    }
    if (n.link) {
      setOpen(false);
      router.push(n.link);
    }
  };

  const handleMarkAllRead = async () => {
    await api.notifications.markAllRead().catch(() => {});
    setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
    setUnread(0);
  };

  const handleRemove = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const n = notifications.find(x => x.id === id);
    await api.notifications.remove(id).catch(() => {});
    setNotifications(prev => prev.filter(x => x.id !== id));
    if (n && !n.isRead) setUnread(u => Math.max(0, u - 1));
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell button */}
      <button
        onClick={() => setOpen(o => !o)}
        className="btn-ghost relative p-2"
        aria-label="Notifications"
      >
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white leading-none">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-gray-200 dark:border-surface-700 bg-white dark:bg-surface-900 shadow-xl z-50 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-surface-800">
            <h3 className="font-semibold text-sm text-gray-900 dark:text-surface-50">
              Notifications {unread > 0 && <span className="ml-1 text-xs text-red-500 font-normal">{unread} unread</span>}
            </h3>
            {unread > 0 && (
              <button
                onClick={handleMarkAllRead}
                className="flex items-center gap-1 text-xs text-brand-600 dark:text-brand-400 hover:underline"
              >
                <Check className="h-3 w-3" /> Mark all read
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-96 overflow-y-auto">
            {loading && !hasLoaded ? (
              <div className="flex justify-center py-8">
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-brand-500" />
              </div>
            ) : notifications.length === 0 ? (
              <div className="py-10 text-center text-gray-400 dark:text-surface-500">
                <Bell className="h-6 w-6 mx-auto mb-2 opacity-40" />
                <p className="text-sm">No notifications yet</p>
              </div>
            ) : (
              notifications.map(n => (
                <div
                  key={n.id}
                  onClick={() => handleClick(n)}
                  className={`group relative flex gap-3 px-4 py-3 cursor-pointer transition-colors border-b border-gray-50 dark:border-surface-800 last:border-0 ${
                    n.isRead
                      ? 'hover:bg-gray-50 dark:hover:bg-surface-800'
                      : 'bg-blue-50/60 dark:bg-blue-950/20 hover:bg-blue-50 dark:hover:bg-blue-950/30'
                  }`}
                >
                  {/* Unread dot */}
                  {!n.isRead && (
                    <span className="absolute left-1.5 top-1/2 -translate-y-1/2 h-1.5 w-1.5 rounded-full bg-blue-500 flex-shrink-0" />
                  )}

                  {/* Actor avatar or type icon */}
                  <div className="flex-shrink-0 mt-0.5">
                    {n.actor?.avatarUrl ? (
                      <img src={n.actor.avatarUrl} alt="" className="h-7 w-7 rounded-full object-cover" />
                    ) : (
                      <div className="h-7 w-7 rounded-full bg-gray-100 dark:bg-surface-800 flex items-center justify-center">
                        {n.actor ? (
                          <span className="text-xs font-bold text-gray-600 dark:text-surface-400">
                            {n.actor.displayName[0].toUpperCase()}
                          </span>
                        ) : (
                          TYPE_ICON[n.type]
                        )}
                      </div>
                    )}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 dark:text-surface-50 leading-snug">{n.title}</p>
                    <p className="text-xs text-gray-500 dark:text-surface-400 mt-0.5 truncate">{n.body}</p>
                    <p className="text-xs text-gray-400 dark:text-surface-500 mt-1">{timeAgo(n.createdAt)}</p>
                  </div>

                  {/* Type icon badge */}
                  <div className="flex-shrink-0 self-center opacity-70">
                    {TYPE_ICON[n.type]}
                  </div>

                  {/* Remove button */}
                  <button
                    onClick={(e) => handleRemove(e, n.id)}
                    className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity p-0.5 rounded text-gray-400 hover:text-gray-600 dark:text-surface-500 dark:hover:text-surface-300"
                    aria-label="Dismiss"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
