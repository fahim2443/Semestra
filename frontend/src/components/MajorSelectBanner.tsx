'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { GraduationCap, X, ChevronDown } from 'lucide-react';
import { ShimmerButton } from '@/components/ui/shimmer-button';

interface Major {
  id: string;
  name: string;
  code: string;
}

export default function MajorSelectBanner() {
  const { user, refreshProfile } = useAuth();
  const [majors, setMajors] = useState<Major[]>([]);
  const [selectedMajorId, setSelectedMajorId] = useState('');
  const [loading, setLoading] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [error, setError] = useState('');

  // Only show for regular students/class-reps who have a university but no major yet
  const shouldShow = user && user.university && !user.major && !dismissed
    && user.role !== 'ADMIN';

  useEffect(() => {
    if (shouldShow && user.university) {
      api.structure.getMajors(user.university.id)
        .then((data) => setMajors(data))
        .catch(console.error);
    }
  }, [shouldShow, user?.university?.id]);

  if (!shouldShow) return null;

  const handleSubmit = async () => {
    if (!selectedMajorId) return;
    setLoading(true);
    setError('');
    try {
      await api.auth.setMajor(selectedMajorId);
      await refreshProfile();
    } catch (err: any) {
      setError(err.message || 'Failed to set major');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 mb-6 dark:bg-amber-950/50 dark:border-amber-800">
      <div className="flex items-start gap-3">
        <div className="h-10 w-10 rounded-xl bg-amber-100 dark:bg-amber-900 flex items-center justify-center flex-shrink-0">
          <GraduationCap className="h-5 w-5 text-amber-600 dark:text-amber-400" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold text-amber-900 dark:text-amber-200">Select Your Major</h3>
          <p className="text-sm text-amber-700 dark:text-amber-400 mt-0.5">
            Choose your department to unlock uploads and get a personalized experience.
          </p>
          <div className="mt-3 flex flex-col sm:flex-row items-start sm:items-center gap-2">
            <div className="relative flex-1 w-full sm:max-w-xs">
              <select
                value={selectedMajorId}
                onChange={(e) => setSelectedMajorId(e.target.value)}
                className="input-field pr-8 text-sm w-full appearance-none"
              >
                <option value="">Choose a major...</option>
                {majors.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.code})
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 h-4 w-4 text-surface-400 pointer-events-none" />
            </div>
            <ShimmerButton
              onClick={handleSubmit}
              disabled={!selectedMajorId || loading}
              className="text-sm px-4 py-2 disabled:opacity-50"
            >
              {loading ? 'Saving...' : 'Confirm'}
            </ShimmerButton>
          </div>
          {error && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{error}</p>}
        </div>
        <button
          onClick={() => setDismissed(true)}
          className="text-amber-400 hover:text-amber-600 dark:text-amber-600 dark:hover:text-amber-400 transition-colors flex-shrink-0"
          title="Dismiss"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
