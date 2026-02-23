'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createSupabaseClient } from '@/lib/supabase';
import { api } from '@/lib/api';
import BrandLogo from '@/components/BrandLogo';
import CatLoader from '@/components/ui/CatLoader';

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState('');

  useEffect(() => {
    const supabase = createSupabaseClient();

    /**
     * After OAuth / email-verification callback, check whether the user's
     * email domain already has a university group.  If not, redirect them
     * to create-group so they can set one up.
     */
    const redirectBasedOnUniversity = async (email: string) => {
      const domain = email.split('@')[1]?.toLowerCase();
      if (!domain) return '/';

      // Skip domain check for generic providers (gmail, outlook, etc.)
      const genericDomains = ['gmail.com', 'outlook.com', 'hotmail.com', 'yahoo.com', 'icloud.com', 'protonmail.com', 'live.com'];
      if (genericDomains.includes(domain)) return '/';

      // Retry domain check up to 3 times (backend might still be waking up)
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const result = await api.auth.checkDomain(domain);
          if (!result.exists) {
            return `/auth/create-group?email=${encodeURIComponent(email)}`;
          }
          // University exists — go home
          return '/';
        } catch {
          // Wait before retrying
          if (attempt < 2) await new Promise(r => setTimeout(r, 1000));
        }
      }
      // All retries failed — still redirect to create-group for university domains
      // rather than silently dropping the user on the homepage
      return `/auth/create-group?email=${encodeURIComponent(email)}`;
    };

    const handleCallback = async () => {
      try {
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();

        if (sessionError) {
          setError(sessionError.message);
          return;
        }

        if (session) {
          const dest = await redirectBasedOnUniversity(session.user.email || '');
          router.replace(dest);
        } else {
          // No session yet — the onAuthStateChange might still be processing
          // Wait a moment and check again
          setTimeout(async () => {
            const { data: { session: retrySession } } = await supabase.auth.getSession();
            if (retrySession) {
              const dest = await redirectBasedOnUniversity(retrySession.user.email || '');
              router.replace(dest);
            } else {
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
