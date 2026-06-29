import { auth } from '@/lib/auth';
import { NextResponse } from 'next/server';

export default auth((req) => {
  const isLoggedIn = !!req.auth;
  const pathname = req.nextUrl.pathname;

  // Protected routes — all dashboard paths
  if (
    !isLoggedIn &&
    (pathname.startsWith('/projects') ||
      pathname.startsWith('/settings') ||
      pathname.startsWith('/billing'))
  ) {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }

  // Redirect logged-in users away from auth pages
  if (
    isLoggedIn &&
    (pathname === '/login' ||
      pathname === '/register' ||
      pathname === '/forgot-password')
  ) {
    const url = req.nextUrl.clone();
    url.pathname = '/projects';
    return NextResponse.redirect(url);
  }
});

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|api/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
