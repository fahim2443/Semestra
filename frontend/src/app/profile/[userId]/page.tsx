'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { api } from '@/lib/api';
import {
  User, TrendingUp, FileText, ThumbsUp,
  Download, Mail, Calendar, Building2, Globe,
} from 'lucide-react';
import { formatDate } from '@/lib/utils';
import MaterialCard from '@/components/material/MaterialCard';

export default function PublicProfilePage() {
  const params = useParams<{ userId: string }>();
  const [profile, setProfile] = useState<any>(null);
  const [recentMaterials, setRecentMaterials] = useState<any[]>([]);
  const [stats, setStats] = useState({ uploads: 0, totalUpvotes: 0, totalDownloads: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const user = await api.publicProfile.get(params.userId);
        setProfile(user);

        if (user.university) {
          const res = await api.search({ uploaderId: user.id, limit: '6', sortBy: 'recent' });
          const mats = res.materials || [];
          setRecentMaterials(mats);
          setStats({
            uploads: res.pagination?.total || mats.length,
            totalUpvotes: mats.reduce((s: number, m: any) => s + (m.upvoteCount || 0), 0),
            totalDownloads: mats.reduce((s: number, m: any) => s + (m.downloadCount || 0), 0),
          });
        }
      } catch (err) {
        console.error(err);
        setError(true);
      } finally {
        setLoading(false);
      }
    })();
  }, [params.userId]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="card h-32 animate-pulse bg-surface-100 dark:bg-surface-800 rounded-xl" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[1,2,3,4].map(i => <div key={i} className="h-24 bg-surface-100 dark:bg-surface-800 rounded-xl animate-pulse" />)}
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="text-center py-20">
        <User className="h-12 w-12 mx-auto mb-3 text-gray-300 dark:text-surface-600" />
        <h2 className="text-lg font-semibold text-gray-700 dark:text-surface-300">User not found</h2>
        <p className="text-sm text-gray-400 dark:text-surface-500 mt-1">This profile does not exist or has been removed.</p>
      </div>
    );
  }

  const hasUniversity = !!profile.university;

  return (
    <div className="space-y-6">
      {/* Profile Card */}
      <div className="card">
        <div className="flex flex-col sm:flex-row items-start gap-5">
          <div className="h-20 w-20 rounded-full bg-brand-100 dark:bg-brand-900 flex items-center justify-center text-brand-700 dark:text-brand-300 text-3xl font-bold flex-shrink-0">
            {profile.displayName.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-bold text-gray-900 dark:text-surface-50">{profile.displayName}</h1>
              <span className="badge-primary">{profile.role}</span>
            </div>
            <div className="flex flex-wrap gap-4 mt-2 text-sm text-gray-500 dark:text-surface-400">
              <span className="flex items-center gap-1"><Calendar className="h-4 w-4" /> Joined {profile.createdAt ? formatDate(profile.createdAt) : 'N/A'}</span>
            </div>
            {hasUniversity ? (
              <div className="flex items-center gap-3 mt-2">
                <span className="flex items-center gap-1.5 text-sm text-brand-600 dark:text-brand-400">
                  <Building2 className="h-4 w-4" />
                  <span className="font-medium">{profile.university.name}</span>
                </span>
                {profile.major && (
                  <span className="text-xs bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 px-2 py-0.5 rounded-full">
                    {profile.major.name}
                  </span>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1.5 mt-2 text-sm text-gray-400 dark:text-surface-500">
                <Globe className="h-4 w-4" />
                <span>Public viewer</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Stats */}
      {hasUniversity && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Contribution Score', value: profile.contributionScore, icon: TrendingUp, color: 'text-brand-600 dark:text-brand-400' },
            { label: 'Materials Uploaded', value: profile._count?.materials ?? stats.uploads, icon: FileText, color: 'text-blue-600 dark:text-blue-400' },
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

      {/* Recent Materials */}
      {hasUniversity && (
        <div>
          <h2 className="text-lg font-bold text-gray-900 dark:text-surface-50 mb-3">Recent Materials</h2>
          {recentMaterials.length > 0 ? (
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
              No materials uploaded yet.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
