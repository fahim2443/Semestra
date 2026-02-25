'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import Breadcrumb from '@/components/layout/Breadcrumb';
import { FolderTree, BookOpen, Trophy, Plus, X, Lock, Trash2, ArrowRight, ArrowLeft, Sparkles, GraduationCap, CalendarDays, FileText } from 'lucide-react';
import { canContributeToUniversity, canDelete } from '@/lib/permissions';
import CatLoader from '@/components/ui/CatLoader';

export default function UniversityPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { user, loading: authLoading } = useRequireAuth();
  const [university, setUniversity] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [showAddMajor, setShowAddMajor] = useState(false);
  const [majorName, setMajorName] = useState('');
  const [majorCode, setMajorCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  // First-time setup wizard state
  const [showSetupWizard, setShowSetupWizard] = useState(false);
  const [setupStep, setSetupStep] = useState(1); // 1=major, 2=semester, 3=subject
  const [setupMajorName, setSetupMajorName] = useState('');
  const [setupMajorCode, setSetupMajorCode] = useState('');
  const [setupSemesterNumber, setSetupSemesterNumber] = useState('');
  const [setupSemesterName, setSetupSemesterName] = useState('');
  const [setupSubjectName, setSetupSubjectName] = useState('');
  const [setupSubjectCode, setSetupSubjectCode] = useState('');
  const [setupSubmitting, setSetupSubmitting] = useState(false);
  const [setupError, setSetupError] = useState('');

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

  const handleSetupSubmit = async () => {
    if (!university) return;
    setSetupSubmitting(true);
    setSetupError('');
    try {
      const result = await api.structure.createFullStructure({
        universityId: university.id,
        majorName: setupMajorName.trim(),
        majorCode: setupMajorCode.trim().toUpperCase(),
        semesterNumber: parseInt(setupSemesterNumber),
        semesterName: setupSemesterName.trim() || undefined,
        subjectName: setupSubjectName.trim(),
        subjectCode: setupSubjectCode.trim().toUpperCase(),
      });
      // Navigate to the newly created subject page
      router.push(`/university/${slug}/${result.major.id}/${result.semester.id}/${result.subject.id}`);
    } catch (err: any) {
      setSetupError(err.message || 'Failed to create structure');
    } finally {
      setSetupSubmitting(false);
    }
  };

  if (loading) {
    return <CatLoader message="Loading university..." />;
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
        userCanContribute && !showSetupWizard ? (
          <div className="card text-center py-12 space-y-4">
            <div className="flex justify-center">
              <div className="h-16 w-16 rounded-2xl bg-brand-50 dark:bg-brand-950/60 flex items-center justify-center">
                <Sparkles className="h-8 w-8 text-brand-500 dark:text-brand-400" />
              </div>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-surface-50">Set up your university</h3>
              <p className="text-sm text-gray-500 dark:text-surface-400 mt-1">
                No structure created yet. Set up your first major, semester, and subject to start uploading materials.
              </p>
            </div>
            <button
              onClick={() => { setShowSetupWizard(true); setSetupStep(1); }}
              className="btn-primary gap-2 mx-auto"
            >
              <Plus className="h-4 w-4" />
              Get Started
            </button>
          </div>
        ) : showSetupWizard ? (
          <div className="card max-w-lg mx-auto">
            <div className="mb-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-surface-50">Set Up Structure</h3>
                <button onClick={() => { setShowSetupWizard(false); setSetupStep(1); setSetupError(''); }} className="text-gray-400 hover:text-gray-600 dark:text-surface-500 dark:hover:text-surface-300">
                  <X className="h-5 w-5" />
                </button>
              </div>
              {/* Progress steps */}
              <div className="flex items-center gap-2 mb-1">
                {[1, 2, 3].map(step => (
                  <div key={step} className="flex items-center gap-2 flex-1">
                    <div className={`h-8 w-8 rounded-full flex items-center justify-center text-sm font-bold transition-colors ${
                      setupStep === step ? 'bg-brand-600 text-white' : setupStep > step ? 'bg-green-500 text-white' : 'bg-gray-100 dark:bg-surface-800 text-gray-400 dark:text-surface-500'
                    }`}>
                      {setupStep > step ? '✓' : step}
                    </div>
                    {step < 3 && <div className={`flex-1 h-0.5 ${setupStep > step ? 'bg-green-500' : 'bg-gray-200 dark:bg-surface-700'}`} />}
                  </div>
                ))}
              </div>
              <div className="flex justify-between text-xs text-gray-400 dark:text-surface-500 px-1">
                <span>Major</span>
                <span>Semester</span>
                <span>Subject</span>
              </div>
            </div>

            {setupError && (
              <div className="mb-4 rounded-lg bg-red-50 dark:bg-red-950/50 p-3 text-sm text-red-600 dark:text-red-400">{setupError}</div>
            )}

            {/* Step 1: Major */}
            {setupStep === 1 && (
              <div className="space-y-4">
                <div className="flex items-center gap-3 mb-2">
                  <GraduationCap className="h-5 w-5 text-brand-500" />
                  <div>
                    <p className="font-medium text-gray-900 dark:text-surface-50">What&apos;s your major?</p>
                    <p className="text-xs text-gray-400 dark:text-surface-500">Enter your department or major name</p>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 dark:text-surface-400 mb-1">Major Name</label>
                  <input
                    type="text"
                    value={setupMajorName}
                    onChange={e => setSetupMajorName(e.target.value)}
                    placeholder="e.g. Computer Science & Engineering"
                    className="input w-full"
                    autoFocus
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 dark:text-surface-400 mb-1">Short Code</label>
                  <input
                    type="text"
                    value={setupMajorCode}
                    onChange={e => setSetupMajorCode(e.target.value)}
                    placeholder="e.g. CSE"
                    className="input w-full uppercase"
                  />
                </div>
                <button
                  onClick={() => { if (setupMajorName.trim() && setupMajorCode.trim()) setSetupStep(2); }}
                  disabled={!setupMajorName.trim() || !setupMajorCode.trim()}
                  className="btn-primary w-full gap-2"
                >
                  Next: Semester <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Step 2: Semester */}
            {setupStep === 2 && (
              <div className="space-y-4">
                <div className="flex items-center gap-3 mb-2">
                  <CalendarDays className="h-5 w-5 text-brand-500" />
                  <div>
                    <p className="font-medium text-gray-900 dark:text-surface-50">Which semester?</p>
                    <p className="text-xs text-gray-400 dark:text-surface-500">Enter the semester number for your materials</p>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 dark:text-surface-400 mb-1">Semester Number</label>
                  <input
                    type="number"
                    value={setupSemesterNumber}
                    onChange={e => setSetupSemesterNumber(e.target.value)}
                    placeholder="e.g. 1"
                    className="input w-full"
                    min={1}
                    max={20}
                    autoFocus
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 dark:text-surface-400 mb-1">Semester Name (optional)</label>
                  <input
                    type="text"
                    value={setupSemesterName}
                    onChange={e => setSetupSemesterName(e.target.value)}
                    placeholder="e.g. Fall 2025"
                    className="input w-full"
                  />
                </div>
                <div className="flex gap-3">
                  <button onClick={() => setSetupStep(1)} className="btn-secondary flex-1 gap-2">
                    <ArrowLeft className="h-4 w-4" /> Back
                  </button>
                  <button
                    onClick={() => { if (setupSemesterNumber) setSetupStep(3); }}
                    disabled={!setupSemesterNumber}
                    className="btn-primary flex-1 gap-2"
                  >
                    Next: Subject <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Step 3: Subject */}
            {setupStep === 3 && (
              <div className="space-y-4">
                <div className="flex items-center gap-3 mb-2">
                  <FileText className="h-5 w-5 text-brand-500" />
                  <div>
                    <p className="font-medium text-gray-900 dark:text-surface-50">First subject?</p>
                    <p className="text-xs text-gray-400 dark:text-surface-500">Add the first subject to upload materials for</p>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 dark:text-surface-400 mb-1">Subject Name</label>
                  <input
                    type="text"
                    value={setupSubjectName}
                    onChange={e => setSetupSubjectName(e.target.value)}
                    placeholder="e.g. Data Structures"
                    className="input w-full"
                    autoFocus
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 dark:text-surface-400 mb-1">Subject Code</label>
                  <input
                    type="text"
                    value={setupSubjectCode}
                    onChange={e => setSetupSubjectCode(e.target.value)}
                    placeholder="e.g. CSE201"
                    className="input w-full uppercase"
                  />
                </div>

                {/* Summary */}
                <div className="bg-brand-50 dark:bg-brand-950/40 rounded-lg p-3 text-sm space-y-1">
                  <p className="font-medium text-brand-800 dark:text-brand-200">Summary</p>
                  <p className="text-brand-600 dark:text-brand-400">
                    {setupMajorCode} {setupMajorName} → Semester {setupSemesterNumber}{setupSemesterName ? ` (${setupSemesterName})` : ''} → {setupSubjectCode} {setupSubjectName}
                  </p>
                </div>

                <div className="flex gap-3">
                  <button onClick={() => setSetupStep(2)} className="btn-secondary flex-1 gap-2">
                    <ArrowLeft className="h-4 w-4" /> Back
                  </button>
                  <button
                    onClick={handleSetupSubmit}
                    disabled={!setupSubjectName.trim() || !setupSubjectCode.trim() || setupSubmitting}
                    className="btn-primary flex-1 gap-2"
                  >
                    {setupSubmitting ? (
                      <>
                        <span className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                        Creating...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        Create & Upload
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="card text-center py-12">
            <p className="text-gray-500 dark:text-surface-400">No majors set up yet.</p>
          </div>
        )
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
