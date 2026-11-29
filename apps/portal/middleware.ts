// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from 'next/server';
import { createAuthClient } from 'better-auth/client';
import { createClient } from '@portal/sdk';
import { isDemo } from './lib/demo';
let adminExists = false;
export async function middleware(request: NextRequest) {
  if (isDemo()) return NextResponse.next();
  const path = request.nextUrl.pathname;
  let protectedPage =
    path.startsWith('/dashboard') ||
    path.startsWith('/admin') ||
    path.startsWith('/profile') ||
    path === '/pending' ||
    path === '/setup/gateway';
  try {
    const client = createClient({
      baseUrl: `${process.env.SERVER_URL || 'http://localhost:4000'}/api`,
      cache: 'no-store',
      headers: { cookie: request.headers.get('cookie') || '' },
    });
    if (!adminExists) {
      const { data, error } = await client.GET('/v1/setup');
      if (error || !data) throw new Error('Setup unavailable');
      if (data.adminRequired)
        return path === '/setup'
          ? NextResponse.next()
          : NextResponse.redirect(new URL('/setup', request.url));
      adminExists = true;
    }
    const publicPaths = ['/sign-in', '/sign-up', '/forgot-password', '/reset-password', '/confirm-email', '/setup', '/unavailable'];
    const { data: registration } = await client.GET('/v1/registration');
    const privateProtected = Boolean(
      registration?.privatePortal &&
      !publicPaths.some((allowed) => path === allowed || path.startsWith(`${allowed}/`)) &&
      !path.startsWith('/invitations/'),
    );
    protectedPage = protectedPage || privateProtected;
    if (path === '/setup')
      return NextResponse.redirect(new URL('/', request.url));
  } catch {
    if (!protectedPage) return NextResponse.next();
    return NextResponse.rewrite(new URL('/unavailable', request.url), {
      status: 503,
    });
  }
  if (!protectedPage) return NextResponse.next();
  const auth = createAuthClient({
    baseURL: process.env.SERVER_URL || 'http://localhost:4000',
  });
  try {
    const { data, error } = await auth.getSession({
      fetchOptions: {
        headers: { cookie: request.headers.get('cookie') || '' },
      },
    });
    if (error && error.status !== 401) throw new Error('Server unavailable');
    if (!data?.user) {
      const target = new URL('/sign-in', request.url);
      target.searchParams.set(
        'next',
        request.nextUrl.pathname + request.nextUrl.search,
      );
      return NextResponse.redirect(target);
    }
    const role = 'role' in data.user ? data.user.role : 'developer';
    const staff = role === 'admin' || role === 'product-owner' || role === 'viewer';
    // Developers keep the in-page no-access state on Insights and Tracing (specs 011, 026).
    const developerAllowed = path === '/admin/insights' || path === '/admin/tracing';
    if ((path.startsWith('/admin') && !staff && !developerAllowed) || (path === '/setup/gateway' && role !== 'admin'))
      return NextResponse.rewrite(new URL('/not-found', request.url), {
        status: 404,
      });
    const accountStatus =
      'accountStatus' in data.user ? data.user.accountStatus : 'active';
    if (accountStatus === 'pending' && path !== '/pending' && (path.startsWith('/dashboard') || path.startsWith('/profile'))) {
      const target = new URL('/pending', request.url);
      target.searchParams.set('next', request.nextUrl.pathname + request.nextUrl.search);
      return NextResponse.redirect(target);
    }
    if (accountStatus === 'rejected')
      return NextResponse.redirect(new URL('/sign-in?declined=1', request.url));
    return NextResponse.next();
  } catch {
    return NextResponse.rewrite(new URL('/unavailable', request.url), {
      status: 503,
    });
  }
}
export const config = { matcher: ['/((?!api(?:/|$)|_next/|.*\\.[^/]+$).*)'] };
