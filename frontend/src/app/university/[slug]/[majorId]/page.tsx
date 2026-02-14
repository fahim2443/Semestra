'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import Breadcrumb from '@/components/layout/Breadcrumb';
import { Calendar, Plus, X } from 'lucide-react';

export default function MajorPage() {
  const { slug, majorId } = useParams<{ slug: string; majorId: string }>();
  const { user } = useAuth();
  const [semesters, setSemesters] = useState<any[]>([]);
  const [major, setMajor] = useState<any>(null);
  const [university, setUniversity] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showAddSemester, setShowAddSemester] = useState(false);
  const [semName, setSemName] = useState('');
  const [semNumber, setSemNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchData = () => {
    Promise.all([
      api.universities.getBySlug(slug),
      api.structure.getSemesters(majorId),
    ]).then(([uni, sems]) => {
      setUniversity(uni);
      const m = uni.majors.find((x: any) => x.id === majorId);
      setMajor(m);
      setSemesters(sems);
    }).catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchData(); }, [slug, majorId]);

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

  if (loading) return <div className="animate-pulse h-40 bg-surface-100 rounded-xl" />;

  return (
    <div className="space-y-6">
      <Breadcrumb items={[
        { label: university?.name || '', href: `/university/${slug}` },
        { label: major?.name || '' },
      ]} />

      <h1 className="text-3xl font-bold text-gray-900">
        {major?.name} <span className="text-gray-400 font-normal text-xl">({major?.code})</span>
      </h1>

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
          <Calendar className="h-5 w-5 text-brand-500" />
          Semesters
        </h2>
        {user && (
          <button onClick={() => setShowAddSemester(!showAddSemester)} className="btn-secondary gap-1.5 text-sm">
            {showAddSemester ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {showAddSemester ? 'Cancel' : 'Add Semester'}
          </button>
        )}
      </div>

      {showAddSemester && (
        <form onSubmit={handleAddSemester} className="card flex flex-col sm:flex-row gap-3 items-end">
          <div className="flex-1">
            <label className="block text-xs font-medium text-gray-500 mb-1">Semester Name</label>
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
            <label className="block text-xs font-medium text-gray-500 mb-1">Number</label>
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
          <button type="submit" disabled={submitting} className="btn-primary gap-1.5 whitespace-nowrap">
            <Plus className="h-4 w-4" />
            {submitting ? 'Adding...' : 'Add'}
          </button>
        </form>
      )}

      {semesters.length === 0 && !showAddSemester ? (
        <div className="card text-center py-12">
          <p className="text-gray-500">No semesters configured.</p>
          {user && <p className="text-sm text-gray-400 mt-1">Click &quot;Add Semester&quot; to create one.</p>}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {semesters.map((sem: any) => (
            <Link
              key={sem.id}
              href={`/university/${slug}/${majorId}/${sem.id}`}
              className="card group text-center"
            >
              <div className="text-2xl font-bold text-brand-600 group-hover:text-brand-700">
                {sem.number}
              </div>
              <div className="text-sm font-medium text-gray-900 mt-1">{sem.name}</div>
              <div className="text-xs text-gray-400 mt-1">
                {sem._count?.subjects || 0} subjects
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
