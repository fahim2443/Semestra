'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth';
import { Mail, ArrowLeft, CheckCircle } from 'lucide-react';
import BrandLogo from '@/components/BrandLogo';
import { ShimmerButton } from '@/components/ui/shimmer-button';

export default function ForgotPasswordPage() {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      await resetPassword(email);
      setSent(true);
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
          <p className="text-gray-500 dark:text-surface-400 mt-2">Reset your password</p>
        </div>

        {sent ? (
          <div className="card text-center py-8">
            <CheckCircle className="h-12 w-12 mx-auto mb-4 text-green-500 dark:text-green-400" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-surface-50 mb-2">Check your email</h2>
            <p className="text-sm text-gray-500 dark:text-surface-400 mb-6">
              We&apos;ve sent a password reset link to <span className="font-medium text-gray-700 dark:text-surface-300">{email}</span>. 
              Click the link in the email to set a new password.
            </p>
            <p className="text-xs text-gray-400 dark:text-surface-500 mb-4">
              Didn&apos;t receive the email? Check your spam folder or try again.
            </p>
            <button
              onClick={() => setSent(false)}
              className="text-sm text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300 font-medium"
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            <p className="text-sm text-gray-500 dark:text-surface-400 text-center mb-6">
              Enter your email address and we&apos;ll send you a link to reset your password.
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-lg bg-red-50 dark:bg-red-950/50 p-3 text-sm text-red-600 dark:text-red-400">{error}</div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-surface-300 mb-1.5">
                  Email
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 dark:text-surface-500" />
                  <input
                    type="email"
                    className="input-field pl-10"
                    placeholder="you@university.edu"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <ShimmerButton type="submit" disabled={loading} className="w-full">
                {loading ? 'Sending...' : 'Send reset link'}
              </ShimmerButton>
            </form>
          </>
        )}

        <div className="text-center mt-6">
          <Link href="/auth/login" className="inline-flex items-center gap-1.5 text-sm text-gray-500 dark:text-surface-400 hover:text-gray-700 dark:hover:text-surface-300">
            <ArrowLeft className="h-4 w-4" />
            Back to sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
