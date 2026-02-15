'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import Breadcrumb from '@/components/layout/Breadcrumb';
import MaterialCard from '@/components/material/MaterialCard';
import UploadForm from '@/components/material/UploadForm';
import {
  Upload, FileQuestion, SortAsc, Filter, Search,
} from 'lucide-react';
import { MATERIAL_TYPE_LABELS, EXAM_TYPE_LABELS, MaterialType, ExamType } from '@/types';
import { canContributeToUniversity } from '@/lib/permissions';

type SortOption = 'createdAt' | 'downloads' | 'upvotes' | 'examRelevance';

export default function SubjectPage() {
  const params = useParams<{
    slug: string; majorId: string; semesterId: string; subjectId: string;
  }>();
  const { slug, majorId, semesterId, subjectId } = params;
  const { user } = useAuth();

  const [subject, setSubject] = useState<any>(null);
  const [materials, setMaterials] = useState<any[]>([]);
  const [questionPapers, setQuestionPapers] = useState<any>(null);
  const [pagination, setPagination] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showUpload, setShowUpload] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'questions'>('all');

  // Filters
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('createdAt');
  const [materialType, setMaterialType] = useState('');
  const [examType, setExamType] = useState('');
  const [page, setPage] = useState(1);

  const basePath = `/university/${slug}/${majorId}/${semesterId}/${subjectId}`;

  const fetchMaterials = useCallback(async () => {
    const queryParams: Record<string, string> = {
      page: String(page),
      limit: '20',
      sortBy,
      sortOrder: 'desc',
    };
    if (search) queryParams.search = search;
    if (materialType) queryParams.materialType = materialType;
    if (examType) queryParams.examType = examType;

    const result = await api.materials.listBySubject(subjectId, queryParams);
    setMaterials(result.materials);
    setPagination(result.pagination);
  }, [subjectId, page, sortBy, search, materialType, examType]);

  useEffect(() => {
    Promise.all([
      api.structure.getSubject(subjectId),
      api.materials.getQuestionPapers(subjectId),
    ]).then(([subj, qp]) => {
      setSubject(subj);
      setQuestionPapers(qp);
    }).catch(console.error)
      .finally(() => setLoading(false));
  }, [subjectId]);

  useEffect(() => {
    fetchMaterials();
  }, [fetchMaterials]);

  if (loading) return <div className="animate-pulse h-60 bg-surface-100 rounded-xl" />;
  if (!subject) return <div className="text-center py-20 text-gray-500">Subject not found</div>;

  const uni = subject.semester?.major?.university;
  const userCanUpload = uni ? canContributeToUniversity(user, uni.id) : false;

  return (
    <div className="space-y-6">
      <Breadcrumb items={[
        { label: uni?.name || '', href: `/university/${slug}` },
        { label: subject.semester?.major?.name || '', href: `/university/${slug}/${majorId}` },
        { label: subject.semester?.name || '', href: `/university/${slug}/${majorId}/${semesterId}` },
        { label: subject.name },
      ]} />

      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{subject.name}</h1>
          <p className="text-gray-400 mt-0.5">{subject.code} · {subject._count?.materials || 0} materials</p>
        </div>
        {userCanUpload && (
          <button onClick={() => setShowUpload(true)} className="btn-primary gap-1.5">
            <Upload className="h-4 w-4" />
            Upload
          </button>
        )}
      </div>

      {/* Topics */}
      {subject.topics?.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {subject.topics.map((t: any) => (
            <span key={t.id} className="badge-primary">{t.name}</span>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-surface-200">
        <button
          onClick={() => setActiveTab('all')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'all'
              ? 'border-brand-600 text-brand-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          All Materials
        </button>
        <button
          onClick={() => setActiveTab('questions')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'questions'
              ? 'border-brand-600 text-brand-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          <FileQuestion className="h-4 w-4" />
          Question Papers (Last 5 Years)
        </button>
      </div>

      {activeTab === 'all' && (
        <>
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                className="input-field pl-9"
                placeholder="Search materials..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              />
            </div>

            <select
              className="input-field w-auto"
              value={materialType}
              onChange={(e) => { setMaterialType(e.target.value); setPage(1); }}
            >
              <option value="">All types</option>
              {Object.entries(MATERIAL_TYPE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>

            <select
              className="input-field w-auto"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
            >
              <option value="createdAt">Most Recent</option>
              <option value="downloads">Most Downloaded</option>
              <option value="upvotes">Most Upvoted</option>
              <option value="examRelevance">Exam Relevance</option>
            </select>
          </div>

          {/* Materials Grid */}
          {materials.length === 0 ? (
            <div className="card text-center py-16">
              <p className="text-gray-500">No materials found.</p>
              {user?.isVerified && (
                <button onClick={() => setShowUpload(true)} className="btn-primary mt-4 gap-1.5">
                  <Upload className="h-4 w-4" />
                  Be the first to upload
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {materials.map((m: any) => (
                <MaterialCard key={m.id} material={m} basePath={basePath} />
              ))}
            </div>
          )}

          {/* Pagination */}
          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-4">
              {Array.from({ length: pagination.totalPages }, (_, i) => i + 1)
                .filter(p => Math.abs(p - page) <= 2 || p === 1 || p === pagination.totalPages)
                .map((p, idx, arr) => {
                  if (idx > 0 && p - arr[idx - 1] > 1) {
                    return (
                      <span key={`gap-${p}`}>
                        <span className="text-gray-400">...</span>
                        <button
                          onClick={() => setPage(p)}
                          className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
                            p === page ? 'bg-brand-600 text-white' : 'hover:bg-surface-100 text-gray-600'
                          }`}
                        >
                          {p}
                        </button>
                      </span>
                    );
                  }
                  return (
                    <button
                      key={p}
                      onClick={() => setPage(p)}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
                        p === page ? 'bg-brand-600 text-white' : 'hover:bg-surface-100 text-gray-600'
                      }`}
                    >
                      {p}
                    </button>
                  );
                })
              }
            </div>
          )}
        </>
      )}

      {activeTab === 'questions' && questionPapers && (
        <div className="space-y-6">
          {questionPapers.papers.length === 0 ? (
            <div className="card text-center py-16">
              <FileQuestion className="h-10 w-10 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">No question papers uploaded yet.</p>
            </div>
          ) : (
            Object.entries(questionPapers.grouped as Record<string, any[]>)
              .sort(([a], [b]) => parseInt(b) - parseInt(a))
              .map(([year, papers]) => (
                <div key={year}>
                  <h3 className="text-lg font-semibold text-gray-900 mb-3">{year}</h3>
                  <div className="space-y-3">
                    {papers.map((m: any) => (
                      <MaterialCard key={m.id} material={m} basePath={basePath} />
                    ))}
                  </div>
                </div>
              ))
          )}
        </div>
      )}

      {/* Upload Modal */}
      {showUpload && (
        <UploadForm
          subjectId={subjectId}
          topics={subject.topics || []}
          onSuccess={() => { setShowUpload(false); fetchMaterials(); }}
          onClose={() => setShowUpload(false)}
        />
      )}
    </div>
  );
}
