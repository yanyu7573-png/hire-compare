import NextAuth from 'next-auth';
import { authConfig } from '@/lib/auth.config';
import { NextResponse } from 'next/server';

// 中间件专用的轻量实例：只读 JWT 判断登录状态，不含数据库/加密等重依赖，
// 保证 Edge 中间件打包体积在 1MB 限制内。
const { auth } = NextAuth(authConfig);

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
