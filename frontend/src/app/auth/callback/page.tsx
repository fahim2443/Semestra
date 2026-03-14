'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createSupabaseClient } from '@/lib/supabase';
import { api } from '@/lib/api';
import BrandLogo from '@/components/BrandLogo';
import Loading from '@/components/ui/circle-unique-load';
import { ShimmerButton } from '@/components/ui/shimmer-button';

const AUTH_PARAM_KEYS = ['code', 'state', 'error', 'error_description'];

function isPkceCodeVerifierMissingError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const maybeError = error as { name?: string; message?: string };
  return (
    maybeError.name === 'AuthPKCECodeVerifierMissingError' ||
    /code verifier not found/i.test(maybeError.message || '')
  );
}

function clearAuthParamsFromUrl() {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  let changed = false;

  for (const key of AUTH_PARAM_KEYS) {
    if (url.searchParams.has(key)) {
      url.searchParams.delete(key);
      changed = true;
    }
  }

  if (changed) {
    window.history.replaceState(window.history.state, '', url.toString());
  }
}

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
        const url = new URL(window.location.href);
        const hasCode = url.searchParams.has('code');
        const oauthError = url.searchParams.get('error_description') || url.searchParams.get('error');

        if (oauthError) {
          setError(decodeURIComponent(oauthError));
          clearAuthParamsFromUrl();
          return;
        }

        // Supabase client already auto-handles URL session parsing/exchange when detectSessionInUrl=true.
        // Poll briefly for session availability instead of exchanging code a second time.
        let email = '';
        for (let attempt = 0; attempt < 5; attempt++) {
          const { data: { session }, error: sessionError } = await supabase.auth.getSession();
          if (sessionError) {
            if (isPkceCodeVerifierMissingError(sessionError)) {
              clearAuthParamsFromUrl();

              // PKCE code can be consumed by a parallel init path; wait briefly for persisted session.
              if (attempt < 4) {
                await new Promise(r => setTimeout(r, 500));
                continue;
              }

              setError('Sign in link expired or already used. Please log in again.');
              return;
            }

            setError(sessionError.message);
            return;
          }
          if (session?.user?.email) {
            email = session.user.email || '';
            break;
          }

          await new Promise(r => setTimeout(r, 500));
        }

        if (!email) {
          clearAuthParamsFromUrl();
          setError(
            hasCode
              ? 'Sign in could not be completed. Please try again from the login page.'
              : 'Unable to complete sign in. Please try logging in again.'
          );
          return;
        }

        clearAuthParamsFromUrl();
        const dest = await redirectBasedOnUniversity(email);
        router.replace(dest);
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
