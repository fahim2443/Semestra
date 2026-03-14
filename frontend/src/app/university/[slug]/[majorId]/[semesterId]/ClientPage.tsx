'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import Breadcrumb from '@/components/layout/Breadcrumb';
import { BookOpen, Plus, X, Trash2, Download } from 'lucide-react';
import { canContributeToUniversity, canDelete } from '@/lib/permissions';
import { ShimmerButton } from '@/components/ui/shimmer-button';
import FolderBookmarkButton from '@/components/material/FolderBookmarkButton';
import AnimatedFolder, { FOLDER_GRADIENTS, childrenToProjects } from '@/components/ui/3d-folder';
import Loading from '@/components/ui/circle-unique-load';

export default function SemesterPage() {
  const { slug, majorId, semesterId } = useParams<{ slug: string; majorId: string; semesterId: string }>();
  const router = useRouter();
  const { user, loading: authLoading } = useRequireAuth();
  const [subjects, setSubjects] = useState<any[]>([]);
  const [subjectBookmarkStates, setSubjectBookmarkStates] = useState<Record<string, boolean>>({});
  const [meta, setMeta] = useState<{ university: any; major: any; semester: any }>({ university: null, major: null, semester: null });
  const [loading, setLoading] = useState(true);
  const [showAddSubject, setShowAddSubject] = useState(false);
  const [subName, setSubName] = useState('');
  const [subCode, setSubCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const userCanContribute = meta.university ? canContributeToUniversity(user, meta.university.id) : false;
  const userCanDelete = canDelete(user) && (user?.university?.id === meta.university?.id || user?.role === 'ADMIN');

  const fetchSubjectBookmarkStates = async (subjectIds: string[]) => {
    if (!user || subjectIds.length === 0) {
      setSubjectBookmarkStates({});
      return;
    }

    try {
      const response = await api.bookmarks.getFolderStatusesBatch('SUBJECT', subjectIds);
      const nextStates: Record<string, boolean> = {};
      for (const subjectId of subjectIds) {
        nextStates[subjectId] = !!response.statuses?.[subjectId]?.isBookmarked;
      }
      setSubjectBookmarkStates(nextStates);
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : undefined;
      if (status !== 401 && status !== 403) {
        console.error(err);
      }
      setSubjectBookmarkStates({});
    }
  };

  const fetchData = () => {
    Promise.all([
      api.universities.getBySlug(slug),
      api.structure.getSemesters(majorId),
      api.structure.getSubjects(semesterId),
    ]).then(([uni, sems, subs]) => {
      const major = uni.majors.find((x: any) => x.id === majorId);
      const semester = sems.find((x: any) => x.id === semesterId);
      setMeta({ university: uni, major, semester });
      setSubjects(subs);

      const subjectIds = (subs || []).map((sub: any) => sub.id).filter(Boolean);
      void fetchSubjectBookmarkStates(subjectIds);
    }).catch((err) => {
      const status = typeof err?.status === 'number' ? err.status : undefined;
      if (status !== 401 && status !== 403) {
        console.error(err);
      }
    })
      .finally(() => setLoading(false));
  };

  useEffect(() => { if (!authLoading) fetchData(); }, [slug, majorId, semesterId, authLoading, user?.id]);

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subName.trim()) return;
    setSubmitting(true);
    try {
      await api.structure.createSubject({
        semesterId,
        name: subName.trim(),
      });
      setSubName('');
      setShowAddSubject(false);
      fetchData();
    } catch (err: any) {
      alert(err.message || 'Failed to add subject');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSubject = async (subId: string, subName: string) => {
    if (!confirm(`Delete "${subName}" and all its materials?`)) return;
    setDeleting(subId);
    try {
      await api.structure.deleteSubject(subId);
      fetchData();
    } catch (err: any) {
      alert(err.message || 'Failed to delete subject');
    } finally {
      setDeleting(null);
    }
  };

  const handleDownloadSemester = async () => {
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
      
      await api.structure.downloadSemester(semesterId, token);
    } catch (err: any) {
      alert(err.message || 'Failed to download semester');
    } finally {
      setDownloading(false);
    }
  };

  if (loading) return <Loading message="Loading subjects..." />;

  return (
    <div className="space-y-6">
      <Breadcrumb items={[
        { label: meta.university?.name || '', href: `/university/${slug}` },
        { label: meta.major?.name || '', href: `/university/${slug}/${majorId}` },
        { label: meta.semester?.name || '' },
      ]} />

      <div className="flex items-center gap-3">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-surface-50">{meta.semester?.name}</h1>
        {meta.semester?.id && <FolderBookmarkButton itemType="SEMESTER" itemId={meta.semester.id} />}
      </div>

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-surface-50 flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-brand-500 dark:text-brand-400" />
          Subjects
        </h2>
        <div className="flex items-center gap-2">
          {user?.isVerified && (
            <button
              onClick={handleDownloadSemester}
              disabled={downloading || subjects.length === 0}
              title="Download all materials in this semester"
              className="btn-secondary gap-1.5 text-sm"
            >
              <Download className="h-4 w-4" />
              {downloading ? 'Downloading...' : 'Download'}
            </button>
          )}
          {userCanContribute && (
            <button onClick={() => setShowAddSubject(!showAddSubject)} className="btn-secondary gap-1.5 text-sm">
              {showAddSubject ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {showAddSubject ? 'Cancel' : 'Add Subject'}
            </button>
          )}
        </div>
      </div>

      {showAddSubject && (
        <form onSubmit={handleAddSubject} className="card flex flex-col sm:flex-row gap-3 items-end">
          <div className="flex-1">
            <label className="block text-xs font-medium text-gray-500 dark:text-surface-400 mb-1">Subject Name</label>
            <input
              type="text"
              value={subName}
              onChange={e => setSubName(e.target.value)}
              placeholder="e.g. Data Structures"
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

      {subjects.length === 0 && !showAddSubject ? (
        <div className="card text-center py-12">
          <p className="text-gray-500 dark:text-surface-400">No subjects in this semester.</p>
          {userCanContribute && <p className="text-sm text-gray-400 dark:text-surface-500 mt-1">Click &quot;Add Subject&quot; to create one.</p>}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 justify-items-center">
          {subjects.map((subj: any, index: number) => (
            <div key={subj.id} className="relative w-full">
              <AnimatedFolder
                title={subj.name}
                projects={childrenToProjects(subj.previewItems, subj._count?.materials || 0, 'Material')}
                gradient={FOLDER_GRADIENTS[index % FOLDER_GRADIENTS.length]}
                subtitle={`${subj._count?.materials || 0} materials`}
                onFolderClick={() => router.push(`/university/${slug}/${majorId}/${semesterId}/${subj.id}`)}
                className="w-full"
              />
              <div className="absolute top-3 left-3 z-40">
                <FolderBookmarkButton
                  itemType="SUBJECT"
                  itemId={subj.id}
                  compact
                  skipStatusFetch
                  initialIsBookmarked={!!subjectBookmarkStates[subj.id]}
                  onBookmarkChange={(bookmarked, itemId) => {
                    setSubjectBookmarkStates((prev) => ({ ...prev, [itemId]: bookmarked }));
                  }}
                />
              </div>
              {userCanDelete && (
                <button
                  onClick={(e) => { e.stopPropagation(); handleDeleteSubject(subj.id, subj.name); }}
                  disabled={deleting === subj.id}
                  className="absolute top-3 right-3 z-40 p-1.5 rounded-lg text-gray-400 dark:text-surface-500 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950 transition-colors"
                  title="Delete subject"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
