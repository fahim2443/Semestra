'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createSupabaseClient } from '@/lib/supabase';
import BrandLogo from '@/components/BrandLogo';
import CatLoader from '@/components/ui/CatLoader';

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState('');

  useEffect(() => {
    const supabase = createSupabaseClient();

    // Supabase will automatically handle the hash fragment / code exchange
    // via the onAuthStateChange listener in auth.tsx.
    // We just need to wait for the session to be established, then redirect.
    const handleCallback = async () => {
      try {
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();

        if (sessionError) {
          setError(sessionError.message);
          return;
        }

        if (session) {
          // Session established — redirect to home
          router.replace('/');
        } else {
          // No session yet — the onAuthStateChange might still be processing
          // Wait a moment and check again
          setTimeout(async () => {
            const { data: { session: retrySession } } = await supabase.auth.getSession();
            if (retrySession) {
              router.replace('/');
            } else {
              // Still no session — might be an email verification callback
              // Supabase auto-verifies and creates session from the link
              setError('Unable to complete sign in. Please try logging in again.');
            }
          }, 2000);
        }
      } catch {
        setError('Something went wrong. Please try again.');
      }
    };

    handleCallback();
  }, [router]);

  return (
    <div className="flex min-h-[70vh] items-center justify-center">
      <div className="text-center space-y-4">
        <div className="mx-auto w-12 h-12 rounded-full bg-brand-50 dark:bg-brand-950/60 flex items-center justify-center">
          <BrandLogo showText={false} imageSize={44} imageClassName="rounded-full" />
        </div>

        {error ? (
          <div className="space-y-3">
            <p className="text-red-600 dark:text-red-400 text-sm">{error}</p>
            <button
              onClick={() => router.push('/auth/login')}
              className="btn-primary"
            >
              Go to Login
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <CatLoader size="sm" message="Completing sign in..." inline />
          </div>
        )}
      </div>
    </div>
  );
}
