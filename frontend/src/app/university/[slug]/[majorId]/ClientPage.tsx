'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import Breadcrumb from '@/components/layout/Breadcrumb';
import { Calendar, Plus, X, Trash2, Download } from 'lucide-react';
import { canContributeToUniversity, canDelete } from '@/lib/permissions';
import { ShimmerButton } from '@/components/ui/shimmer-button';
import FolderBookmarkButton from '@/components/material/FolderBookmarkButton';
import AnimatedFolder, { FOLDER_GRADIENTS, childrenToProjects } from '@/components/ui/3d-folder';
import Loading from '@/components/ui/circle-unique-load';

export default function MajorPage() {
  const { slug, majorId } = useParams<{ slug: string; majorId: string }>();
  const router = useRouter();
  const { user, loading: authLoading } = useRequireAuth();
  const [semesters, setSemesters] = useState<any[]>([]);
  const [major, setMajor] = useState<any>(null);
  const [university, setUniversity] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showAddSemester, setShowAddSemester] = useState(false);
  const [semName, setSemName] = useState('');
  const [semNumber, setSemNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const userCanContribute = university ? canContributeToUniversity(user, university.id) : false;
  const userCanDelete = canDelete(user) && (user?.university?.id === university?.id || user?.role === 'ADMIN');

  const fetchData = () => {
    Promise.all([
      api.universities.getBySlug(slug),
      api.structure.getSemesters(majorId),
    ]).then(([uni, sems]) => {
      setUniversity(uni);
      const m = uni.majors.find((x: any) => x.id === majorId);
      setMajor(m);
      setSemesters(sems);
    }).catch((err) => {
      const status = typeof err?.status === 'number' ? err.status : undefined;
      if (status !== 401 && status !== 403) {
        console.error(err);
      }
    })
      .finally(() => setLoading(false));
  };

  useEffect(() => { if (!authLoading) fetchData(); }, [slug, majorId, authLoading]);

  const handleAddSemester = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!semName.trim() || !semNumber) return;
    setSubmitting(true);
    try {
      await api.structure.createSemester({
        majorId,
        name: semName.trim(),
        number: parseInt(semNumber),
      });
      setSemName('');
      setSemNumber('');
      setShowAddSemester(false);
      fetchData();
    } catch (err: any) {
      alert(err.message || 'Failed to add semester');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSemester = async (semId: string, semName: string) => {
    if (!confirm(`Delete "${semName}" and all its subjects and materials?`)) return;
    setDeleting(semId);
    try {
      await api.structure.deleteSemester(semId);
      fetchData();
    } catch (err: any) {
      alert(err.message || 'Failed to delete semester');
    } finally {
      setDeleting(null);
    }
  };

  const handleDownloadMajor = async () => {
    setDownloading(true);
    try {
      // Get current session token
      const { createSupabaseClient } = await import('@/lib/supabase');
      const supabase = createSupabaseClient();
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      
      if (!token) {
        alert('Authentication required. Please log in.');
        setDownloading(false);
        return;
      }
      
      await api.structure.downloadMajor(majorId, token);
    } catch (err: any) {
      alert(err.message || 'Failed to download major');
    } finally {
      setDownloading(false);
    }
  };

  if (loading) return <Loading message="Loading semesters..." />;

  return (
    <div className="space-y-6">
      <Breadcrumb items={[
        { label: university?.name || '', href: `/university/${slug}` },
        { label: major?.name || '' },
      ]} />

      <div className="flex items-center gap-3">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-surface-50">
          {major?.name} <span className="text-gray-400 dark:text-surface-500 font-normal text-xl">({major?.code})</span>
        </h1>
        {major?.id && <FolderBookmarkButton itemType="MAJOR" itemId={major.id} />}
      </div>

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-surface-50 flex items-center gap-2">
          <Calendar className="h-5 w-5 text-brand-500 dark:text-brand-400" />
          Semesters
        </h2>
        <div className="flex items-center gap-2">
          {user?.isVerified && (
            <button
              onClick={handleDownloadMajor}
              disabled={downloading || semesters.length === 0}
              title="Download all materials in this major"
              className="btn-secondary gap-1.5 text-sm"
            >
              <Download className="h-4 w-4" />
              {downloading ? 'Downloading...' : 'Download'}
            </button>
          )}
          {userCanContribute && (
            <button onClick={() => setShowAddSemester(!showAddSemester)} className="btn-secondary gap-1.5 text-sm">
              {showAddSemester ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {showAddSemester ? 'Cancel' : 'Add Semester'}
            </button>
          )}
        </div>
      </div>

      {showAddSemester && (
        <form onSubmit={handleAddSemester} className="card flex flex-col sm:flex-row gap-3 items-end">
          <div className="flex-1">
            <label className="block text-xs font-medium text-gray-500 dark:text-surface-400 mb-1">Semester Name</label>
            <input
              type="text"
              value={semName}
              onChange={e => setSemName(e.target.value)}
              placeholder="e.g. 1st Year 1st Semester"
              className="input w-full"
              required
            />
          </div>
          <div className="w-28">
            <label className="block text-xs font-medium text-gray-500 dark:text-surface-400 mb-1">Number</label>
            <input
              type="number"
              min={1}
              value={semNumber}
              onChange={e => setSemNumber(e.target.value)}
              placeholder="e.g. 1"
              className="input w-full"
              required
            />
          </div>
          <ShimmerButton type="submit" disabled={submitting} className="gap-1.5 whitespace-nowrap">
            <Plus className="h-4 w-4" />
            {submitting ? 'Adding...' : 'Add'}
          </ShimmerButton>
        </form>
      )}

      {semesters.length === 0 && !showAddSemester ? (
        <div className="card text-center py-12">
          <p className="text-gray-500 dark:text-surface-400">No semesters configured.</p>
          {userCanContribute && <p className="text-sm text-gray-400 dark:text-surface-500 mt-1">Click &quot;Add Semester&quot; to create one.</p>}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 justify-items-center">
          {semesters.map((sem: any, index: number) => (
            <div key={sem.id} className="relative w-full">
              <AnimatedFolder
                title={sem.name}
                projects={childrenToProjects(sem.previewItems, sem._count?.subjects || 0, 'Subject')}
                gradient={FOLDER_GRADIENTS[index % FOLDER_GRADIENTS.length]}
                subtitle={`${sem._count?.subjects || 0} subjects`}
                onFolderClick={() => router.push(`/university/${slug}/${majorId}/${sem.id}`)}
                className="w-full"
              />
              <div className="absolute top-3 left-3 z-40">
                <FolderBookmarkButton itemType="SEMESTER" itemId={sem.id} compact />
              </div>
              {userCanDelete && (
                <button
                  onClick={(e) => { e.stopPropagation(); handleDeleteSemester(sem.id, sem.name); }}
                  disabled={deleting === sem.id}
                  className="absolute top-3 right-3 z-40 p-1 rounded-lg text-gray-400 dark:text-surface-500 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950 transition-colors"
                  title="Delete semester"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
