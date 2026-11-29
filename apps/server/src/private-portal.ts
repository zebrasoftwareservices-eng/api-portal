// SPDX-License-Identifier: Apache-2.0
import type { FastifyInstance } from 'fastify';
import { accountSettings, type Database } from '@portal/db';
import type { Auth } from './auth.js';
import { headersFor } from './auth.js';
import { Problem } from './problem.js';

const publicApi = [
  /^\/api\/v1\/health(?:\/|$)/,
  /^\/api\/v1\/setup(?:\/|$)/,
  /^\/api\/v1\/registration$/,
  /^\/api\/v1\/theme(?:\/|$)/,
  /^\/api\/v1\/invitations\/preview$/,
  /^\/api\/v1\/me\/email\/confirm$/,
  /^\/api\/v1\/internal\/(?:usage|traces)\/kong$/,
];

export function registerPrivatePortal(
  server: FastifyInstance,
  db: Database,
  auth: Auth,
) {
  server.addHook('onRequest', async (request) => {
    const pathname = request.url.split('?')[0]!;
    if (!pathname.startsWith('/api/v1/') || publicApi.some((rule) => rule.test(pathname)))
      return;
    const [settings] = await db.select().from(accountSettings);
    if (!settings?.privatePortal) return;
    const session = await auth.api.getSession({ headers: headersFor(request) });
    if (!session || (session.user as { accountStatus?: string }).accountStatus !== 'active')
      throw new Problem(401, 'unauthenticated', 'Sign in to continue.');
  });
}
