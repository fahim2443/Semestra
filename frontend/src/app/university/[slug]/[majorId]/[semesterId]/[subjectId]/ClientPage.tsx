'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { api } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import Breadcrumb from '@/components/layout/Breadcrumb';
import MaterialCard from '@/components/material/MaterialCard';
import UploadForm from '@/components/material/UploadForm';
import {
  Upload, FileQuestion, SortAsc, Filter, Search, Download, MessageSquarePlus, X, CheckCircle, Clock,
} from 'lucide-react';
import { MATERIAL_TYPE_LABELS, EXAM_TYPE_LABELS, MaterialType, ExamType, MaterialRequest } from '@/types';
import { canContributeToUniversity, canUploadToMajor } from '@/lib/permissions';
import FolderBookmarkButton from '@/components/material/FolderBookmarkButton';
import { GlowButton } from '@/components/ui/shiny-button-1';
import { ShimmerButton } from '@/components/ui/shimmer-button';
import Loading from '@/components/ui/circle-unique-load';
import { NotFound } from '@/components/ui/not-found-2';

type SortOption = 'createdAt' | 'downloads' | 'upvotes' | 'examRelevance';

export default function SubjectPage() {
  const params = useParams<{
    slug: string; majorId: string; semesterId: string; subjectId: string;
  }>();
  const { slug, majorId, semesterId, subjectId } = params;
  const { user, loading: authLoading } = useRequireAuth();

  const [subject, setSubject] = useState<any>(null);
  const [materials, setMaterials] = useState<any[]>([]);
  const [questionPapers, setQuestionPapers] = useState<any>(null);
  const [pagination, setPagination] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showUpload, setShowUpload] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'questions' | 'requests'>('all');
  const [downloading, setDownloading] = useState(false);
  const [droppedFiles, setDroppedFiles] = useState<File[]>([]);
  const [pageDragActive, setPageDragActive] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('createdAt');
  const [materialType, setMaterialType] = useState('');
  const [examType, setExamType] = useState('');
  const [page, setPage] = useState(1);

  // Requests state
  const [requests, setRequests] = useState<MaterialRequest[]>([]);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [requestForm, setRequestForm] = useState({ title: '', description: '', materialType: '', examType: '', examYear: '' });
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [fulfillState, setFulfillState] = useState<{ requestId: string; open: boolean } | null>(null);
  const [subjectMaterials, setSubjectMaterials] = useState<any[]>([]);
  const [selectedMaterial, setSelectedMaterial] = useState('');
  const [fulfilling, setFulfilling] = useState(false);
  const [requestStatusFilter, setRequestStatusFilter] = useState<'OPEN' | 'FULFILLED' | 'CLOSED'>('OPEN');

  const basePath = `/university/${slug}/${majorId}/${semesterId}/${subjectId}`;

  // Page-level drag-and-drop handlers
  const handlePageDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setPageDragActive(true);
    } else if (e.type === 'dragleave') {
      // Only deactivate if leaving the container (not entering a child)
      if (e.currentTarget === e.target) setPageDragActive(false);
    }
  }, []);

  const handlePageDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setPageDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      setDroppedFiles(Array.from(e.dataTransfer.files));
      setShowUpload(true);
    }
  }, []);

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
    if (authLoading) return;
    Promise.all([
      api.structure.getSubject(subjectId),
      api.materials.getQuestionPapers(subjectId),
    ]).then(([subj, qp]) => {
      setSubject(subj);
      setQuestionPapers(qp);
    }).catch((err) => {
      const status = typeof err?.status === 'number' ? err.status : undefined;
      if (status !== 401 && status !== 403) {
        console.error(err);
      }
    })
      .finally(() => setLoading(false));
  }, [subjectId, authLoading]);

  useEffect(() => {
    if (authLoading) return;
    fetchMaterials();
  }, [fetchMaterials, authLoading]);

  const handleDownloadSubject = async () => {
    setDownloading(true);
    try {
      const { createSupabaseClient } = await import('@/lib/supabase');
      const supabase = createSupabaseClient();
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;

      if (!token) {
        alert('Authentication required. Please log in.');
        setDownloading(false);
        return;
      }

      await api.structure.downloadSubject(subjectId, token);
    } catch (err: any) {
      alert(err.message || 'Failed to download subject');
    } finally {
      setDownloading(false);
    }
  };

  const fetchRequests = useCallback(async () => {
    setRequestsLoading(true);
    try {
      const result = await api.requests.listBySubject(subjectId, { status: requestStatusFilter });
      setRequests(result.requests);
    } catch (err) {
      console.error(err);
    } finally {
      setRequestsLoading(false);
    }
  }, [subjectId, requestStatusFilter]);

  useEffect(() => {
    if (activeTab === 'requests') fetchRequests();
  }, [activeTab, fetchRequests]);

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestForm.title.trim()) return;
    setSubmittingRequest(true);
    try {
      await api.requests.create({
        subjectId,
        title: requestForm.title,
        description: requestForm.description || undefined,
        materialType: requestForm.materialType || undefined,
        examType: requestForm.examType || undefined,
        examYear: requestForm.examYear ? parseInt(requestForm.examYear) : undefined,
      });
      setShowRequestForm(false);
      setRequestForm({ title: '', description: '', materialType: '', examType: '', examYear: '' });
      fetchRequests();
    } catch (err: any) {
      alert(err.message || 'Failed to create request');
    } finally {
      setSubmittingRequest(false);
    }
  };

  const openFulfillModal = async (requestId: string) => {
    setFulfillState({ requestId, open: true });
    setSelectedMaterial('');
    // load materials for this subject
    try {
      const result = await api.materials.listBySubject(subjectId, { limit: '50' });
      setSubjectMaterials(result.materials);
    } catch (err) {
      console.error(err);
    }
  };

  const handleFulfill = async () => {
    if (!fulfillState || !selectedMaterial) return;
    setFulfilling(true);
    try {
      await api.requests.fulfill(fulfillState.requestId, selectedMaterial);
      setFulfillState(null);
      fetchRequests();
    } catch (err: any) {
      alert(err.message || 'Failed to fulfill request');
    } finally {
      setFulfilling(false);
    }
  };

  const handleCloseRequest = async (requestId: string) => {
    if (!confirm('Close this request?')) return;
    try {
      await api.requests.close(requestId);
      fetchRequests();
    } catch (err: any) {
      alert(err.message || 'Failed to close request');
    }
  };

  const STATUS_BADGE: Record<string, string> = {
    OPEN: 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400',
    FULFILLED: 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400',
    CLOSED: 'bg-gray-100 dark:bg-surface-700 text-gray-500 dark:text-surface-400',
  };

  if (loading) return <Loading message="Loading subject..." />;
  if (!subject) return <NotFound code="404" description="Subject not found or may have been removed." />;

  const uni = subject.semester?.major?.university;
  const subjectMajorId = subject.semester?.major?.id;
  const userCanUpload = uni && subjectMajorId ? canUploadToMajor(user, uni.id, subjectMajorId) : false;
  const userCanView = uni ? canContributeToUniversity(user, uni.id) : false;
  const isOtherMajor = userCanView && !userCanUpload && user?.major;

  return (
    <div
      className="space-y-6 relative"
      onDragEnter={userCanUpload ? handlePageDrag : undefined}
      onDragOver={userCanUpload ? handlePageDrag : undefined}
      onDragLeave={userCanUpload ? handlePageDrag : undefined}
      onDrop={userCanUpload ? handlePageDrop : undefined}
    >
      {/* Full-page drop overlay */}
      {pageDragActive && userCanUpload && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-brand-500/10 backdrop-blur-sm border-4 border-dashed border-brand-500 rounded-xl pointer-events-none">
          <div className="bg-white dark:bg-surface-900 rounded-2xl px-8 py-6 shadow-xl text-center">
            <Upload className="h-10 w-10 text-brand-500 mx-auto mb-2" />
            <p className="text-lg font-semibold text-gray-900 dark:text-surface-50">Drop files to upload</p>
            <p className="text-sm text-gray-500 dark:text-surface-400">Files will be uploaded to {subject?.name || 'this subject'}</p>
          </div>
        </div>
      )}
      <Breadcrumb items={[
        { label: uni?.name || '', href: `/university/${slug}` },
        { label: subject.semester?.major?.name || '', href: `/university/${slug}/${majorId}` },
        { label: subject.semester?.name || '', href: `/university/${slug}/${majorId}/${semesterId}` },
        { label: subject.name },
      ]} />

      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-surface-50">{subject.name}</h1>
            <p className="text-gray-400 dark:text-surface-500 mt-0.5">{subject.code} · {subject._count?.materials || 0} materials</p>
          </div>
          <FolderBookmarkButton itemType="SUBJECT" itemId={subjectId} className="mt-1" />
        </div>
        <div className="flex items-center gap-2">
          {user?.isVerified && (
            <GlowButton
              onClick={handleDownloadSubject}
              disabled={downloading || (subject._count?.materials || 0) === 0}
              className="gap-1.5"
            >
              <Download className="h-4 w-4" />
              {downloading ? 'Downloading...' : 'Download'}
            </GlowButton>
          )}
          {userCanUpload && (
            <ShimmerButton onClick={() => setShowUpload(true)} className="gap-1.5">
              <Upload className="h-4 w-4" />
              Upload
            </ShimmerButton>
          )}
        </div>
      </div>

      {/* Cross-major viewing info */}
      {isOtherMajor && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 dark:bg-blue-950/40 dark:border-blue-800 flex items-center gap-2">
          <span className="text-sm text-blue-700 dark:text-blue-300">
            You&apos;re viewing materials from <strong>{subject.semester?.major?.name}</strong>. You can view and download, but only <strong>{user?.major?.name}</strong> majors can upload here.
          </span>
        </div>
      )}

      {/* No major selected info */}
      {userCanView && !userCanUpload && !user?.major && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 dark:bg-amber-950/40 dark:border-amber-800 flex items-center gap-2">
          <span className="text-sm text-amber-700 dark:text-amber-300">
            Select your major to upload materials. You can view and download from any major.
          </span>
        </div>
      )}

      {/* Topics */}
      {subject.topics?.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {subject.topics.map((t: any) => (
            <span key={t.id} className="badge-primary">{t.name}</span>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-surface-200 dark:border-surface-700">
        <button
          onClick={() => setActiveTab('all')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'all'
              ? 'border-brand-600 text-brand-600 dark:border-brand-400 dark:text-brand-400'
              : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-surface-400 dark:hover:text-surface-300'
          }`}
        >
          All Materials
        </button>
        <button
          onClick={() => setActiveTab('questions')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'questions'
              ? 'border-brand-600 text-brand-600 dark:border-brand-400 dark:text-brand-400'
              : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-surface-400 dark:hover:text-surface-300'
          }`}
        >
          <FileQuestion className="h-4 w-4" />
          Question Papers (Last 5 Years)
        </button>
        <button
          onClick={() => setActiveTab('requests')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'requests'
              ? 'border-brand-600 text-brand-600 dark:border-brand-400 dark:text-brand-400'
              : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-surface-400 dark:hover:text-surface-300'
          }`}
        >
          <MessageSquarePlus className="h-4 w-4" />
          Requests
        </button>
      </div>

      {activeTab === 'all' && (
        <>
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 dark:text-surface-500" />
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
              <p className="text-gray-500 dark:text-surface-400">No materials found.</p>
              {user?.isVerified && (
                <ShimmerButton onClick={() => setShowUpload(true)} className="mt-4 gap-1.5">
                  <Upload className="h-4 w-4" />
                  Be the first to upload
                </ShimmerButton>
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
                        <span className="text-gray-400 dark:text-surface-500">...</span>
                        <button
                          onClick={() => setPage(p)}
                          className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
                            p === page ? 'bg-brand-600 dark:bg-brand-500 text-white' : 'hover:bg-surface-100 dark:hover:bg-surface-800 text-gray-600 dark:text-surface-400'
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
                        p === page ? 'bg-brand-600 dark:bg-brand-500 text-white' : 'hover:bg-surface-100 dark:hover:bg-surface-800 text-gray-600 dark:text-surface-400'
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
              <FileQuestion className="h-10 w-10 text-gray-300 dark:text-surface-600 mx-auto mb-3" />
              <p className="text-gray-500 dark:text-surface-400">No question papers uploaded yet.</p>
            </div>
          ) : (
            Object.entries(questionPapers.grouped as Record<string, any[]>)
              .sort(([a], [b]) => parseInt(b) - parseInt(a))
              .map(([year, papers]) => (
                <div key={year}>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-surface-50 mb-3">{year}</h3>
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
          onSuccess={() => { setShowUpload(false); setDroppedFiles([]); fetchMaterials(); }}
          onClose={() => { setShowUpload(false); setDroppedFiles([]); }}
          initialFiles={droppedFiles.length > 0 ? droppedFiles : undefined}
        />
      )}

      {/* ─── Requests Tab ─────────────────────────────────────────── */}
      {activeTab === 'requests' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {(['OPEN', 'FULFILLED', 'CLOSED'] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setRequestStatusFilter(s)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    requestStatusFilter === s
                      ? 'bg-brand-600 dark:bg-brand-500 text-white'
                      : 'bg-surface-100 dark:bg-surface-800 text-gray-600 dark:text-surface-400 hover:bg-surface-200 dark:hover:bg-surface-700'
                  }`}
                >
                  {s.charAt(0) + s.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
            {user && (
              <ShimmerButton onClick={() => setShowRequestForm(true)} className="gap-1.5">
                <MessageSquarePlus className="h-4 w-4" />
                New Request
              </ShimmerButton>
            )}
          </div>

          {requestsLoading ? (
            <div className="animate-pulse space-y-3">
              {[1, 2, 3].map((i) => <div key={i} className="h-24 bg-surface-100 dark:bg-surface-800 rounded-xl" />)}
            </div>
          ) : requests.length === 0 ? (
            <div className="card text-center py-16">
              <MessageSquarePlus className="h-10 w-10 text-gray-300 dark:text-surface-600 mx-auto mb-3" />
              <p className="text-gray-500 dark:text-surface-400">
                {requestStatusFilter === 'OPEN' ? 'No open requests yet.' : `No ${requestStatusFilter.toLowerCase()} requests.`}
              </p>
              {user && requestStatusFilter === 'OPEN' && (
                <ShimmerButton onClick={() => setShowRequestForm(true)} className="mt-4 gap-1.5">
                  <MessageSquarePlus className="h-4 w-4" />
                  Request a material
                </ShimmerButton>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {requests.map((req) => (
                <div key={req.id} className="card p-4 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_BADGE[req.status]}`}>
                          {req.status === 'OPEN' && <Clock className="h-3 w-3" />}
                          {req.status === 'FULFILLED' && <CheckCircle className="h-3 w-3" />}
                          {req.status}
                        </span>
                        {req.materialType && (
                          <span className="badge-secondary text-xs">{MATERIAL_TYPE_LABELS[req.materialType as MaterialType]}</span>
                        )}
                        {req.examType && (
                          <span className="badge-secondary text-xs">{EXAM_TYPE_LABELS[req.examType as ExamType]}</span>
                        )}
                        {req.examYear && (
                          <span className="badge-secondary text-xs">{req.examYear}</span>
                        )}
                      </div>
                      <p className="mt-1 font-medium text-gray-900 dark:text-surface-50">{req.title}</p>
                      {req.description && (
                        <p className="text-sm text-gray-500 dark:text-surface-400 mt-0.5">{req.description}</p>
                      )}
                      <p className="text-xs text-gray-400 dark:text-surface-500 mt-1">
                        by {req.requester?.displayName} · {new Date(req.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    {/* Actions */}
                    {req.status === 'OPEN' && user?.isVerified && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => openFulfillModal(req.id)}
                          className="btn-secondary text-xs gap-1"
                        >
                          <CheckCircle className="h-3.5 w-3.5" />
                          Fulfill
                        </button>
                        {(user.id === req.requesterId ||
                          ['ADMIN', 'CLASS_REP'].includes(user.role)) && (
                          <button
                            onClick={() => handleCloseRequest(req.id)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                            title="Close request"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  {/* Fulfillments */}
                  {req.fulfillments && req.fulfillments.length > 0 && (
                    <div className="border-t border-surface-200 dark:border-surface-700 pt-2 mt-2 space-y-1">
                      {req.fulfillments.map((f) => (
                        <div key={f.id} className="flex items-center gap-2 text-sm">
                          <CheckCircle className="h-3.5 w-3.5 text-green-500 shrink-0" />
                          <span className="text-gray-600 dark:text-surface-300 truncate">{f.material?.title}</span>
                          <span className="text-xs text-gray-400 dark:text-surface-500 shrink-0">
                            by {f.material?.uploader?.displayName}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* New Request Form Modal */}
      {showRequestForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-surface-900 rounded-2xl shadow-xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-surface-50">Request a Material</h2>
              <button onClick={() => setShowRequestForm(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-surface-300">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateRequest} className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-surface-300 mb-1">Title *</label>
                <input
                  type="text"
                  className="input-field w-full"
                  placeholder="e.g. CSE221 Midterm 2023 Question Paper"
                  value={requestForm.title}
                  onChange={(e) => setRequestForm({ ...requestForm, title: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-surface-300 mb-1">Description</label>
                <textarea
                  className="input-field w-full resize-none"
                  rows={2}
                  placeholder="Any additional details..."
                  value={requestForm.description}
                  onChange={(e) => setRequestForm({ ...requestForm, description: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-surface-300 mb-1">Material Type</label>
                  <select
                    className="input-field w-full"
                    value={requestForm.materialType}
                    onChange={(e) => setRequestForm({ ...requestForm, materialType: e.target.value })}
                  >
                    <option value="">Any</option>
                    {Object.entries(MATERIAL_TYPE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-surface-300 mb-1">Exam Type</label>
                  <select
                    className="input-field w-full"
                    value={requestForm.examType}
                    onChange={(e) => setRequestForm({ ...requestForm, examType: e.target.value })}
                  >
                    <option value="">Any</option>
                    {Object.entries(EXAM_TYPE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-surface-300 mb-1">Exam Year</label>
                <input
                  type="number"
                  className="input-field w-full"
                  placeholder="e.g. 2023"
                  value={requestForm.examYear}
                  onChange={(e) => setRequestForm({ ...requestForm, examYear: e.target.value })}
                  min={2000}
                  max={2099}
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowRequestForm(false)} className="btn-secondary">
                  Cancel
                </button>
                <ShimmerButton type="submit" disabled={submittingRequest || !requestForm.title.trim()}>
                  {submittingRequest ? 'Submitting...' : 'Submit Request'}
                </ShimmerButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Fulfill Modal */}
      {fulfillState?.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-surface-900 rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-surface-50">Fulfill Request</h2>
              <button onClick={() => setFulfillState(null)} className="text-gray-400 hover:text-gray-600 dark:hover:text-surface-300">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-sm text-gray-500 dark:text-surface-400">
              Select an uploaded material from this subject that satisfies this request.
            </p>
            <select
              className="input-field w-full"
              value={selectedMaterial}
              onChange={(e) => setSelectedMaterial(e.target.value)}
            >
              <option value="">– Select material –</option>
              {subjectMaterials.map((m: any) => (
                <option key={m.id} value={m.id}>
                  {m.title} ({MATERIAL_TYPE_LABELS[m.materialType as MaterialType] ?? m.materialType})
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-3">
              <button onClick={() => setFulfillState(null)} className="btn-secondary">Cancel</button>
              <ShimmerButton
                onClick={handleFulfill}
                disabled={!selectedMaterial || fulfilling}
                className="gap-1.5"
              >
                <CheckCircle className="h-4 w-4" />
                {fulfilling ? 'Fulfilling...' : 'Mark as Fulfilled'}
              </ShimmerButton>
            </div>
          </div>
        </div>
      )}    </div>
  );
}