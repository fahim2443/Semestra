'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { Building2, ArrowLeft, Globe, Lock, Search, ChevronDown, Info } from 'lucide-react';
import { api } from '@/lib/api';
import { PredefinedUniversity } from '@/types';
import BrandLogo from '@/components/BrandLogo';
import { ShimmerLink } from '@/components/ui/shimmer-button';

function CreateGroupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { register, session } = useAuth();
  const prefillEmail = searchParams.get('email') || '';
  const prefillName = searchParams.get('name') || '';

  // Use email from query params, or fall back to logged-in session email
  const effectiveEmail = prefillEmail || session?.user?.email || '';
  const domain = effectiveEmail.split('@')[1]?.toLowerCase() || '';

  const [predefinedUniversities, setPredefinedUniversities] = useState<PredefinedUniversity[]>([]);
  const [selectedUniversity, setSelectedUniversity] = useState<PredefinedUniversity | null>(null);
  const [uniSearch, setUniSearch] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Use effectiveEmail directly so it stays in sync with session/query params
  const [displayName, setDisplayName] = useState(prefillName || session?.user?.displayName || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [viewAccess, setViewAccess] = useState<'PUBLIC' | 'UNIVERSITY_ONLY'>('UNIVERSITY_ONLY');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingUniversities, setLoadingUniversities] = useState(true);
  const [groupStats, setGroupStats] = useState<{ currentCount: number; maxCount: number; slotsRemaining: number; isFull: boolean } | null>(null);

  const isLoggedIn = !!session;

  // Fetch predefined universities and group stats
  useEffect(() => {
    Promise.all([
      api.universities.listPredefined(),
      api.universities.groupStats(),
    ]).then(([unis, stats]) => {
      setPredefinedUniversities(unis);
      setGroupStats(stats);
    }).catch(() => {})
      .finally(() => setLoadingUniversities(false));
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Auto-select university matching user's email domain
  useEffect(() => {
    if (domain && predefinedUniversities.length > 0 && !selectedUniversity) {
      const match = predefinedUniversities.find(u => u.emailDomain === domain);
      if (match) setSelectedUniversity(match);
    }
  }, [domain, predefinedUniversities, selectedUniversity]);

  const filteredUniversities = predefinedUniversities.filter(u =>
    u.name.toLowerCase().includes(uniSearch.toLowerCase()) ||
    u.emailDomain.toLowerCase().includes(uniSearch.toLowerCase())
  );

  const handleSelectUniversity = (uni: PredefinedUniversity) => {
    setSelectedUniversity(uni);
    setUniSearch('');
    setDropdownOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isLoggedIn) {
      if (password !== confirmPassword) {
        setError('Passwords do not match');
        return;
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters');
        return;
      }
    }
    if (!selectedUniversity) {
      setError('Please select a university');
      return;
    }

    setLoading(true);
    setError('');

    try {
      // Step 1: If not logged in, register with Firebase first
      if (!isLoggedIn) {
        await register(effectiveEmail, password, displayName.trim());
      }

      // Step 2: Create the university group via backend
      await api.universities.createGroup({
        universityName: selectedUniversity.name,
        emailDomain: selectedUniversity.emailDomain,
        viewAccess,
      });

      // If user just registered, they need to verify email
      if (!isLoggedIn) {
        router.push(`/auth/verify?email=${encodeURIComponent(effectiveEmail)}`);
      } else {
        router.push('/');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!effectiveEmail || !domain) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <div className="text-center space-y-4">
          <p className="text-gray-500 dark:text-surface-400">No email provided. Please start from the registration page.</p>
          <ShimmerLink href="/auth/register" className="inline-flex">
            Go to Register
          </ShimmerLink>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[70vh] items-center justify-center">
      <div className="w-full max-w-md">
        <div className="mb-4">
          <Link href="/auth/register" className="inline-flex items-center gap-1.5 text-sm text-gray-500 dark:text-surface-400 hover:text-gray-700 dark:hover:text-surface-300">
            <ArrowLeft className="h-4 w-4" />
            Back to Register
          </Link>
        </div>

        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2 text-2xl font-bold text-brand-700 dark:text-brand-400">
            <BrandLogo
              imageSize={56}
              textClassName="text-2xl font-bold text-brand-700 dark:text-brand-400"
            />
          </Link>
          <div className="mt-3 flex items-center justify-center gap-2">
            <Building2 className="h-5 w-5 text-amber-500 dark:text-amber-400" />
            <p className="text-gray-700 dark:text-surface-300 font-medium">Create a University Group</p>
          </div>
          <p className="text-gray-400 dark:text-surface-500 text-sm mt-1">
            Be the first to set up <span className="font-semibold text-brand-600 dark:text-brand-400">@{domain}</span> on Semestra
          </p>
          {groupStats && (
            <p className={`text-xs mt-2 font-medium ${
              groupStats.isFull
                ? 'text-red-500 dark:text-red-400'
                : groupStats.slotsRemaining <= 2
                  ? 'text-amber-500 dark:text-amber-400'
                  : 'text-gray-400 dark:text-surface-500'
            }`}>
              {groupStats.isFull
                ? `All ${groupStats.maxCount} group slots are taken. No more groups can be created.`
                : `${groupStats.slotsRemaining} of ${groupStats.maxCount} group slots remaining`}
            </p>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg bg-red-50 dark:bg-red-950/50 p-3 text-sm text-red-600 dark:text-red-400">{error}</div>
          )}

          {groupStats?.isFull && (
            <div className="rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 p-4">
              <p className="text-sm font-medium text-red-700 dark:text-red-300">Group creation is currently unavailable</p>
              <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                All {groupStats.maxCount} university group slots are taken. Please check back later or contact the admin.
              </p>
            </div>
          )}

          <div className="rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 p-4">
            <div className="flex items-start gap-3">
              <Info className="h-5 w-5 text-blue-500 dark:text-blue-400 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-medium text-blue-800 dark:text-blue-200">Creating a university group</p>
                <p className="text-xs text-blue-600 dark:text-blue-400 mt-0.5">
                  After creating the group, you can apply for admin access from your university page. The super admin will review your application.
                </p>
              </div>
            </div>
          </div>

          <div ref={dropdownRef} className="relative">
            <label className="block text-sm font-medium text-gray-700 dark:text-surface-300 mb-1.5">
              University
            </label>
            {loadingUniversities ? (
              <div className="input-field flex items-center gap-2 text-gray-400">
                <span className="h-4 w-4 rounded-full border-2 border-gray-300 border-t-brand-500 animate-spin" />
                Loading universities...
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setDropdownOpen(!dropdownOpen)}
                  className="input-field w-full flex items-center justify-between text-left"
                >
                  {selectedUniversity ? (
                    <span className="text-gray-900 dark:text-surface-100">{selectedUniversity.name}</span>
                  ) : (
                    <span className="text-gray-400 dark:text-surface-500">Select your university...</span>
                  )}
                  <ChevronDown className={`h-4 w-4 text-gray-400 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} />
                </button>
                {dropdownOpen && (
                  <div className="absolute z-50 mt-1 w-full bg-white dark:bg-surface-900 border border-gray-200 dark:border-surface-700 rounded-xl shadow-lg max-h-64 overflow-hidden">
                    <div className="p-2 border-b border-gray-100 dark:border-surface-800">
                      <div className="relative">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
                        <input
                          type="text"
                          placeholder="Search universities..."
                          value={uniSearch}
                          onChange={(e) => setUniSearch(e.target.value)}
                          className="w-full pl-8 pr-3 py-2 text-sm bg-gray-50 dark:bg-surface-800 border border-gray-200 dark:border-surface-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                          autoFocus
                        />
                      </div>
                    </div>
                    <div className="overflow-y-auto max-h-48">
                      {filteredUniversities.length === 0 ? (
                        <div className="p-3 text-sm text-gray-400 dark:text-surface-500 text-center">
                          No university found
                        </div>
                      ) : (
                        filteredUniversities.map(uni => (
                          <button
                            key={uni.id}
                            type="button"
                            onClick={() => handleSelectUniversity(uni)}
                            className={`w-full text-left px-3 py-2.5 text-sm hover:bg-gray-50 dark:hover:bg-surface-800 transition-colors ${
                              selectedUniversity?.id === uni.id ? 'bg-brand-50 dark:bg-brand-950/30' : ''
                            }`}
                          >
                            <div className="font-medium text-gray-900 dark:text-surface-100">{uni.name}</div>
                            <div className="text-xs text-gray-400 dark:text-surface-500">@{uni.emailDomain}</div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
            <p className="text-xs text-gray-400 dark:text-surface-500 mt-1">
              {selectedUniversity
                ? `Domain @${selectedUniversity.emailDomain} will be linked to this group`
                : 'Select from the list of supported universities'}
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-surface-300 mb-1.5">
              Visibility
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setViewAccess('PUBLIC')}
                className={`flex items-center gap-2 rounded-xl border-2 p-3 text-left transition-colors ${
                  viewAccess === 'PUBLIC'
                    ? 'border-green-500 dark:border-green-600 bg-green-50 dark:bg-green-950/50'
                    : 'border-gray-200 dark:border-surface-700 hover:border-gray-300 dark:hover:border-surface-600'
                }`}
              >
                <Globe className={`h-5 w-5 ${viewAccess === 'PUBLIC' ? 'text-green-600 dark:text-green-400' : 'text-gray-400 dark:text-surface-500'}`} />
                <div>
                  <p className={`text-sm font-medium ${viewAccess === 'PUBLIC' ? 'text-green-800 dark:text-green-200' : 'text-gray-700 dark:text-surface-300'}`}>Public</p>
                  <p className="text-xs text-gray-400 dark:text-surface-500">Anyone can browse</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setViewAccess('UNIVERSITY_ONLY')}
                className={`flex items-center gap-2 rounded-xl border-2 p-3 text-left transition-colors ${
                  viewAccess === 'UNIVERSITY_ONLY'
                    ? 'border-amber-500 dark:border-amber-600 bg-amber-50 dark:bg-amber-950/50'
                    : 'border-gray-200 dark:border-surface-700 hover:border-gray-300 dark:hover:border-surface-600'
                }`}
              >
                <Lock className={`h-5 w-5 ${viewAccess === 'UNIVERSITY_ONLY' ? 'text-amber-600 dark:text-amber-400' : 'text-gray-400 dark:text-surface-500'}`} />
                <div>
                  <p className={`text-sm font-medium ${viewAccess === 'UNIVERSITY_ONLY' ? 'text-amber-800 dark:text-amber-200' : 'text-gray-700 dark:text-surface-300'}`}>University Only</p>
                  <p className="text-xs text-gray-400 dark:text-surface-500">Members only</p>
                </div>
              </button>
            </div>
            <p className="text-xs text-gray-400 dark:text-surface-500 mt-1">You can change this later in group settings</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-surface-300 mb-1.5">
              Your Email
            </label>
            <input
              type="email"
              className="input-field bg-gray-50 dark:bg-surface-800 cursor-not-allowed"
              value={effectiveEmail}
              disabled
            />
            <p className="text-xs text-gray-400 dark:text-surface-500 mt-1">
              Your university email address
            </p>
          </div>

          {/* Only show account fields if not already logged in */}
          {!isLoggedIn && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-surface-300 mb-1.5">
                  Your Display Name
                </label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="Your name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-surface-300 mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  className="input-field"
                  placeholder="Min 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={8}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-surface-300 mb-1.5">
                  Confirm Password
                </label>
                <input
                  type="password"
                  className="input-field"
                  placeholder="Repeat password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={loading || groupStats?.isFull}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <>
                <span className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                Creating group...
              </>
            ) : groupStats?.isFull ? (
              <>No slots available</>
            ) : (
              <>
                <Building2 className="h-4 w-4" />
                {isLoggedIn ? 'Create University Group' : 'Create University Group & Sign Up'}
              </>
            )}
          </button>
        </form>

        <p className="text-center text-sm text-gray-500 dark:text-surface-400 mt-6">
          Already have an account?{' '}
          <Link href="/auth/login" className="font-medium text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function CreateGroupPage() {
  return (
    <Suspense fallback={<div className="flex min-h-[70vh] items-center justify-center"><div className="h-8 w-8 rounded-full border-2 border-brand-200 dark:border-brand-800 border-t-brand-600 animate-spin" /></div>}>
      <CreateGroupForm />
    </Suspense>
  );
}
