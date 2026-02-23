'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { Building2, Users, FolderTree, Globe, Lock } from 'lucide-react';

export default function UniversitiesPage() {
  const { loading: authLoading } = useRequireAuth();
  const [universities, setUniversities] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    api.universities.list()
      .then(setUniversities)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [authLoading]);

  if (loading) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-surface-50">Universities</h1>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-36 bg-surface-100 dark:bg-surface-800 rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Building2 className="h-7 w-7 text-brand-600 dark:text-brand-400" />
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-surface-50">Explore Universities</h1>
          <p className="text-gray-500 dark:text-surface-400">Browse all university groups on Semestra</p>
        </div>
      </div>

      {universities.length === 0 ? (
        <div className="text-center py-20 text-gray-400 dark:text-surface-500">
          No university groups yet. Be the first to create one!
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {universities.map((uni: any) => (
            <Link
              key={uni.id}
              href={`/university/${uni.slug}`}
              className="card group hover:border-brand-300 dark:hover:border-brand-700 transition-colors"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between">
                  <div className="h-12 w-12 rounded-xl bg-brand-50 dark:bg-brand-950/60 flex items-center justify-center">
                    <Building2 className="h-6 w-6 text-brand-600 dark:text-brand-400" />
                  </div>
                  {uni.viewAccess === 'PUBLIC' ? (
                    <span className="inline-flex items-center gap-1 text-xs text-green-600 bg-green-50 dark:text-green-400 dark:bg-green-950/50 rounded-full px-2 py-0.5">
                      <Globe className="h-3 w-3" /> Public
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs text-gray-500 bg-gray-100 dark:text-surface-400 dark:bg-surface-800 rounded-full px-2 py-0.5">
                      <Lock className="h-3 w-3" /> Members only
                    </span>
                  )}
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900 dark:text-surface-50 group-hover:text-brand-600 dark:group-hover:text-brand-400">
                    {uni.name}
                  </h3>
                  <p className="text-xs text-gray-400 dark:text-surface-500 mt-0.5">@{uni.emailDomain}</p>
                </div>
                {uni.description && (
                  <p className="text-sm text-gray-500 dark:text-surface-400 line-clamp-2">{uni.description}</p>
                )}
                <div className="flex items-center gap-4 text-xs text-gray-400 dark:text-surface-500 pt-1 border-t border-gray-100 dark:border-surface-800">
                  <span className="flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" />
                    {uni._count?.users || 0} members
                  </span>
                  <span className="flex items-center gap-1">
                    <FolderTree className="h-3.5 w-3.5" />
                    {uni._count?.majors || 0} departments
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
