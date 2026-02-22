'use client';

import Link from 'next/link';
import { useAuth } from '@/lib/auth';
import { ShieldAlert, ArrowRight } from 'lucide-react';

export default function VerificationBanner() {
  const { user } = useAuth();

  if (!user || user.isVerified) return null;

  return (
    <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 mb-6 dark:bg-amber-950/50 dark:border-amber-800">
      <div className="flex items-center gap-3">
        <ShieldAlert className="h-5 w-5 text-amber-500 dark:text-amber-400 flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
            Your email is not verified yet
          </p>
          <p className="text-xs text-amber-600 dark:text-amber-400 mt-0.5">
            Verify your email to upload materials, upvote, and access full content.
          </p>
        </div>
        <Link
          href={`/auth/verify?userId=${user.id}&email=${encodeURIComponent(user.email)}`}
          className="inline-flex items-center gap-1 text-sm font-semibold text-amber-700 hover:text-amber-800 dark:text-amber-300 dark:hover:text-amber-200 whitespace-nowrap"
        >
          Verify now <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
