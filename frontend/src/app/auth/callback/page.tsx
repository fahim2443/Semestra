'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createSupabaseClient } from '@/lib/supabase';
import { api } from '@/lib/api';
import BrandLogo from '@/components/BrandLogo';
import Loading from '@/components/ui/circle-unique-load';
import { ShimmerButton } from '@/components/ui/shimmer-button';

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
        let email = '';

        // ── Step 1: Handle PKCE code exchange (Supabase OAuth flow) ──
        const url = new URL(window.location.href);
        const code = url.searchParams.get('code');

        if (code) {
          // PKCE flow: exchange the ?code= param for a session
          const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) {
            console.error('Code exchange failed:', exchangeError.message);
            // Don't bail yet — fall through to getSession in case tokens are in hash
          } else if (data.session) {
            email = data.session.user.email || '';
          }
        }

        // ── Step 2: If no session from code exchange, try getSession ──
        // (handles hash-based implicit flow, refresh tokens, etc.)
        if (!email) {
          const { data: { session }, error: sessionError } = await supabase.auth.getSession();
          if (sessionError) {
            setError(sessionError.message);
            return;
          }
          if (session) {
            email = session.user.email || '';
          }
        }

        // ── Step 3: Still no session — wait and retry ──
        if (!email) {
          await new Promise(r => setTimeout(r, 2000));
          const { data: { session: retrySession } } = await supabase.auth.getSession();
          if (retrySession) {
            email = retrySession.user.email || '';
          }
        }

        // ── Step 4: Redirect based on university domain ──
        if (email) {
          const dest = await redirectBasedOnUniversity(email);
          router.replace(dest);
        } else {
          setError('Unable to complete sign in. Please try logging in again.');
        }
      } catch (err) {
        console.error('Callback error:', err);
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
            <ShimmerButton
              onClick={() => router.push('/auth/login')}
            >
              Go to Login
            </ShimmerButton>
          </div>
        ) : (
          <div className="space-y-2">
            <Loading message="Completing sign in..." inline />
          </div>
        )}
      </div>
    </div>
  );
}
