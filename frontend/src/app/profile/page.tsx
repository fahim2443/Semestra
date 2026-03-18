'use client';

import { useAuth } from '@/lib/auth';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useRouter } from 'next/navigation';
import {
  User, TrendingUp, FileText, ThumbsUp,
  Download, LogOut, Mail, Calendar, Building2, Globe,
} from 'lucide-react';
import { formatDate } from '@/lib/utils';
import MaterialCard from '@/components/material/MaterialCard';

export default function ProfilePage() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [recentMaterials, setRecentMaterials] = useState<any[]>([]);
  const [stats, setStats] = useState({ uploads: 0, totalUpvotes: 0, totalDownloads: 0 });
  const [loading, setLoading] = useState(true);

  const hasUniversity = !!user?.university;
  const isAdmin = user?.role === 'ADMIN';

  useEffect(() => {
    if (!user) { router.replace('/auth/login'); return; }

    // Only fetch upload stats if user belongs to a university or is admin
    if (!hasUniversity && !isAdmin) {
      setLoading(false);
      return;
    }

    (async () => {
      try {
        const res = await api.search({ uploaderId: user.id, limit: '6', sortBy: 'recent' });
        const mats = res.materials || [];
        setRecentMaterials(mats);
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
  }, [user]);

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
