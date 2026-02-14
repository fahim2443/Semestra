'use client';

import { useState, useCallback, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import MaterialCard from '@/components/material/MaterialCard';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { MATERIAL_TYPE_LABELS, DIFFICULTY_LABELS } from '@/types';

export default function SearchPage() {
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
      <h1 className="text-2xl font-bold text-gray-900">Search Materials</h1>

      <form onSubmit={handleSubmit} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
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
          {[1, 2, 3, 4].map(i => <div key={i} className="h-40 bg-surface-100 rounded-xl animate-pulse" />)}
        </div>
      ) : materials.length > 0 ? (
        <>
          <p className="text-sm text-gray-500">{total} result{total !== 1 ? 's' : ''} found</p>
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
                  className={`px-3 py-1 rounded text-sm ${page === i + 1 ? 'bg-brand-600 text-white' : 'bg-surface-100 text-gray-600'}`}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          )}
        </>
      ) : keyword.trim() ? (
        <div className="text-center py-20 text-gray-400">No materials match your search.</div>
      ) : (
        <div className="text-center py-20 text-gray-400">Enter a keyword to search materials across all universities.</div>
      )}
    </div>
  );
}
