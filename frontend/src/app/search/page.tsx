'use client';

import { useState, useCallback, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { api } from '@/lib/api';
import MaterialCard from '@/components/material/MaterialCard';
import { Search, SlidersHorizontal, X, Building2, Users, BookOpen, TrendingUp } from 'lucide-react';
import { MATERIAL_TYPE_LABELS, DIFFICULTY_LABELS } from '@/types';

function SearchContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialQ = searchParams.get('q') || '';

  const [keyword, setKeyword] = useState(initialQ);
  const [materialType, setMaterialType] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [sortBy, setSortBy] = useState('recent');
  const [materials, setMaterials] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);
  const [universities, setUniversities] = useState<any[]>([]);
  const [loadingUnis, setLoadingUnis] = useState(true);

  // Load trending universities on mount
  useEffect(() => {
    api.universities.list()
      .then((unis) => {
        // Sort by member count descending for "trending" effect
        const sorted = [...unis].sort((a: any, b: any) => (b._count?.users || 0) - (a._count?.users || 0));
        setUniversities(sorted);
      })
      .catch(() => {})
      .finally(() => setLoadingUnis(false));
  }, []);

  const doSearch = useCallback(async (p = 1) => {
    if (!keyword.trim()) return;
    setLoading(true);
    try {
      const params: any = { keyword, page: p, limit: 12, sortBy };
      if (materialType) params.materialType = materialType;
      if (difficulty) params.difficultyLevel = difficulty;
      const res = await api.search(params);
      setMaterials(res.materials || []);
      setTotal(res.pagination?.total || 0);
      setPage(p);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [keyword, materialType, difficulty, sortBy]);

  useEffect(() => {
    if (initialQ) doSearch();
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    doSearch(1);
    router.replace(`/search?q=${encodeURIComponent(keyword)}`);
  };

  const totalPages = Math.ceil(total / 12);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-surface-50">Search Materials</h1>

      <form onSubmit={handleSubmit} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 dark:text-surface-500" />
          <input
            type="text"
            className="input-field pl-10"
            placeholder="Search by title, description, chapters..."
            value={keyword}
            onChange={e => setKeyword(e.target.value)}
          />
        </div>
        <button type="submit" className="btn-primary">Search</button>
        <button type="button" onClick={() => setShowFilters(!showFilters)} className="btn-secondary">
          <SlidersHorizontal className="h-4 w-4" />
        </button>
      </form>

      {showFilters && (
        <div className="card flex flex-wrap gap-4">
          <select className="input-field w-48" value={materialType} onChange={e => setMaterialType(e.target.value)}>
            <option value="">All Types</option>
            {Object.entries(MATERIAL_TYPE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
          <select className="input-field w-48" value={difficulty} onChange={e => setDifficulty(e.target.value)}>
            <option value="">All Difficulty</option>
            {Object.entries(DIFFICULTY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
          <select className="input-field w-48" value={sortBy} onChange={e => setSortBy(e.target.value)}>
            <option value="recent">Most Recent</option>
            <option value="downloads">Most Downloaded</option>
            <option value="upvotes">Most Upvoted</option>
            <option value="relevance">Relevance</option>
          </select>
          {(materialType || difficulty) && (
            <button onClick={() => { setMaterialType(''); setDifficulty(''); }} className="btn-ghost text-sm gap-1">
              <X className="h-3 w-3" /> Clear Filters
            </button>
          )}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map(i => <div key={i} className="h-40 bg-surface-100 dark:bg-surface-800 rounded-xl animate-pulse" />)}
        </div>
      ) : materials.length > 0 ? (
        <>
          <p className="text-sm text-gray-500 dark:text-surface-400">{total} result{total !== 1 ? 's' : ''} found</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {materials.map(m => {
              const basePath = m.subject?.semester?.major?.university?.slug
                ? `/university/${m.subject.semester.major.university.slug}/${m.subject.semester.major.id}/${m.subject.semester.id}/${m.subject.id}`
                : undefined;
              return <MaterialCard key={m.id} material={m} basePath={basePath} />;
            })}
          </div>
          {totalPages > 1 && (
            <div className="flex justify-center gap-2">
              {Array.from({ length: totalPages }, (_, i) => (
                <button
                  key={i}
                  onClick={() => doSearch(i + 1)}
                  className={`px-3 py-1 rounded text-sm ${page === i + 1 ? 'bg-brand-600 text-white dark:bg-brand-500' : 'bg-surface-100 text-gray-600 dark:bg-surface-800 dark:text-surface-300'}`}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          )}
        </>
      ) : keyword.trim() ? (
        <div className="text-center py-20 text-gray-400 dark:text-surface-500">No materials match your search.</div>
      ) : (
        <div className="space-y-6">
          {/* Trending Universities */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <TrendingUp className="h-5 w-5 text-brand-600 dark:text-brand-400" />
              <h2 className="text-lg font-semibold text-gray-900 dark:text-surface-50">Trending Universities</h2>
            </div>

            {loadingUnis ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3].map(i => (
                  <div key={i} className="h-36 bg-surface-100 dark:bg-surface-800 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : universities.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {universities.map((uni: any) => (
                  <Link
                    key={uni.id}
                    href={`/university/${uni.slug}`}
                    className="group rounded-xl border-2 border-gray-100 dark:border-surface-800 bg-white dark:bg-surface-900 p-5 hover:border-brand-200 dark:hover:border-brand-800 hover:shadow-md transition-all"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-lg bg-brand-50 dark:bg-brand-950/60 flex items-center justify-center flex-shrink-0">
                        <Building2 className="h-5 w-5 text-brand-600 dark:text-brand-400" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-semibold text-gray-900 dark:text-surface-50 group-hover:text-brand-700 dark:group-hover:text-brand-300 transition-colors truncate">
                          {uni.name}
                        </h3>
                        <p className="text-xs text-gray-400 dark:text-surface-500 mt-0.5">@{uni.emailDomain}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 mt-4 text-sm text-gray-500 dark:text-surface-400">
                      <span className="flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        {uni._count?.users || 0} members
                      </span>
                      <span className="flex items-center gap-1">
                        <BookOpen className="h-3.5 w-3.5" />
                        {uni._count?.majors || 0} majors
                      </span>
                    </div>
                    <span className={`inline-block mt-3 text-xs font-medium px-2 py-0.5 rounded-full ${
                      uni.viewAccess === 'PUBLIC'
                        ? 'text-green-700 bg-green-50 dark:text-green-300 dark:bg-green-950/50'
                        : 'text-amber-700 bg-amber-50 dark:text-amber-300 dark:bg-amber-950/50'
                    }`}>
                      {uni.viewAccess === 'PUBLIC' ? 'Public' : 'Private'}
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 text-gray-400 dark:text-surface-500">
                <Building2 className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>No universities yet. Be the first to create one!</p>
              </div>
            )}
          </div>

          <p className="text-center text-sm text-gray-400 dark:text-surface-500 pt-4">
            Use the search bar above to find materials across all universities
          </p>
        </div>
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="flex min-h-[50vh] items-center justify-center"><div className="h-8 w-8 rounded-full border-2 border-brand-200 border-t-brand-600 animate-spin" /></div>}>
      <SearchContent />
    </Suspense>
  );
}
