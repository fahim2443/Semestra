'use client';

import { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { AlertTriangle, ArrowRight } from 'lucide-react';
import { api } from '@/lib/api';
import BrandLogo from '@/components/BrandLogo';
import CatLoader from '@/components/ui/CatLoader';

export default function LoginPage() {
  return (
    <Suspense fallback={<CatLoader message="Loading..." />}>
      <LoginContent />
    </Suspense>
  );
}

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawRedirect = searchParams.get('redirect') || '/';
  // Prevent open redirect — only allow relative paths
  const redirectTo = rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') ? rawRedirect : '/';
  const { login, loginWithGoogle } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [noGroup, setNoGroup] = useState<{ domain: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setNoGroup(null);

    try {
      await login(email, password);

      // After login, check if the user's domain has a university group
      const domain = email.split('@')[1]?.toLowerCase();
      const genericDomains = ['gmail.com', 'outlook.com', 'hotmail.com', 'yahoo.com', 'icloud.com', 'protonmail.com', 'live.com'];
      if (domain && !genericDomains.includes(domain)) {
        try {
          const domainCheck = await api.auth.checkDomain(domain);
          if (!domainCheck.exists) {
            router.push(`/auth/create-group?email=${encodeURIComponent(email)}`);
            return;
          }
        } catch {
          // If check fails, continue to normal redirect
        }
      }
      router.push(redirectTo);
    } catch (err: any) {
      // Login failed — check if the domain has a university group
      const domain = email.split('@')[1]?.toLowerCase();
      if (domain) {
        try {
          const domainCheck = await api.auth.checkDomain(domain);
          if (!domainCheck.exists) {
            setNoGroup({ domain });
            return;
          }
        } catch {
          // ignore check-domain errors, just show login error
        }
      }
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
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
          <p className="text-gray-500 dark:text-surface-400 mt-2">Sign in to your account</p>
        </div>

        {/* Google OAuth */}
        <button
          onClick={handleGoogleLogin}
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
            <span className="bg-white dark:bg-surface-950 px-3 text-gray-400 dark:text-surface-500">or sign in with email</span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg bg-red-50 dark:bg-red-950/50 p-3 text-sm text-red-600 dark:text-red-400">{error}</div>
          )}

          {noGroup && (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-amber-500 dark:text-amber-400 mt-0.5 flex-shrink-0" />
                <div className="space-y-2">
                  <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
                    No university group found for <span className="font-bold">@{noGroup.domain}</span>
                  </p>
                  <p className="text-xs text-amber-600 dark:text-amber-400">
                    This university doesn&apos;t have a Semestra group yet. Sign up to create one and be the first admin!
                  </p>
                  <Link
                    href={`/auth/register?email=${encodeURIComponent(email)}`}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300 mt-1"
                  >
                    Sign up &amp; create group <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-surface-300 mb-1.5">
              Email
            </label>
            <input
              type="email"
              className="input-field"
              placeholder="you@university.edu"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setNoGroup(null); }}
              required
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-sm font-medium text-gray-700 dark:text-surface-300">
                Password
              </label>
              <Link href="/auth/forgot-password" className="text-xs text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300 font-medium">
                Forgot password?
              </Link>
            </div>
            <input
              type="password"
              className="input-field"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p className="text-center text-sm text-gray-500 dark:text-surface-400 mt-6">
          Don&apos;t have an account?{' '}
          <Link href="/auth/register" className="font-medium text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300">
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
}
