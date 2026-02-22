'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import Breadcrumb from '@/components/layout/Breadcrumb';
import { formatFileSize, formatDate, formatRelativeTime } from '@/lib/utils';
import {
  Download, ThumbsUp, Clock, Star,
  FileText, History, Activity, Trash2, RotateCcw,
  ExternalLink, Eye, EyeOff, Maximize2, Image as ImageIcon, Bookmark,
} from 'lucide-react';
import {
  MATERIAL_TYPE_LABELS, EXAM_TYPE_LABELS, DIFFICULTY_LABELS,
} from '@/types';

export default function MaterialDetailPage() {
  const params = useParams<{
    slug: string; majorId: string; semesterId: string; subjectId: string; materialId: string;
  }>();
  const { slug, majorId, semesterId, subjectId, materialId } = params;
  const { user } = useAuth();

  const [material, setMaterial] = useState<any>(null);
  const [versions, setVersions] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'info' | 'versions' | 'activity'>('info');
  const [upvoting, setUpvoting] = useState(false);
  const [savingBookmark, setSavingBookmark] = useState(false);
  const [bookmarkCollections, setBookmarkCollections] = useState<any[]>([]);
  const [selectedCollectionId, setSelectedCollectionId] = useState('');
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [showPreview, setShowPreview] = useState(true);

  const fetchMaterial = async () => {
    try {
      const [mat, vers, logData] = await Promise.all([
        api.materials.getById(materialId),
        api.materials.getVersions(materialId),
        api.materials.getLogs(materialId).catch(() => ({ logs: [] })),
      ]);
      setMaterial(mat);
      setVersions(vers);
      setLogs(logData.logs || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchMaterial(); }, [materialId]);

  useEffect(() => {
    if (!user) {
      setBookmarkCollections([]);
      setSelectedCollectionId('');
      setIsBookmarked(false);
      return;
    }

    (async () => {
      try {
        const [collectionsRes, statusRes] = await Promise.all([
          api.bookmarks.listCollections().catch(() => []),
          api.bookmarks.getMaterialStatus(materialId).catch(() => ({ isBookmarked: false, collectionIds: [] })),
        ]);

        setBookmarkCollections(collectionsRes || []);
        setIsBookmarked(!!statusRes?.isBookmarked);

        if (statusRes?.collectionIds?.length) {
          setSelectedCollectionId(statusRes.collectionIds[0]);
        } else if ((collectionsRes || []).length > 0) {
          setSelectedCollectionId(collectionsRes[0].id);
        } else {
          setSelectedCollectionId('');
        }
      } catch (err) {
        console.error(err);
      }
    })();
  }, [user, materialId]);

  const handleUpvote = async () => {
    if (!user || upvoting) return;
    setUpvoting(true);
    try {
      await api.materials.toggleUpvote(materialId);
      await fetchMaterial();
    } catch (err) {
      console.error(err);
    } finally {
      setUpvoting(false);
    }
  };

  const handleDownload = async () => {
    try {
      const result = await api.materials.download(materialId);
      window.open(result.fileUrl, '_blank');
      setMaterial((m: any) => m ? { ...m, downloadCount: result.downloadCount } : m);
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleBookmark = async () => {
    if (!user || savingBookmark) return;

    setSavingBookmark(true);
    try {
      await api.bookmarks.toggle(materialId, selectedCollectionId || undefined);

      const [collectionsRes, statusRes] = await Promise.all([
        api.bookmarks.listCollections().catch(() => []),
        api.bookmarks.getMaterialStatus(materialId).catch(() => ({ isBookmarked: false, collectionIds: [] })),
      ]);

      setBookmarkCollections(collectionsRes || []);
      setIsBookmarked(!!statusRes?.isBookmarked);

      if (statusRes?.collectionIds?.length) {
        setSelectedCollectionId(statusRes.collectionIds[0]);
      } else if ((collectionsRes || []).length > 0) {
        setSelectedCollectionId(collectionsRes[0].id);
      } else {
        setSelectedCollectionId('');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSavingBookmark(false);
    }
  };

  const handleSoftDelete = async () => {
    if (!confirm('Are you sure you want to delete this material?')) return;
    try {
      await api.materials.softDelete(materialId);
      await fetchMaterial();
    } catch (err) {
      console.error(err);
    }
  };

  const handleRestore = async () => {
    try {
      await api.materials.restore(materialId);
      await fetchMaterial();
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) return <div className="animate-pulse h-60 bg-surface-100 dark:bg-surface-800 rounded-xl" />;
  if (!material) return <div className="text-center py-20 text-gray-500 dark:text-surface-400">Material not found</div>;

  const sub = material.subject;
  const uni = sub?.semester?.major?.university;
  const canDelete = user && (
    ['CLASS_REP', 'ADMIN'].includes(user.role)
  );
  const isVerified = user?.isVerified;

  // Unverified users can see material metadata but not access content
  if (user && !isVerified) {
    return (
      <div className="space-y-6">
        <Breadcrumb items={[
          { label: uni?.name || '', href: `/university/${slug}` },
          { label: sub?.semester?.major?.name || '', href: `/university/${slug}/${majorId}` },
          { label: sub?.semester?.name || '', href: `/university/${slug}/${majorId}/${semesterId}` },
          { label: sub?.name || '', href: `/university/${slug}/${majorId}/${semesterId}/${subjectId}` },
          { label: material.title },
        ]} />
        <div className="card text-center py-16">
          <EyeOff className="h-12 w-12 text-gray-300 dark:text-surface-600 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-gray-900 dark:text-surface-50 mb-2">{material.title}</h2>
          <p className="text-gray-500 dark:text-surface-400 mb-1">
            {MATERIAL_TYPE_LABELS[material.materialType as keyof typeof MATERIAL_TYPE_LABELS]}
            {material.examType && material.examYear && ` · ${EXAM_TYPE_LABELS[material.examType as keyof typeof EXAM_TYPE_LABELS]} ${material.examYear}`}
          </p>
          <p className="text-sm text-gray-400 dark:text-surface-500 mb-6">by {material.uploader?.displayName}</p>
          <div className="bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800 rounded-lg p-4 max-w-md mx-auto">
            <p className="text-amber-800 dark:text-amber-200 font-medium">Verify your email to access materials</p>
            <p className="text-amber-600 dark:text-amber-400 text-sm mt-1">You can browse the university structure, but downloading, viewing, and upvoting materials requires email verification.</p>
            <a
              href={`/auth/verify?userId=${user.id}&email=${encodeURIComponent(user.email)}`}
              className="btn-primary mt-4 inline-block"
            >
              Verify Email
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Breadcrumb items={[
        { label: uni?.name || '', href: `/university/${slug}` },
        { label: sub?.semester?.major?.name || '', href: `/university/${slug}/${majorId}` },
        { label: sub?.semester?.name || '', href: `/university/${slug}/${majorId}/${semesterId}` },
        { label: sub?.name || '', href: `/university/${slug}/${majorId}/${semesterId}/${subjectId}` },
        { label: material.title },
      ]} />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="badge-primary">
              {MATERIAL_TYPE_LABELS[material.materialType as keyof typeof MATERIAL_TYPE_LABELS]}
            </span>
            {material.isImportant && (
              <span className="badge-warning flex items-center gap-0.5">
                <Star className="h-3 w-3" /> Important
              </span>
            )}
            {material.difficultyLevel && (
              <span className={`badge ${
                material.difficultyLevel === 'EASY' ? 'bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-300' :
                material.difficultyLevel === 'MEDIUM' ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/50 dark:text-yellow-300' :
                'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300'
              }`}>
                {DIFFICULTY_LABELS[material.difficultyLevel as keyof typeof DIFFICULTY_LABELS]}
              </span>
            )}
            {material.examType && material.examYear && (
              <span className="badge bg-purple-100 text-purple-700 dark:bg-purple-900/50 dark:text-purple-300">
                {EXAM_TYPE_LABELS[material.examType as keyof typeof EXAM_TYPE_LABELS]} {material.examYear}
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-surface-50">{material.title}</h1>
          {material.description && (
            <p className="text-gray-500 dark:text-surface-400 mt-2">{material.description}</p>
          )}
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {user && (
            <>
              <select
                value={selectedCollectionId}
                onChange={(e) => setSelectedCollectionId(e.target.value)}
                className="input-field h-10 py-1.5 min-w-[150px]"
              >
                <option value="">Saved (default)</option>
                {bookmarkCollections.map((collection) => (
                  <option key={collection.id} value={collection.id}>{collection.name}</option>
                ))}
              </select>
              <button
                onClick={handleToggleBookmark}
                disabled={savingBookmark}
                className={`btn-secondary gap-1.5 ${isBookmarked ? 'bg-brand-50 dark:bg-brand-950/60 border-brand-300 dark:border-brand-700 text-brand-700 dark:text-brand-300' : ''}`}
              >
                <Bookmark className={`h-4 w-4 ${isBookmarked ? 'fill-brand-500' : ''}`} />
                {isBookmarked ? 'Saved' : 'Save'}
              </button>
            </>
          )}
          <button
            onClick={handleUpvote}
            disabled={!user || upvoting}
            className={`btn-secondary gap-1.5 ${material.hasUpvoted ? 'bg-brand-50 dark:bg-brand-950/60 border-brand-300 dark:border-brand-700 text-brand-700 dark:text-brand-300' : ''}`}
          >
            <ThumbsUp className={`h-4 w-4 ${material.hasUpvoted ? 'fill-brand-500' : ''}`} />
            {material.upvoteCount}
          </button>
          <a
            href={material.fileUrl}
            target="_blank"
            rel="noreferrer"
            className="btn-secondary gap-1.5"
          >
            <Eye className="h-4 w-4" />
            View
          </a>
          <button onClick={handleDownload} className="btn-primary gap-1.5">
            <Download className="h-4 w-4" />
            Download
          </button>
        </div>
      </div>

      {/* Chapters / Tags */}
      {material.chapters?.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {material.chapters.map((ch: string, i: number) => (
            <span key={i} className="badge bg-surface-100 dark:bg-surface-800 text-gray-600 dark:text-surface-400">{ch}</span>
          ))}
        </div>
      )}

      {/* Topics */}
      {material.topics?.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {material.topics.map((t: any) => (
            <span key={t.topicId} className="badge-primary">{t.topic.name}</span>
          ))}
        </div>
      )}

      {/* Stats & Meta */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Downloads', value: material.downloadCount, icon: Download },
          { label: 'Upvotes', value: material.upvoteCount, icon: ThumbsUp },
          { label: 'Version', value: `v${material.currentVersion}`, icon: History },
          { label: 'File Size', value: formatFileSize(material.fileSize), icon: FileText },
        ].map((stat) => (
          <div key={stat.label} className="card text-center py-4">
            <stat.icon className="h-5 w-5 text-brand-400 mx-auto mb-1.5" />
            <div className="text-lg font-bold text-gray-900 dark:text-surface-50">{stat.value}</div>
            <div className="text-xs text-gray-400 dark:text-surface-500">{stat.label}</div>
          </div>
        ))}
      </div>

      {/* File Preview */}
      {(() => {
        const fileUrl = material.fileUrl;
        const fileType = (material.fileType || '').toLowerCase();
        const isPdf = fileType === 'application/pdf' || fileUrl?.endsWith('.pdf');
        const isImage = fileType.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(fileUrl || '');

        if (!isPdf && !isImage) return null;

        return (
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-gray-500 dark:text-surface-400 uppercase tracking-wide flex items-center gap-1.5">
                {isPdf ? <FileText className="h-4 w-4" /> : <ImageIcon className="h-4 w-4" />}
                File Preview
              </h3>
              <div className="flex items-center gap-2">
                <a
                  href={fileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-ghost text-xs gap-1"
                  title="Open in new tab"
                >
                  <Maximize2 className="h-3.5 w-3.5" /> Open
                </a>
                <button
                  onClick={() => setShowPreview(!showPreview)}
                  className="btn-ghost text-xs gap-1"
                >
                  {showPreview ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  {showPreview ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>
            {showPreview && (
              isPdf ? (
                <iframe
                  src={fileUrl}
                  className="w-full rounded-lg border border-surface-200 dark:border-surface-700"
                  style={{ height: '70vh', minHeight: '500px' }}
                  title={`Preview: ${material.title}`}
                />
              ) : (
                <div className="flex justify-center bg-surface-50 dark:bg-surface-800 rounded-lg border border-surface-200 dark:border-surface-700 p-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={fileUrl}
                    alt={material.title}
                    className="max-w-full max-h-[70vh] object-contain rounded"
                  />
                </div>
              )
            )}
          </div>
        );
      })()}

      {/* Uploader Info */}
      <div className="card">
        <h3 className="text-sm font-semibold text-gray-500 dark:text-surface-400 uppercase tracking-wide mb-3">
          Uploaded by
        </h3>
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-full bg-brand-100 dark:bg-brand-900/50 flex items-center justify-center text-brand-700 dark:text-brand-300 font-bold text-sm">
            {material.uploader.displayName.charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-gray-900 dark:text-surface-50">{material.uploader.displayName}</span>
            </div>
            <div className="text-xs text-gray-400 dark:text-surface-500">
              {material.uploader.email} · Score: {material.uploader.contributionScore}
            </div>
          </div>
        </div>
        <div className="mt-3 text-xs text-gray-400 dark:text-surface-500 flex items-center gap-1">
          <Clock className="h-3 w-3" />
          Uploaded {formatDate(material.createdAt)} · Updated {formatRelativeTime(material.updatedAt)}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-surface-200 dark:border-surface-700">
        {(['info', 'versions', 'activity'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors capitalize ${
              activeTab === tab
                ? 'border-brand-600 text-brand-600 dark:border-brand-400 dark:text-brand-400'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-surface-400 dark:hover:text-surface-200'
            }`}
          >
            {tab === 'versions' ? `Versions (${versions.length})` :
             tab === 'activity' ? `Activity (${logs.length})` : 'Info'}
          </button>
        ))}
      </div>

      {activeTab === 'info' && (
        <div className="card space-y-3">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div><span className="text-gray-400 dark:text-surface-500">File Type:</span> <span className="text-gray-900 dark:text-surface-50">{material.fileType}</span></div>
            <div><span className="text-gray-400 dark:text-surface-500">Original Name:</span> <span className="text-gray-900 dark:text-surface-50">{material.originalFileName}</span></div>
            <div><span className="text-gray-400 dark:text-surface-500">Type:</span> <span className="text-gray-900 dark:text-surface-50">{MATERIAL_TYPE_LABELS[material.materialType as keyof typeof MATERIAL_TYPE_LABELS]}</span></div>
            <div><span className="text-gray-400 dark:text-surface-500">Subject:</span> <span className="text-gray-900 dark:text-surface-50">{sub?.name} ({sub?.code})</span></div>
          </div>
          {canDelete && !material.isDeleted && (
            <button onClick={handleSoftDelete} className="btn-danger gap-1.5 mt-4">
              <Trash2 className="h-4 w-4" /> Delete Material
            </button>
          )}
          {canDelete && material.isDeleted && (
            <button onClick={handleRestore} className="btn-secondary gap-1.5 mt-4">
              <RotateCcw className="h-4 w-4" /> Restore Material
            </button>
          )}
        </div>
      )}

      {activeTab === 'versions' && (
        <div className="space-y-3">
          {versions.map((v: any) => (
            <div key={v.id} className="card flex items-center justify-between">
              <div>
                <div className="font-medium text-gray-900 dark:text-surface-50">
                  Version {v.versionNumber}
                  {v.versionNumber === material.currentVersion && (
                    <span className="badge-success ml-2">Current</span>
                  )}
                </div>
                {v.changeNote && <p className="text-sm text-gray-500 dark:text-surface-400 mt-0.5">{v.changeNote}</p>}
                <p className="text-xs text-gray-400 dark:text-surface-500 mt-1">
                  {formatDate(v.createdAt)} · {formatFileSize(v.fileSize)}
                </p>
              </div>
              <a href={v.fileUrl} target="_blank" rel="noreferrer" className="btn-ghost gap-1">
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'activity' && (
        <div className="space-y-2">
          {logs.length === 0 ? (
            <p className="text-gray-400 dark:text-surface-500 text-sm">No activity logged yet.</p>
          ) : (
            logs.map((log: any) => (
              <div key={log.id} className="flex items-start gap-3 py-2.5 border-b border-surface-100 dark:border-surface-800 last:border-0">
                <Activity className="h-4 w-4 text-gray-300 dark:text-surface-600 mt-0.5 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-gray-700 dark:text-surface-300">
                    <span className="font-medium">{log.user?.displayName || 'System'}</span>
                    {' '}
                    <span className="text-gray-400 dark:text-surface-500">{log.action.toLowerCase().replace('_', ' ')}</span>
                  </p>
                  <p className="text-xs text-gray-400 dark:text-surface-500">{formatRelativeTime(log.createdAt)}</p>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
