// SPDX-License-Identifier: Apache-2.0
'use client';
import { createClient } from '@portal/sdk';
import { createAuthClient } from 'better-auth/react';
import { toast } from 'sonner';
import type { Problem } from './types';
export const auth = createAuthClient();
const baseUrl =
  typeof window === 'undefined'
    ? 'http://localhost:3000/api'
    : `${window.location.origin}/api`;
export const api = createClient({ baseUrl });
// Only the API page's access check bypasses global redirects and toasts.
export const quietApi = createClient({ baseUrl });
function themeAdminPath(schemaPath: string | undefined) {
  return (
    schemaPath === '/v1/admin/theme' ||
    Boolean(schemaPath?.startsWith('/v1/admin/theme/'))
  );
}
function tracingAdminPath(schemaPath: string | undefined) {
  return (
    schemaPath === '/v1/admin/tracing' ||
    Boolean(schemaPath?.startsWith('/v1/admin/tracing/'))
  );
}
api.use({
  async onResponse({ response, schemaPath }) {
    if (
      response.status === 401 &&
      schemaPath !== '/v1/me' &&
      !themeAdminPath(schemaPath)
    ) {
      sessionStorage.setItem('portal-session-ended', 'true');
      window.location.assign(
        `/sign-in?next=${encodeURIComponent(window.location.pathname + window.location.search)}`,
      );
    }
    if (
      response.status === 403 &&
      schemaPath !== '/v1/setup/admin' &&
      !schemaPath.startsWith('/v1/admin/products') &&
      schemaPath !== '/v1/admin/insights' &&
      !tracingAdminPath(schemaPath) &&
      !themeAdminPath(schemaPath)
    ) {
      const problem = (await response
        .clone()
        .json()
        .catch(() => ({}))) as { type?: string };
      if (
        !problem.type?.endsWith('/email-not-verified') &&
        !problem.type?.endsWith('/invalid-password') &&
        !problem.type?.endsWith('/team-role-forbidden') &&
        !problem.type?.endsWith('/admin-assigned-only')
      )
        if (problem.type?.endsWith('/forbidden') && schemaPath.startsWith('/v1/admin/')) {
          toast.error("You don't have permission to do that. Your role may have changed — the page has been refreshed.");
          setTimeout(() => window.location.reload(), 0);
        } else window.location.assign('/not-found');
    }
    if (response.status === 429)
      toast.error('Too many requests. Wait a moment and try again.');
    return response;
  },
  onError({ schemaPath }) {
    if (
      schemaPath === '/v1/apps/{appId}/usage' ||
      schemaPath === '/v1/admin/insights' ||
      tracingAdminPath(schemaPath) ||
      themeAdminPath(schemaPath)
    )
      return;
    toast.error(
      "Can't reach the portal server. Check your connection and try again.",
    );
  },
});
export function networkProblem(): Problem {
  return {
    type: '/problems/network',
    title: "Can't reach the portal server",
    status: 0,
    detail:
      "Can't reach the portal server. Check your connection and try again.",
  };
}
export function retrySeconds(response: Response) {
  const value = response.headers.get('Retry-After');
  if (!value) return 0;
  const n = Number(value);
  return Number.isFinite(n)
    ? Math.max(0, n)
    : Math.max(0, Math.ceil((Date.parse(value) - Date.now()) / 1000)) || 0;
}
