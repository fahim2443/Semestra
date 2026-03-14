'use client';

import { useAuth } from '@/lib/auth';
import { useEffect, useState } from 'react';
import { api, BOOKMARKS_ENABLED } from '@/lib/api';
import { useRouter } from 'next/navigation';
import {
  User, TrendingUp, FileText, ThumbsUp,
  Download, LogOut, Mail, Calendar, Building2, Globe, Bookmark, FolderPlus, Trash2,
  FolderOpen, BookOpen, GraduationCap, University,
} from 'lucide-react';
import { formatDate } from '@/lib/utils';
import MaterialCard from '@/components/material/MaterialCard';
import { BookmarkCollection } from '@/types';
import { ShimmerButton } from '@/components/ui/shimmer-button';

export default function ProfilePage() {
  const { user, session, loading: authLoading, logout } = useAuth();
  const router = useRouter();
  const [recentMaterials, setRecentMaterials] = useState<any[]>([]);
  const [collections, setCollections] = useState<BookmarkCollection[]>([]);
  const [selectedCollectionId, setSelectedCollectionId] = useState('');
  const [collectionMaterials, setCollectionMaterials] = useState<any[]>([]);
  const [collectionFolders, setCollectionFolders] = useState<any[]>([]);
  const [newCollectionName, setNewCollectionName] = useState('');
  const [creatingCollection, setCreatingCollection] = useState(false);
  const [collectionLoading, setCollectionLoading] = useState(false);
  const [stats, setStats] = useState({ uploads: 0, totalUpvotes: 0, totalDownloads: 0 });
  const [loading, setLoading] = useState(true);

  const hasUniversity = !!user?.university;
  const isAdmin = user?.role === 'ADMIN';

  useEffect(() => {
    if (authLoading) return;
    if (!session) { router.replace('/auth/login'); return; }
    if (!user) return;

    // Only fetch upload stats if user belongs to a university or is admin
    if (!hasUniversity && !isAdmin) {
      setLoading(false);
      return;
    }

    (async () => {
      try {
        const [res, collectionList] = await Promise.all([
          api.search({ uploaderId: user.id, limit: '6', sortBy: 'recent' }),
          BOOKMARKS_ENABLED ? api.bookmarks.listCollections() : Promise.resolve([]),
        ]);
        const mats = res.materials || [];
        setRecentMaterials(mats);
        setCollections(collectionList || []);
        if ((collectionList || []).length > 0) {
          setSelectedCollectionId(collectionList[0].id);
        }
        setStats({
          uploads: res.pagination?.total || mats.length,
          totalUpvotes: mats.reduce((s: number, m: any) => s + (m.upvoteCount || 0), 0),
          totalDownloads: mats.reduce((s: number, m: any) => s + (m.downloadCount || 0), 0),
        });
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    })();
  }, [user, session, authLoading, hasUniversity, isAdmin, router]);

  useEffect(() => {
    if (!BOOKMARKS_ENABLED || !selectedCollectionId || !hasUniversity) {
      setCollectionMaterials([]);
      setCollectionFolders([]);
      return;
    }

    (async () => {
      setCollectionLoading(true);
      try {
        const res = await api.bookmarks.getCollectionItems(selectedCollectionId);
        setCollectionMaterials(res.materials || []);
        setCollectionFolders(res.folderBookmarks || []);
      } catch (err) {
        console.error(err);
        setCollectionMaterials([]);
        setCollectionFolders([]);
      } finally {
        setCollectionLoading(false);
      }
    })();
  }, [selectedCollectionId, hasUniversity]);

  const refreshCollections = async () => {
    if (!BOOKMARKS_ENABLED) {
      setCollections([]);
      setSelectedCollectionId('');
      return;
    }

    const list = await api.bookmarks.listCollections();
    setCollections(list || []);
    if (!selectedCollectionId && (list || []).length > 0) {
      setSelectedCollectionId(list[0].id);
    }
  };

  const handleCreateCollection = async () => {
    if (!BOOKMARKS_ENABLED) return;

    const name = newCollectionName.trim();
    if (!name) return;
    setCreatingCollection(true);
    try {
      const created = await api.bookmarks.createCollection({ name });
      setNewCollectionName('');
      await refreshCollections();
      setSelectedCollectionId(created.id);
    } catch (err) {
      console.error(err);
    } finally {
      setCreatingCollection(false);
    }
  };

  const handleDeleteCollection = async (collectionId: string) => {
    if (!BOOKMARKS_ENABLED) return;

    if (!confirm('Delete this collection and all bookmarks inside it?')) return;
    try {
      await api.bookmarks.deleteCollection(collectionId);
      const next = collections.find((c) => c.id !== collectionId);
      setSelectedCollectionId(next?.id || '');
      await refreshCollections();
    } catch (err) {
      console.error(err);
    }
  };

  const handleRemoveFromCollection = async (materialId: string) => {
    if (!BOOKMARKS_ENABLED) return;

    if (!selectedCollectionId) return;
    try {
      await api.bookmarks.toggle(materialId, selectedCollectionId);
      setCollectionMaterials((prev) => prev.filter((m) => m.id !== materialId));
      setCollections((prev) => prev.map((c) =>
        c.id === selectedCollectionId
          ? { ...c, _count: { bookmarks: Math.max(0, (c._count?.bookmarks || 1) - 1) } }
          : c
      ));
    } catch (err) {
      console.error(err);
    }
  };

  const handleRemoveFolderFromCollection = async (itemType: string, itemId: string) => {
    if (!BOOKMARKS_ENABLED) return;

    if (!selectedCollectionId) return;
    try {
      await api.bookmarks.toggleFolder(itemType, itemId, selectedCollectionId);
      setCollectionFolders((prev) => prev.filter((f) => f.item.id !== itemId));
      setCollections((prev) => prev.map((c) =>
        c.id === selectedCollectionId
          ? { ...c, _count: { bookmarks: Math.max(0, (c._count?.bookmarks || 1) - 1) } }
          : c
      ));
    } catch (err) {
      console.error(err);
    }
  };

  if (authLoading || (session && !user)) {
    return <div className="py-10"><p className="text-sm text-surface-500 dark:text-surface-400">Loading profile...</p></div>;
  }

  if (!user) return null;

  return (
    <div className="space-y-6">
      {/* Profile Card */}
      <div className="card">
        <div className="flex flex-col sm:flex-row items-start gap-5">
          <div className="h-20 w-20 rounded-full bg-brand-100 dark:bg-brand-900 flex items-center justify-center text-brand-700 dark:text-brand-300 text-3xl font-bold flex-shrink-0">
            {user.displayName.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-bold text-gray-900 dark:text-surface-50">{user.displayName}</h1>
              <span className="badge-primary">{user.role}</span>
            </div>
            <div className="flex flex-wrap gap-4 mt-2 text-sm text-gray-500 dark:text-surface-400">
              <span className="flex items-center gap-1"><Mail className="h-4 w-4" /> {user.email}</span>
              <span className="flex items-center gap-1"><Calendar className="h-4 w-4" /> Joined {user.createdAt ? formatDate(user.createdAt) : 'N/A'}</span>
            </div>
            {hasUniversity ? (
              <div className="flex items-center gap-1.5 mt-2 text-sm text-brand-600 dark:text-brand-400">
                <Building2 className="h-4 w-4" />
                <span className="font-medium">{user.university!.name}</span>
              </div>
            ) : user.role === 'ADMIN' ? (
              <div className="flex items-center gap-1.5 mt-2 text-sm text-purple-600 dark:text-purple-400">
                <Globe className="h-4 w-4" />
                <span className="font-medium">System-wide access — all universities</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 mt-2 text-sm text-gray-400 dark:text-surface-500">
                <Globe className="h-4 w-4" />
                <span>Public viewer — sign in with a university email to contribute</span>
              </div>
            )}
          </div>
          <button onClick={() => { logout(); }} className="btn-ghost text-red-500 dark:text-red-400 gap-1.5 flex-shrink-0">
            <LogOut className="h-4 w-4" /> Logout
          </button>
        </div>
      </div>

      {/* Stats — only for university members */}
      {hasUniversity && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Contribution Score', value: user.contributionScore, icon: TrendingUp, color: 'text-brand-600 dark:text-brand-400' },
            { label: 'Materials Uploaded', value: stats.uploads, icon: FileText, color: 'text-blue-600 dark:text-blue-400' },
            { label: 'Total Upvotes', value: stats.totalUpvotes, icon: ThumbsUp, color: 'text-green-600 dark:text-green-400' },
            { label: 'Total Downloads', value: stats.totalDownloads, icon: Download, color: 'text-purple-600 dark:text-purple-400' },
          ].map((s) => (
            <div key={s.label} className="card text-center py-4">
              <s.icon className={`h-6 w-6 mx-auto mb-1.5 ${s.color}`} />
              <div className="text-2xl font-bold text-gray-900 dark:text-surface-50">{s.value}</div>
              <div className="text-xs text-gray-400 dark:text-surface-500">{s.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Recent Materials — only for university members */}
      {hasUniversity && (
        <div>
          <h2 className="text-lg font-bold text-gray-900 dark:text-surface-50 mb-3">Your Recent Materials</h2>
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[1,2].map(i => <div key={i} className="h-40 bg-surface-100 dark:bg-surface-800 rounded-xl animate-pulse" />)}
            </div>
          ) : recentMaterials.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {recentMaterials.map(m => {
                const basePath = m.subject?.semester?.major?.university?.slug
                  ? `/university/${m.subject.semester.major.university.slug}/${m.subject.semester.major.id}/${m.subject.semester.id}/${m.subject.id}`
                  : undefined;
                return <MaterialCard key={m.id} material={m} basePath={basePath} />;
              })}
            </div>
          ) : (
            <div className="text-center py-12 text-gray-400 dark:text-surface-500">
              You haven&apos;t uploaded any materials yet.
            </div>
          )}
        </div>
      )}

      {hasUniversity && BOOKMARKS_ENABLED && (
        <div className="card space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-gray-900 dark:text-surface-50 flex items-center gap-2">
              <Bookmark className="h-5 w-5 text-brand-500 dark:text-brand-400" />
              Bookmark Collections
            </h2>
            <div className="flex items-center gap-2">
              <input
                value={newCollectionName}
                onChange={(e) => setNewCollectionName(e.target.value)}
                placeholder="New collection"
                className="input-field h-9 py-1.5"
              />
              <ShimmerButton
                onClick={handleCreateCollection}
                disabled={creatingCollection || !newCollectionName.trim()}
                className="h-9 px-3"
              >
                <FolderPlus className="h-4 w-4" />
              </ShimmerButton>
            </div>
          </div>

          {collections.length === 0 ? (
            <div className="text-sm text-gray-400 dark:text-surface-500">
              No collections yet. Create one to start saving materials.
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {collections.map((collection) => (
                <div key={collection.id} className="flex items-center gap-1">
                  <button
                    onClick={() => setSelectedCollectionId(collection.id)}
                    className={`px-3 py-1.5 rounded-lg text-sm transition-colors border ${
                      selectedCollectionId === collection.id
                        ? 'bg-brand-50 dark:bg-brand-900/40 text-brand-700 dark:text-brand-300 border-brand-300 dark:border-brand-700'
                        : 'bg-white dark:bg-surface-900 text-gray-600 dark:text-surface-300 border-surface-200 dark:border-surface-700'
                    }`}
                  >
                    {collection.name} ({collection._count?.bookmarks || 0})
                  </button>
                  <button
                    onClick={() => handleDeleteCollection(collection.id)}
                    className="p-1.5 rounded-md text-gray-400 hover:text-red-500 dark:text-surface-500 dark:hover:text-red-400"
                    title="Delete collection"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {selectedCollectionId && (
            <div className="space-y-3">
              {collectionLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[1, 2].map((i) => (
                    <div key={i} className="h-40 bg-surface-100 dark:bg-surface-800 rounded-xl animate-pulse" />
                  ))}
                </div>
              ) : collectionMaterials.length === 0 && collectionFolders.length === 0 ? (
                <div className="text-sm text-gray-400 dark:text-surface-500">Nothing in this collection yet.</div>
              ) : (
                <div className="space-y-4">
                  {/* Folder bookmarks */}
                  {collectionFolders.length > 0 && (
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-surface-500 dark:text-surface-400 mb-2">
                        Saved Folders ({collectionFolders.length})
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {collectionFolders.map((fb: any) => {
                          const iconMap: Record<string, React.ElementType> = {
                            UNIVERSITY: University,
                            MAJOR: GraduationCap,
                            SEMESTER: Calendar,
                            SUBJECT: BookOpen,
                          };
                          const Icon = iconMap[fb.itemType] || FolderOpen;
                          return (
                            <div key={fb.bookmarkId} className="card flex items-center justify-between gap-2 py-2.5 px-3">
                              <a href={fb.item.href} className="flex items-center gap-2 flex-1 min-w-0 hover:text-brand-600 dark:hover:text-brand-400 transition-colors">
                                <Icon className="h-4 w-4 flex-shrink-0 text-amber-500" />
                                <div className="min-w-0">
                                  <p className="text-sm font-medium text-gray-900 dark:text-surface-50 truncate">{fb.item.name}</p>
                                  {(fb.item.semesterName || fb.item.majorName || fb.item.universityName) && (
                                    <p className="text-xs text-gray-400 dark:text-surface-500 truncate">
                                      {[fb.item.universityName, fb.item.majorName, fb.item.semesterName].filter(Boolean).join(' › ')}
                                    </p>
                                  )}
                                </div>
                              </a>
                              <button
                                onClick={() => handleRemoveFolderFromCollection(fb.itemType, fb.item.id)}
                                className="p-1 rounded-md text-gray-300 hover:text-red-500 dark:text-surface-600 dark:hover:text-red-400 transition-colors flex-shrink-0"
                                title="Remove"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Material bookmarks */}
                  {collectionMaterials.length > 0 && (
                    <div>
                      {collectionFolders.length > 0 && (
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-surface-500 dark:text-surface-400 mb-2">
                          Materials ({collectionMaterials.length})
                        </h3>
                      )}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {collectionMaterials.map((m) => {
                          const basePath = m.subject?.semester?.major?.university?.slug
                            ? `/university/${m.subject.semester.major.university.slug}/${m.subject.semester.major.id}/${m.subject.semester.id}/${m.subject.id}`
                            : undefined;
                          return (
                            <div key={m.id} className="space-y-2">
                              <MaterialCard material={m} basePath={basePath} />
                              <button
                                onClick={() => handleRemoveFromCollection(m.id)}
                                className="btn-ghost text-red-500 dark:text-red-400 text-xs"
                              >
                                Remove from collection
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Info for non-university users */}
      {!hasUniversity && user.role !== 'ADMIN' && (
        <div className="card text-center py-10">
          <Globe className="h-10 w-10 mx-auto mb-3 text-gray-300 dark:text-surface-600" />
          <h2 className="text-lg font-semibold text-gray-700 dark:text-surface-300 mb-1">Public Viewer</h2>
          <p className="text-sm text-gray-400 dark:text-surface-500 max-w-md mx-auto">
            You&apos;re signed in with a Google account. To upload materials and contribute, 
            sign in with your university email address.
          </p>
        </div>
      )}
    </div>
  );
}
