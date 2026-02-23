'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { CheckCircle, AlertTriangle, ArrowRight, Building2 } from 'lucide-react';
import { api } from '@/lib/api';
import BrandLogo from '@/components/BrandLogo';
import CatLoader from '@/components/ui/CatLoader';

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { register, loginWithGoogle } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState(searchParams.get('email') || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  // Domain check state
  const [domainStatus, setDomainStatus] = useState<
    'idle' | 'checking' | 'exists' | 'not-found'
  >('idle');
  const [domainUniversity, setDomainUniversity] = useState<{ name: string; slug: string } | null>(null);
  const [currentDomain, setCurrentDomain] = useState('');

  const checkDomain = useCallback(async (domain: string) => {
    if (!domain || domain.length < 3 || !domain.includes('.')) return;
    const genericDomains = ['gmail.com', 'outlook.com', 'hotmail.com', 'yahoo.com', 'icloud.com', 'protonmail.com', 'live.com'];
    if (genericDomains.includes(domain)) {
      setDomainStatus('idle');
      return;
    }
    setDomainStatus('checking');
    try {
      const result = await api.auth.checkDomain(domain);
      if (result.exists && result.university) {
        setDomainStatus('exists');
        setDomainUniversity(result.university);
      } else {
        setDomainStatus('not-found');
        setDomainUniversity(null);
      }
    } catch {
      // API unreachable — for university domains, assume no group exists
      setDomainStatus('not-found');
      setDomainUniversity(null);
    }
  }, []);

  // Debounced domain check on email change
  useEffect(() => {
    const domain = email.split('@')[1]?.toLowerCase();
    if (domain && domain !== currentDomain) {
      setCurrentDomain(domain);
      const timer = setTimeout(() => checkDomain(domain), 500);
      return () => clearTimeout(timer);
    } else if (!domain) {
      setDomainStatus('idle');
      setCurrentDomain('');
    }
  }, [email, currentDomain, checkDomain]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }

    // If domain has no group, redirect to create-group page
    if (domainStatus === 'not-found') {
      router.push(`/auth/create-group?email=${encodeURIComponent(email)}&name=${encodeURIComponent(displayName)}`);
      return;
    }

    // If domain check is still idle or checking, run it now before proceeding
    const domain = email.split('@')[1]?.toLowerCase();
    const genericDomains = ['gmail.com', 'outlook.com', 'hotmail.com', 'yahoo.com', 'icloud.com', 'protonmail.com', 'live.com'];
    if (domain && !genericDomains.includes(domain) && (domainStatus === 'idle' || domainStatus === 'checking')) {
      setLoading(true);
      try {
        const result = await api.auth.checkDomain(domain);
        if (!result.exists) {
          router.push(`/auth/create-group?email=${encodeURIComponent(email)}&name=${encodeURIComponent(displayName)}`);
          return;
        }
      } catch {
        // API unreachable — for university domains, assume no group and redirect
        router.push(`/auth/create-group?email=${encodeURIComponent(email)}&name=${encodeURIComponent(displayName)}`);
        return;
      } finally {
        setLoading(false);
      }
    }

    setLoading(true);
    setError('');

    try {
      const { session } = await register(email, password, displayName);

      // After registration, recheck domain and redirect to create-group if needed
      if (domain && !genericDomains.includes(domain)) {
        try {
          const domainCheck = await api.auth.checkDomain(domain);
          if (!domainCheck.exists) {
            router.push(`/auth/create-group?email=${encodeURIComponent(email)}&name=${encodeURIComponent(displayName)}`);
            return;
          }
        } catch {
          // API unreachable — for university domains, still redirect to create-group
          router.push(`/auth/create-group?email=${encodeURIComponent(email)}&name=${encodeURIComponent(displayName)}`);
          return;
        }
      }

      if (session) {
        // Email confirmation disabled — user is logged in immediately
        router.push('/');
      } else {
        // Email confirmation enabled — redirect to verify page
        router.push(`/auth/verify?email=${encodeURIComponent(email)}`);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignup = async () => {
    setGoogleLoading(true);
    setError('');
    try {
      await loginWithGoogle();
    } catch (err: any) {
      setError(err.message);
      setGoogleLoading(false);
    }
  };

  return (
    <div className="flex min-h-[70vh] items-center justify-center">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2 text-2xl font-bold text-brand-700 dark:text-brand-400">
            <BrandLogo
              imageSize={56}
              textClassName="text-2xl font-bold text-brand-700 dark:text-brand-400"
            />
          </Link>
          <p className="text-gray-500 dark:text-surface-400 mt-2">Create your account</p>
        </div>

        {/* Google OAuth */}
        <button
          onClick={handleGoogleSignup}
          disabled={googleLoading}
          className="w-full flex items-center justify-center gap-2.5 rounded-xl border-2 border-gray-200 dark:border-surface-700 bg-white dark:bg-surface-900 px-4 py-2.5 text-sm font-semibold text-gray-700 dark:text-surface-200 hover:bg-gray-50 dark:hover:bg-surface-800 hover:border-gray-300 dark:hover:border-surface-600 transition-colors disabled:opacity-50"
        >
          {googleLoading ? (
            <span className="h-4 w-4 rounded-full border-2 border-gray-300 border-t-gray-600 animate-spin" />
          ) : (
            <svg className="h-5 w-5" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
            </svg>
          )}
          {googleLoading ? 'Redirecting...' : 'Continue with Google'}
        </button>

        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-gray-200 dark:border-surface-700" />
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="bg-white dark:bg-surface-950 px-3 text-gray-400 dark:text-surface-500">or sign up with email</span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg bg-red-50 dark:bg-red-950/50 p-3 text-sm text-red-600 dark:text-red-400">{error}</div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-surface-300 mb-1.5">
              Display Name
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
              University Email
            </label>
            <input
              type="email"
              className="input-field"
              placeholder="you@university.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            {/* Domain status indicators */}
            {domainStatus === 'checking' && (
              <p className="text-xs text-gray-400 dark:text-surface-500 mt-1.5 flex items-center gap-1">
                <span className="h-3 w-3 rounded-full border-2 border-gray-300 border-t-brand-500 animate-spin" />
                Checking university domain...
              </p>
            )}

            {domainStatus === 'exists' && domainUniversity && (
              <div className="mt-2 rounded-lg bg-green-50 dark:bg-green-950/50 border border-green-200 dark:border-green-800 p-3">
                <div className="flex items-start gap-2">
                  <CheckCircle className="h-4 w-4 text-green-500 dark:text-green-400 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-green-800 dark:text-green-200">
                      {domainUniversity.name} group found!
                    </p>
                    <p className="text-xs text-green-600 dark:text-green-400 mt-0.5">
                      You&apos;ll be added to this university group.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {domainStatus === 'not-found' && currentDomain && (
              <div className="mt-2 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 p-3">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-500 dark:text-amber-400 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
                      No group for <span className="font-bold">@{currentDomain}</span>
                    </p>
                    <p className="text-xs text-amber-600 dark:text-amber-400 mt-0.5">
                      Fill in your details below and you&apos;ll be redirected to create a new university group.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {domainStatus === 'idle' && (
              <p className="text-xs text-gray-400 dark:text-surface-500 mt-1">Enter your university email to detect your group</p>
            )}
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

          {domainStatus === 'exists' && (
            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? 'Creating account...' : 'Create Account'}
            </button>
          )}

          {domainStatus === 'not-found' && (
            <button type="submit" className="w-full flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-600 transition-colors">
              <Building2 className="h-4 w-4" />
              Create University Group
              <ArrowRight className="h-4 w-4" />
            </button>
          )}

          {(domainStatus === 'idle' || domainStatus === 'checking') && (
            <button type="submit" disabled={loading || domainStatus === 'checking'} className="btn-primary w-full">
              {loading ? 'Creating account...' : 'Create Account'}
            </button>
          )}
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

export default function RegisterPage() {
  return (
    <Suspense fallback={<CatLoader message="Loading..." />}>
      <RegisterForm />
    </Suspense>
  );
}
