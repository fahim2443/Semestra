'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import Breadcrumb from '@/components/layout/Breadcrumb';
import { FolderTree, BookOpen, Trophy, Plus, X } from 'lucide-react';

export default function UniversityPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAuth();
  const [university, setUniversity] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showAddMajor, setShowAddMajor] = useState(false);
  const [majorName, setMajorName] = useState('');
  const [majorCode, setMajorCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchUniversity = () => {
    api.universities.getBySlug(slug)
      .then(setUniversity)
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchUniversity(); }, [slug]);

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

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-64 bg-surface-200 rounded animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => <div key={i} className="card animate-pulse h-28" />)}
        </div>
      </div>
    );
  }

  if (!university) {
    return <div className="text-center py-20 text-gray-500">University not found</div>;
  }

  return (
    <div className="space-y-6">
      <Breadcrumb items={[{ label: university.name }]} />

      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{university.name}</h1>
          {university.description && (
            <p className="text-gray-500 mt-1">{university.description}</p>
          )}
          <p className="text-sm text-gray-400 mt-1">@{university.emailDomain} · {university._count?.users || 0} students</p>
        </div>
        <Link
          href={`/leaderboard/${university.id}`}
          className="btn-secondary gap-1.5"
        >
          <Trophy className="h-4 w-4" />
          Leaderboard
        </Link>
      </div>

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
          <FolderTree className="h-5 w-5 text-brand-500" />
          Departments / Majors
        </h2>
        {user && (
          <button onClick={() => setShowAddMajor(!showAddMajor)} className="btn-secondary gap-1.5 text-sm">
            {showAddMajor ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {showAddMajor ? 'Cancel' : 'Add Major'}
          </button>
        )}
      </div>

      {showAddMajor && (
        <form onSubmit={handleAddMajor} className="card flex flex-col sm:flex-row gap-3 items-end">
          <div className="flex-1">
            <label className="block text-xs font-medium text-gray-500 mb-1">Major Name</label>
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
            <label className="block text-xs font-medium text-gray-500 mb-1">Code</label>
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
          <p className="text-gray-500">No majors set up yet.</p>
          {user && <p className="text-sm text-gray-400 mt-1">Click &quot;Add Major&quot; to create one.</p>}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {university.majors.map((major: any) => (
            <Link
              key={major.id}
              href={`/university/${slug}/${major.id}`}
              className="card group"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-600 font-bold text-sm">
                  {major.code}
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900 group-hover:text-brand-600 transition-colors">
                    {major.name}
                  </h3>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {major._count?.semesters || 0} semesters
                  </p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
