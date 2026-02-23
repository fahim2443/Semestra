'use client';

import { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { Building2, ArrowLeft, Sparkles, Globe, Lock } from 'lucide-react';
import { api } from '@/lib/api';
import BrandLogo from '@/components/BrandLogo';

function CreateGroupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { register, session } = useAuth();
  const prefillEmail = searchParams.get('email') || '';
  const prefillName = searchParams.get('name') || '';

  // Use email from query params, or fall back to logged-in session email
  const effectiveEmail = prefillEmail || session?.user?.email || '';
  const domain = effectiveEmail.split('@')[1]?.toLowerCase() || '';

  const [universityName, setUniversityName] = useState('');
  const [email] = useState(effectiveEmail);
  const [displayName, setDisplayName] = useState(prefillName || session?.user?.user_metadata?.full_name || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [viewAccess, setViewAccess] = useState<'PUBLIC' | 'UNIVERSITY_ONLY'>('UNIVERSITY_ONLY');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const isLoggedIn = !!session;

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
    if (!universityName.trim()) {
      setError('University name is required');
      return;
    }

    setLoading(true);
    setError('');

    try {
      // Step 1: If not logged in, register with Supabase first
      if (!isLoggedIn) {
        await register(email, password, displayName.trim());
      }

      // Step 2: Create the university group via backend
      await api.universities.createGroup({
        universityName: universityName.trim(),
        emailDomain: domain,
        viewAccess,
      });

      // If user just registered, they need to verify email
      if (!isLoggedIn) {
        router.push(`/auth/verify?email=${encodeURIComponent(email)}`);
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
          <Link href="/auth/register" className="btn-primary inline-flex">
            Go to Register
          </Link>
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
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg bg-red-50 dark:bg-red-950/50 p-3 text-sm text-red-600 dark:text-red-400">{error}</div>
          )}

          <div className="rounded-xl bg-brand-50 dark:bg-brand-950/60 border border-brand-200 dark:border-brand-800 p-4">
            <div className="flex items-start gap-3">
              <Sparkles className="h-5 w-5 text-brand-500 dark:text-brand-400 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-medium text-brand-800 dark:text-brand-200">You&apos;ll be the group admin</p>
                <p className="text-xs text-brand-600 dark:text-brand-400 mt-0.5">
                  As the creator, you&apos;ll have admin access to manage your university group settings.
                </p>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-surface-300 mb-1.5">
              University Name
            </label>
            <input
              type="text"
              className="input-field"
              placeholder="e.g. Dhaka University"
              value={universityName}
              onChange={(e) => setUniversityName(e.target.value)}
              required
            />
            <p className="text-xs text-gray-400 dark:text-surface-500 mt-1">The official name of your university</p>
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
              value={email}
              disabled
            />
            <p className="text-xs text-gray-400 dark:text-surface-500 mt-1">
              Domain <span className="font-medium">@{domain}</span> will be linked to this university group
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
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-600 transition-colors disabled:opacity-50"
          >
            {loading ? (
              <>
                <span className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                Creating group...
              </>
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
