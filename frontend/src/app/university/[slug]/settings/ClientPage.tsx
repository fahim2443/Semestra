'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { Settings, Save, Globe, Lock, Info, CheckCircle } from 'lucide-react';
import Loading from '@/components/ui/circle-unique-load';
import { ShimmerButton } from '@/components/ui/shimmer-button';

export default function UniversitySettingsPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user, session, loading: authLoading } = useAuth();
  const router = useRouter();

  const [university, setUniversity] = useState<any>(null);
  const [fetching, setFetching] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  const [name, setName] = useState('');
  const [viewAccess, setViewAccess] = useState<'PUBLIC' | 'UNIVERSITY_ONLY'>('UNIVERSITY_ONLY');
  const [description, setDescription] = useState('');

  // Redirect if not CLASS_REP or wrong university
  useEffect(() => {
    if (authLoading) return;
    if (!session) { router.replace('/auth/login'); return; }
    if (!user) return;
    if (user.role !== 'CLASS_REP') { router.replace(`/university/${slug}`); return; }
    if (user.university?.slug !== slug) { router.replace(`/university/${slug}`); return; }
  }, [user, session, authLoading, slug, router]);

  useEffect(() => {
    api.universities.getBySlug(slug as string)
      .then(u => {
        setUniversity(u);
        setName(u.name ?? '');
        setViewAccess(u.viewAccess ?? 'UNIVERSITY_ONLY');
        setDescription(u.description ?? '');
      })
      .catch(() => setError('Failed to load university.'))
      .finally(() => setFetching(false));
  }, [slug]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSaved(false);
    try {
      await api.universities.updateSettings(slug as string, { name, viewAccess, description });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || (session && !user) || fetching) {
    return <Loading message="Loading settings..." />;
  }

  if (!university) return null;

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <div className="flex items-center gap-3 mb-8">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-100 dark:bg-brand-900/30">
          <Settings className="h-5 w-5 text-brand-600 dark:text-brand-400" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-surface-900 dark:text-surface-50">University Settings</h1>
          <p className="text-sm text-surface-500 dark:text-surface-400">{university.name}</p>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Name */}
        <div>
          <label className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1.5">
            University Name
          </label>
          <input
            type="text"
            value={name}
            onChange={e => setName(e.target.value)}
            className="input w-full"
            placeholder="e.g. University of Dhaka"
            required
            maxLength={120}
          />
        </div>

        {/* Visibility */}
        <div>
          <label className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1.5">
            Visibility
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setViewAccess('UNIVERSITY_ONLY')}
              className={`flex items-center gap-3 rounded-xl border-2 p-4 text-left transition-all ${
                viewAccess === 'UNIVERSITY_ONLY'
                  ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/20'
                  : 'border-surface-200 dark:border-surface-700 hover:border-surface-300 dark:hover:border-surface-600'
              }`}
            >
              <Lock className={`h-5 w-5 flex-shrink-0 ${viewAccess === 'UNIVERSITY_ONLY' ? 'text-brand-600 dark:text-brand-400' : 'text-surface-400'}`} />
              <div>
                <p className="text-sm font-semibold text-surface-900 dark:text-surface-50">Private</p>
                <p className="text-xs text-surface-500 dark:text-surface-400">Only university members</p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setViewAccess('PUBLIC')}
              className={`flex items-center gap-3 rounded-xl border-2 p-4 text-left transition-all ${
                viewAccess === 'PUBLIC'
                  ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/20'
                  : 'border-surface-200 dark:border-surface-700 hover:border-surface-300 dark:hover:border-surface-600'
              }`}
            >
              <Globe className={`h-5 w-5 flex-shrink-0 ${viewAccess === 'PUBLIC' ? 'text-brand-600 dark:text-brand-400' : 'text-surface-400'}`} />
              <div>
                <p className="text-sm font-semibold text-surface-900 dark:text-surface-50">Public</p>
                <p className="text-xs text-surface-500 dark:text-surface-400">Anyone can browse</p>
              </div>
            </button>
          </div>
          <p className="mt-2 flex items-start gap-1.5 text-xs text-surface-500 dark:text-surface-400">
            <Info className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" />
            Private universities are only visible to students with a matching email domain.
          </p>
        </div>

        {/* Description */}
        <div>
          <label className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1.5">
            Description <span className="font-normal text-surface-400">(optional)</span>
          </label>
          <textarea
            value={description}
            onChange={e => setDescription(e.target.value)}
            rows={4}
            className="input w-full resize-none"
            placeholder="Brief description of your university..."
            maxLength={500}
          />
          <p className="mt-1 text-xs text-surface-400 text-right">{description.length}/500</p>
        </div>

        {/* Error */}
        {error && (
          <div className="rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 px-4 py-3 text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {/* Success */}
        {saved && (
          <div className="flex items-center gap-2 rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 px-4 py-3 text-sm text-green-700 dark:text-green-300">
            <CheckCircle className="h-4 w-4" />
            Settings saved successfully.
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => router.back()}
            className="btn-ghost"
          >
            Cancel
          </button>
          <ShimmerButton
            type="submit"
            disabled={saving}
            className="gap-2"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving…' : 'Save Changes'}
          </ShimmerButton>
        </div>
      </form>
    </div>
  );
}
