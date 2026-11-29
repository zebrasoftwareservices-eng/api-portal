// SPDX-License-Identifier: Apache-2.0
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import {
  connect,
  instanceSettings,
  migrate,
  productOwners,
  products,
  user,
} from '@portal/db';
import { uuidv7 } from 'uuidv7';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import type { Auth } from './auth.js';

let postgres: StartedPostgreSqlContainer;
let connection: ReturnType<typeof connect>;
let server: Awaited<ReturnType<typeof createApp>>['app'];
const admin = {
  id: uuidv7(),
  name: 'Admin',
  email: 'admin@example.com',
  role: 'admin',
  accountStatus: 'active',
  emailVerified: true,
};
const owner = {
  id: uuidv7(),
  name: 'Owner',
  email: 'owner@example.com',
  role: 'product-owner',
  accountStatus: 'active',
  emailVerified: true,
};
const viewer = {
  id: uuidv7(),
  name: 'Viewer',
  email: 'viewer@example.com',
  role: 'viewer',
  accountStatus: 'active',
  emailVerified: true,
};
const developer = {
  id: uuidv7(),
  name: 'Developer',
  email: 'developer@example.com',
  role: 'developer',
  accountStatus: 'active',
  emailVerified: true,
};
const ownedProductId = uuidv7();
const otherProductId = uuidv7();
let actor: typeof admin | typeof owner | typeof viewer | typeof developer | null = admin;

beforeAll(async () => {
  postgres = await new PostgreSqlContainer('postgres:17-alpine').start();
  connection = connect(postgres.getConnectionUri());
  await migrate(postgres.getConnectionUri());
  await connection.db.insert(instanceSettings).values({ id: 1, instanceId: uuidv7() });
  await connection.db.insert(user).values([admin, owner, viewer, developer]);
  await connection.db.insert(products).values([
    { id: ownedProductId, slug: 'owned', name: 'Owned', description: 'Owned product' },
    { id: otherProductId, slug: 'other', name: 'Other', description: 'Other product' },
  ]);
  await connection.db.insert(productOwners).values({ productId: ownedProductId, userId: owner.id });
  const auth = {
    api: { getSession: async () => (actor ? { user: actor } : null) },
    handler: async () => Response.json({ ok: true }),
  } as unknown as Auth;
  ({ app: server } = await createApp({
    db: connection.db,
    config: loadConfig({ DATABASE_URL: postgres.getConnectionUri() }),
    auth,
    enqueueMail: async () => {},
    enqueueReconcile: async () => {},
    enqueueRevocation: async () => {},
  }));
});

afterAll(async () => {
  await server.close();
  await connection.client.end();
  await postgres.stop();
});

describe('portal governance', () => {
  it('declares a fail-closed staff policy for every admin route', () => {
    expect(server.staffPolicies.size).toBeGreaterThan(30);
    expect([...server.staffPolicies.keys()].every((route) => route.includes('/api/v1/admin/'))).toBe(true);
    expect([...server.staffPolicies.values()].every((policy) => ['read', 'product', 'admin'].includes(policy))).toBe(true);
    expect(server.staffPolicies.get('POST /api/v1/admin/products')).toBe('admin');
    expect(server.staffPolicies.get('PATCH /api/v1/admin/products/:productId')).toBe('product');
    expect(server.staffPolicies.get('GET /api/v1/admin/apps')).toBe('read');
  });

  it('fails closed for staff routes and scopes product-owner writes', async () => {
    actor = viewer;
    const staff = await server.inject({ method: 'GET', url: '/api/v1/admin/staff' });
    expect(staff.statusCode, staff.body).toBe(403);

    actor = owner;
    const owned = await server.inject({
      method: 'PATCH',
      url: `/api/v1/admin/products/${ownedProductId}`,
      payload: { description: 'Changed by owner' },
    });
    expect(owned.statusCode, owned.body).toBe(200);
    const other = await server.inject({
      method: 'PATCH',
      url: `/api/v1/admin/products/${otherProductId}`,
      payload: { description: 'Forbidden' },
    });
    expect(other.statusCode, other.body).toBe(403);
  });

  it('manages staff, preserves the last admin and records the action', async () => {
    actor = admin;
    const added = await server.inject({
      method: 'POST',
      url: '/api/v1/admin/staff',
      payload: { email: developer.email, role: 'viewer' },
    });
    expect(added.statusCode, added.body).toBe(201);
    const demote = await server.inject({
      method: 'PUT',
      url: `/api/v1/admin/staff/${admin.id}`,
      payload: { role: 'viewer' },
    });
    expect(demote.statusCode, demote.body).toBe(409);
    expect(demote.json().type).toBe('/problems/last-portal-admin');
    const audit = await server.inject({ method: 'GET', url: '/api/v1/admin/audit-log?action=staff.role.set' });
    expect(audit.statusCode, audit.body).toBe(200);
    expect(audit.json().entries).toEqual(
      expect.arrayContaining([expect.objectContaining({ action: 'staff.role.set', actor: admin.email })]),
    );
  });

  it('enforces registration fields, exact domains and private catalog reads', async () => {
    actor = admin;
    const saved = await server.inject({
      method: 'PUT',
      url: '/api/v1/admin/settings/registration',
      payload: {
        requireApproval: true,
        privatePortal: true,
        allowedEmailDomains: ['Example.COM', 'example.com'],
        fields: { company: true, useCase: true },
      },
    });
    expect(saved.statusCode, saved.body).toBe(200);
    expect(saved.json().allowedEmailDomains).toEqual(['example.com']);

    actor = null;
    const missing = await server.inject({
      method: 'POST',
      url: '/api/auth/sign-up/email',
      payload: { name: 'New', email: 'new@example.com', password: 'password123' },
    });
    expect(missing.statusCode, missing.body).toBe(400);
    expect(missing.json().errors.map((error: { pointer: string }) => error.pointer)).toEqual([
      '/company',
      '/useCase',
    ]);
    const denied = await server.inject({
      method: 'POST',
      url: '/api/auth/sign-up/email',
      payload: {
        name: 'New',
        email: 'new@sub.example.com',
        password: 'password123',
        company: 'Acme',
        useCase: 'Build an integration',
      },
    });
    expect(denied.statusCode, denied.body).toBe(403);
    expect(denied.json().title).toBe('Sign-up is limited to approved email domains');
    const privateRead = await server.inject({ method: 'GET', url: '/api/v1/products' });
    expect(privateRead.statusCode, privateRead.body).toBe(401);
    const policy = await server.inject({ method: 'GET', url: '/api/v1/registration' });
    expect(policy.statusCode, policy.body).toBe(200);
    expect(policy.json()).not.toHaveProperty('allowedEmailDomains');
  });
});
