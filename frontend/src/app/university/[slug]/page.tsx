'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import Breadcrumb from '@/components/layout/Breadcrumb';
import { FolderTree, BookOpen, Trophy, Plus, X, Lock, Trash2 } from 'lucide-react';
import { canContributeToUniversity, canDelete } from '@/lib/permissions';

export default function UniversityPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user, loading: authLoading } = useRequireAuth();
  const [university, setUniversity] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [showAddMajor, setShowAddMajor] = useState(false);
  const [majorName, setMajorName] = useState('');
  const [majorCode, setMajorCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  const userCanContribute = university ? canContributeToUniversity(user, university.id) : false;
  const userCanDelete = canDelete(user) && (user?.university?.id === university?.id || user?.role === 'ADMIN');

  const fetchUniversity = () => {
    setAccessDenied(false);
    setLoading(true);
    api.universities.getBySlug(slug)
      .then(setUniversity)
      .catch((err) => {
        if (err.message?.includes('Authentication required') || err.message?.includes('Access restricted')) {
          setAccessDenied(true);
        }
        console.error(err);
      })
      .finally(() => setLoading(false));
  };

  // Wait for auth to finish loading before fetching university data
  useEffect(() => {
    if (authLoading) return;
    fetchUniversity();
  }, [slug, authLoading]);

  const handleAddMajor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!majorName.trim() || !majorCode.trim() || !university) return;
    setSubmitting(true);
    try {
      await api.structure.createMajor({
        universityId: university.id,
        name: majorName.trim(),
        code: majorCode.trim().toUpperCase(),
      });
      setMajorName('');
      setMajorCode('');
      setShowAddMajor(false);
      fetchUniversity();
    } catch (err: any) {
      alert(err.message || 'Failed to add major');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteMajor = async (majorId: string, majorName: string) => {
    if (!confirm(`Delete "${majorName}" and all its semesters, subjects, and materials?`)) return;
    setDeleting(majorId);
    try {
      await api.structure.deleteMajor(majorId);
      fetchUniversity();
    } catch (err: any) {
      alert(err.message || 'Failed to delete major');
    } finally {
      setDeleting(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-64 bg-surface-200 dark:bg-surface-700 rounded animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => <div key={i} className="card animate-pulse h-28" />)}
        </div>
      </div>
    );
  }

  if (!university) {
    if (accessDenied) {
      return (
        <div className="text-center py-20">
          <Lock className="h-12 w-12 text-gray-300 dark:text-surface-600 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-gray-900 dark:text-surface-50 mb-2">Restricted Access</h2>
          <p className="text-gray-500 dark:text-surface-400 mb-4">
            This university is only accessible to its students.
          </p>
          {!user ? (
            <Link href="/auth/login" className="btn-primary">
              Log in with your university email
            </Link>
          ) : (
            <p className="text-sm text-gray-400 dark:text-surface-500">
              Your account is not associated with this university.
            </p>
          )}
        </div>
      );
    }
    return <div className="text-center py-20 text-gray-500 dark:text-surface-400">University not found</div>;
  }

  return (
    <div className="space-y-6">
      <Breadcrumb items={[{ label: university.name }]} />

      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-surface-50">{university.name}</h1>
          {university.description && (
            <p className="text-gray-500 dark:text-surface-400 mt-1">{university.description}</p>
          )}
          <p className="text-sm text-gray-400 dark:text-surface-500 mt-1">@{university.emailDomain} · {university._count?.users || 0} students</p>
        </div>
        <Link
          href="/leaderboard"
          className="btn-secondary gap-1.5"
        >
          <Trophy className="h-4 w-4" />
          Leaderboard
        </Link>
      </div>

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-surface-50 flex items-center gap-2">
          <FolderTree className="h-5 w-5 text-brand-500 dark:text-brand-400" />
          Departments / Majors
        </h2>
        {userCanContribute && (
          <button onClick={() => setShowAddMajor(!showAddMajor)} className="btn-secondary gap-1.5 text-sm">
            {showAddMajor ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {showAddMajor ? 'Cancel' : 'Add Major'}
          </button>
        )}
      </div>

      {showAddMajor && (
        <form onSubmit={handleAddMajor} className="card flex flex-col sm:flex-row gap-3 items-end">
          <div className="flex-1">
            <label className="block text-xs font-medium text-gray-500 dark:text-surface-400 mb-1">Major Name</label>
            <input
              type="text"
              value={majorName}
              onChange={e => setMajorName(e.target.value)}
              placeholder="e.g. Computer Science & Engineering"
              className="input w-full"
              required
            />
          </div>
          <div className="w-32">
            <label className="block text-xs font-medium text-gray-500 dark:text-surface-400 mb-1">Code</label>
            <input
              type="text"
              value={majorCode}
              onChange={e => setMajorCode(e.target.value)}
              placeholder="e.g. CSE"
              className="input w-full uppercase"
              required
            />
          </div>
          <button type="submit" disabled={submitting} className="btn-primary gap-1.5 whitespace-nowrap">
            <Plus className="h-4 w-4" />
            {submitting ? 'Adding...' : 'Add'}
          </button>
        </form>
      )}

      {university.majors.length === 0 && !showAddMajor ? (
        <div className="card text-center py-12">
          <p className="text-gray-500 dark:text-surface-400">No majors set up yet.</p>
          {userCanContribute && <p className="text-sm text-gray-400 dark:text-surface-500 mt-1">Click &quot;Add Major&quot; to create one.</p>}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {university.majors.map((major: any) => (
            <div key={major.id} className="card group relative">
              <Link href={`/university/${slug}/${major.id}`} className="block">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400 font-bold text-sm">
                    {major.code}
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900 dark:text-surface-50 group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors">
                      {major.name}
                    </h3>
                    <p className="text-xs text-gray-400 dark:text-surface-500 mt-0.5">
                      {major._count?.semesters || 0} semesters
                    </p>
                  </div>
                </div>
              </Link>
              {userCanDelete && (
                <button
                  onClick={() => handleDeleteMajor(major.id, major.name)}
                  disabled={deleting === major.id}
                  className="absolute top-3 right-3 p-1.5 rounded-lg text-gray-400 dark:text-surface-500 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950 transition-colors"
                  title="Delete major"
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
