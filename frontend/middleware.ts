import { NextResponse, type NextRequest } from 'next/server';

/**
 * Next.js middleware.
 * Firebase Auth is handled entirely on the client side via the Firebase SDK.
 * This middleware is kept minimal - just passes through requests.
 * Protected route handling is done client-side via useRequireAuth hook.
 */
export async function middleware(request: NextRequest) {
  const response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|txt|xml|woff|woff2|ttf)$).*)',
  ],
};
