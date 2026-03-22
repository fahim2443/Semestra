import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Auth callback route.
 * Firebase handles OAuth via client-side popup/redirect, so this route
 * is mainly for handling redirects after password reset or email verification.
 * The actual auth state is managed by Firebase on the client side.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const next = searchParams.get('next') ?? searchParams.get('redirect') ?? '/';
  const mode = searchParams.get('mode'); // Firebase action mode (resetPassword, verifyEmail, etc.)
  
  // If this is a Firebase action link (password reset, email verification)
  if (mode) {
    // Redirect to appropriate page with the action parameters
    const oobCode = searchParams.get('oobCode') || '';
    if (mode === 'resetPassword') {
      return NextResponse.redirect(`${origin}/auth/reset-password?oobCode=${oobCode}`);
    }
    if (mode === 'verifyEmail') {
      // Email verification is handled automatically by Firebase
      return NextResponse.redirect(`${origin}/?verified=true`);
    }
  }
  
  // Default: redirect to the next page or home
  return NextResponse.redirect(`${origin}${next}`);
}