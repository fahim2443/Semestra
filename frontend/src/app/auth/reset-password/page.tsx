'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { CheckCircle, Lock } from 'lucide-react';
import BrandLogo from '@/components/BrandLogo';
import { ShimmerButton } from '@/components/ui/shimmer-button';

export default function ResetPasswordPage() {
  const router = useRouter();
  const { updatePassword, session } = useAuth();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Supabase will auto-exchange the token from the URL hash/fragment
    // and set up the session. We wait until session is available.
    if (session) {
      setReady(true);
    }
  }, [session]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await updatePassword(password);
      setSuccess(true);
      setTimeout(() => router.push('/'), 2000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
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
          <p className="text-gray-500 dark:text-surface-400 mt-2">Set a new password</p>
        </div>

        {success ? (
          <div className="card text-center py-8">
            <CheckCircle className="h-12 w-12 mx-auto mb-4 text-green-500 dark:text-green-400" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-surface-50 mb-2">Password updated!</h2>
            <p className="text-sm text-gray-500 dark:text-surface-400">Redirecting you to the homepage...</p>
          </div>
        ) : !ready ? (
          <div className="card text-center py-8">
            <div className="h-8 w-8 mx-auto mb-4 rounded-full border-2 border-brand-200 dark:border-brand-800 border-t-brand-600 animate-spin" />
            <p className="text-sm text-gray-500 dark:text-surface-400">Verifying your reset link...</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-lg bg-red-50 dark:bg-red-950/50 p-3 text-sm text-red-600 dark:text-red-400">{error}</div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-surface-300 mb-1.5">
                New Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 dark:text-surface-500" />
                <input
                  type="password"
                  className="input-field pl-10"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-surface-300 mb-1.5">
                Confirm New Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 dark:text-surface-500" />
                <input
                  type="password"
                  className="input-field pl-10"
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={6}
                />
              </div>
            </div>

            <ShimmerButton type="submit" disabled={loading} className="w-full">
              {loading ? 'Updating...' : 'Update password'}
            </ShimmerButton>
          </form>
        )}
      </div>
    </div>
  );
}
