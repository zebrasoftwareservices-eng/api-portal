// SPDX-License-Identifier: Apache-2.0
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { and, eq } from 'drizzle-orm';
import { accessRequests, plans, productOwners, type Database } from '@portal/db';
import type { Auth } from './auth.js';
import { requireUser } from './auth.js';
import { Problem, notFound } from './problem.js';

export type StaffPolicy = 'read' | 'product' | 'admin';
type StaffUser = Awaited<ReturnType<typeof requireUser>>;

declare module 'fastify' {
  interface FastifyContextConfig {
    staff?: StaffPolicy;
  }
  interface FastifyRequest {
    staffUser?: StaffUser;
  }
  interface FastifyInstance {
    staffPolicies: Map<string, StaffPolicy>;
  }
}

function declaredPolicy(method: string, url: string): StaffPolicy {
  if (method === 'GET') {
    if (
      url.startsWith('/api/v1/admin/staff') ||
      url.startsWith('/api/v1/admin/settings/') ||
      url.startsWith('/api/v1/admin/audit-log')
    )
      return 'admin';
    return 'read';
  }
  if (
    (method === 'PATCH' && url === '/api/v1/admin/products/:productId') ||
    (/^(POST|PUT|DELETE)$/.test(method) &&
      url.startsWith('/api/v1/admin/products/:productId/plans')) ||
    (/^(PUT|DELETE)$/.test(method) &&
      url === '/api/v1/admin/products/:productId/access') ||
    (method === 'POST' &&
      url.startsWith('/api/v1/admin/access-requests/:requestId/'))
  )
    return 'product';
  return 'admin';
}

export async function requireProductWrite(
  db: Database,
  actor: { id: string; role: string },
  productId: string,
) {
  if (actor.role === 'admin') return;
  if (actor.role !== 'product-owner')
    throw new Problem(403, 'forbidden', 'This role cannot change the product.');
  const [owner] = await db
    .select({ userId: productOwners.userId })
    .from(productOwners)
    .where(
      and(
        eq(productOwners.userId, actor.id),
        eq(productOwners.productId, productId),
      ),
    );
  if (!owner)
    throw new Problem(403, 'forbidden', 'You do not own this product.');
}

async function productForRequest(db: Database, request: FastifyRequest) {
  const params = (request.params ?? {}) as Record<string, string | undefined>;
  if (params.productId) return params.productId;
  if (!params.requestId) throw notFound();
  const [target] = await db
    .select({ productId: plans.productId })
    .from(accessRequests)
    .innerJoin(plans, eq(plans.id, accessRequests.planId))
    .where(eq(accessRequests.id, params.requestId));
  if (!target?.productId) throw notFound();
  return target.productId;
}

export function registerStaffAccess(
  server: FastifyInstance,
  db: Database,
  auth: Auth,
) {
  server.decorate('staffPolicies', new Map<string, StaffPolicy>());
  server.addHook('onRoute', (route) => {
    if (!route.url.startsWith('/api/v1/admin/')) return;
    const method = Array.isArray(route.method) ? route.method[0]! : route.method;
    const staff = route.config?.staff ?? declaredPolicy(method, route.url);
    route.config = {
      ...route.config,
      staff,
    };
    server.staffPolicies.set(`${method} ${route.url}`, staff);
  });
  server.addHook('preHandler', async (request) => {
    if (!(request.routeOptions.url ?? '').startsWith('/api/v1/admin/')) return;
    const actor = await requireUser(auth, request);
    request.staffUser = actor;
    const policy = request.routeOptions.config.staff ?? 'admin';
    if (policy === 'read') {
      if (!['admin', 'product-owner', 'viewer'].includes(actor.role))
        throw new Problem(403, 'forbidden', 'Staff access is required.');
      return;
    }
    if (policy === 'product') {
      if (!['admin', 'product-owner'].includes(actor.role))
        throw new Problem(403, 'forbidden', 'This role cannot change products.');
      await requireProductWrite(db, actor, await productForRequest(db, request));
      return;
    }
    if (actor.role !== 'admin')
      throw new Problem(403, 'forbidden', 'Portal admin access is required.');
  });
}
