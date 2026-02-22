'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Mail, ArrowRight } from 'lucide-react';

function VerifyContent() {
  const searchParams = useSearchParams();
  const email = searchParams.get('email') || '';

  return (
    <div className="flex min-h-[70vh] items-center justify-center">
      <div className="w-full max-w-sm text-center">
        <div className="mb-6">
          <div className="mx-auto w-14 h-14 rounded-full bg-brand-50 dark:bg-brand-950/60 flex items-center justify-center mb-4">
            <Mail className="h-7 w-7 text-brand-600 dark:text-brand-400" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-surface-50">Check Your Email</h1>
          <p className="text-gray-500 dark:text-surface-400 mt-2 text-sm">
            We&apos;ve sent a verification link to{' '}
            {email ? (
              <span className="font-medium text-gray-700 dark:text-surface-300">{email}</span>
            ) : (
              'your email address'
            )}
          </p>
        </div>

        <div className="rounded-xl bg-brand-50 dark:bg-brand-950/60 border border-brand-200 dark:border-brand-800 p-4 text-left mb-6">
          <div className="space-y-2 text-sm text-brand-800 dark:text-brand-200">
            <p className="font-medium">Next steps:</p>
            <ol className="list-decimal list-inside space-y-1 text-brand-600 dark:text-brand-400">
              <li>Open the email from Semestra</li>
              <li>Click the verification link</li>
              <li>You&apos;ll be signed in automatically</li>
            </ol>
          </div>
        </div>

        <p className="text-xs text-gray-400 dark:text-surface-500 mb-6">
          Didn&apos;t receive the email? Check your spam folder or try signing up again.
        </p>

        <Link
          href="/auth/login"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300"
        >
          Back to Sign In <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}

export default function VerifyPage() {
  return (
    <Suspense fallback={<div className="flex min-h-[70vh] items-center justify-center">Loading...</div>}>
      <VerifyContent />
    </Suspense>
  );
}
