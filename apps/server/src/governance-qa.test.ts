// SPDX-License-Identifier: Apache-2.0
// Spec 015 QA: acceptance criteria 1–10 against real Better Auth and Postgres.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  PostgreSqlContainer,
  type StartedPostgreSqlContainer,
} from '@testcontainers/postgresql';
import {
  accountSettings,
  apis,
  apiVersions,
  auditEvents,
  connect,
  gateways,
  instanceSettings,
  migrate,
  planApis,
  plans,
  productApis,
  productOwners,
  products,
  session,
  user,
} from '@portal/db';
import { count, eq } from 'drizzle-orm';
import { uuidv7 } from 'uuidv7';
import type { GatewayAdapter } from '@portal/adapter-sdk';
import { createApp } from './app.js';
import { createAuth } from './auth.js';
import { loadConfig } from './config.js';
import type { MailPayload } from './mail/queue.js';

const password = 'QA-password-123';
const gatewayToken = 'qa-gateway-admin-token-5f1c';
const smtpPassword = 'qa-smtp-password-9b2e';
let container: StartedPostgreSqlContainer;
let connection: ReturnType<typeof connect>;
let server: Awaited<ReturnType<typeof createApp>>['app'];
const mail: MailPayload[] = [];
const gatewayId = uuidv7();
const apiId = uuidv7();
const productApiId = uuidv7();
const productA = uuidv7();
const productB = uuidv7();
const planA = uuidv7();
const planB = uuidv7();
const adapter = {
  kind: 'kong',
  capabilities: () => ({
    apiKeys: true,
    accessControl: true,
    oauthClients: false,
    plans: false,
    usage: false,
  }),
  checkConnection: async () => ({ outcome: 'ok', version: '3.9.4' }),
  checkProxy: async () => true,
  health: async () => ({ reachable: true, latencyMs: 1 }),
  listServices: async () => [],
  ensureConsumer: vi.fn(async (app: { id: string }) => ({
    id: uuidv7(),
    username: `portal-app-${app.id}`,
    appId: app.id,
    tags: [],
    credentials: [],
  })),
  deleteConsumer: vi.fn(async () => {}),
  issueCredential: vi.fn(async (_app: unknown, cred: { id: string }) => ({ id: cred.id })),
  revokeCredential: vi.fn(async () => {}),
  applyPlanLimits: vi.fn(async () => {}),
  grantAccess: vi.fn(async () => {}),
  revokeAccess: vi.fn(async () => {}),
  protectService: vi.fn(async () => ({ keyAuth: true, findings: [] })),
  applyAccessPolicy: vi.fn(async () => ({ repairs: [], findings: [] })),
  isAccessDenied: () => false,
  listOwnedConsumers: async () => [],
} as unknown as GatewayAdapter;

type Account = { id: string; email: string; cookie: string };
let admin: Account;
let developer: Account;
const cookieOf = (response: { cookies: { name: string; value: string }[] }) =>
  response.cookies.map((c) => `${c.name}=${c.value}`).join('; ');

async function signUp(email: string, extra: Record<string, string> = {}) {
  const response = await server.inject({
    method: 'POST',
    url: '/api/auth/sign-up/email',
    payload: { name: 'QA Person', email, password, ...extra },
  });
  return response;
}
async function account(email: string, extra: Record<string, string> = {}): Promise<Account> {
  const response = await signUp(email, extra);
  expect(response.statusCode, response.body).toBe(200);
  return { id: response.json().user.id, email, cookie: cookieOf(response) };
}
async function signIn(email: string) {
  return server.inject({
    method: 'POST',
    url: '/api/auth/sign-in/email',
    payload: { email, password },
  });
}
async function call(
  who: Account | null,
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  url: string,
  payload?: unknown,
) {
  return server.inject({
    method,
    url,
    headers: who ? { cookie: who.cookie } : {},
    ...(payload === undefined ? {} : { payload: payload as object }),
  });
}
function expectProblem(
  response: { statusCode: number; headers: Record<string, unknown>; body: string },
  status: number,
) {
  expect(response.statusCode, response.body).toBe(status);
  expect(String(response.headers['content-type'])).toContain('application/problem+json');
}
async function setRegistration(input: Partial<{
  requireApproval: boolean;
  privatePortal: boolean;
  allowedEmailDomains: string[];
  fields: { company: boolean; useCase: boolean };
}>) {
  const response = await call(admin, 'PUT', '/api/v1/admin/settings/registration', {
    requireApproval: false,
    privatePortal: false,
    allowedEmailDomains: [],
    fields: { company: false, useCase: false },
    ...input,
  });
  expect(response.statusCode, response.body).toBe(200);
}
async function staff(userId: string, role: string, productIds?: string[]) {
  return call(admin, 'PUT', `/api/v1/admin/staff/${userId}`, {
    role,
    ...(productIds ? { productIds } : {}),
  });
}
async function auditRows() {
  return connection.db.select().from(auditEvents);
}

beforeAll(async () => {
  container = await new PostgreSqlContainer('postgres:17-alpine').start();
  const url = container.getConnectionUri();
  await migrate(url);
  connection = connect(url);
  await connection.db.insert(instanceSettings).values({ id: 1, instanceId: uuidv7() });
  await connection.db.insert(gateways).values({
    id: gatewayId,
    name: 'default',
    kind: 'kong',
    adminUrl: 'http://kong:8001',
    proxyPublicUrl: 'http://localhost:8000',
    proxyInternalUrl: 'http://kong:8000',
  });
  await connection.db.insert(apis).values({
    id: apiId,
    slug: 'sample',
    gatewayId,
    gatewayServiceId: 'service',
    gatewayServiceName: 'pets',
    routePath: '/sample',
  });
  await connection.db.insert(apiVersions).values({
    id: apiId,
    apiId,
    title: 'Secret Sample API',
    version: '0.1.0',
    document: {
      openapi: '3.1.0',
      info: { title: 'Secret Sample API', version: '0.1.0' },
      paths: {},
    },
  });
  await connection.db.update(apis).set({ latestVersionId: apiId }).where(eq(apis.id, apiId));
  await connection.db.insert(apis).values({
    id: productApiId,
    slug: 'product-api',
    gatewayId,
    gatewayServiceId: 'service-2',
    gatewayServiceName: 'orders',
    routePath: '/orders',
  });
  await connection.db.insert(apiVersions).values({
    id: productApiId,
    apiId: productApiId,
    title: 'Orders API',
    version: '1.0.0',
    document: { openapi: '3.1.0', info: { title: 'Orders API', version: '1.0.0' }, paths: {} },
  });
  await connection.db.update(apis).set({ latestVersionId: productApiId }).where(eq(apis.id, productApiId));
  const config = loadConfig({ DATABASE_URL: url });
  const enqueue = async (payload: MailPayload) => {
    mail.push(payload);
  };
  ({ app: server } = await createApp({
    db: connection.db,
    config,
    auth: createAuth(connection.db, config, enqueue),
    enqueueMail: enqueue,
    enqueueReconcile: async () => {},
    enqueueRevocation: async () => {},
    adapterFor: () => adapter,
    logger: false,
  }));
  const setup = await server.inject({
    method: 'POST',
    url: '/api/v1/setup/admin',
    payload: { email: 'admin@example.com', password },
  });
  expect(setup.statusCode, setup.body).toBe(201);
  admin = { id: setup.json().id, email: 'admin@example.com', cookie: cookieOf(setup) };
  if (!admin.cookie) admin.cookie = cookieOf(await signIn(admin.email));
  developer = await account('developer@example.com');
  await connection.db.insert(products).values([
    { id: productA, slug: 'product-a', name: 'Product A', description: 'A' },
    { id: productB, slug: 'product-b', name: 'Product B', description: 'B' },
  ]);
  await connection.db.insert(plans).values([
    { id: planA, productId: productA, name: 'Gold A', requiresApproval: true, rateLimit: 10, rateLimitUnit: 'minute', monthlyQuota: 1000 },
    { id: planB, productId: productB, name: 'Gold B', requiresApproval: true, rateLimit: 10, rateLimitUnit: 'minute', monthlyQuota: 1000 },
  ]);
  await connection.db.insert(productApis).values([
    { productId: productA, apiId: productApiId },
    { productId: productB, apiId: productApiId },
  ]);
  await connection.db.insert(planApis).values([
    { planId: planA, productId: productA, apiId: productApiId },
    { planId: planB, productId: productB, apiId: productApiId },
  ]);
}, 120_000);

afterAll(async () => {
  await server?.close();
  await connection?.client.end();
  await container?.stop();
});

describe('AC 1: staff roles', () => {
  it('assigns, changes and removes roles; access changes on the next request; list shows email, role and products', async () => {
    const person = await account('staffer@example.com');
    expectProblem(await call(person, 'GET', '/api/v1/admin/apps'), 403);

    const added = await call(admin, 'POST', '/api/v1/admin/staff', {
      email: 'STAFFER@example.com',
      role: 'product-owner',
      productIds: [productA],
    });
    expect(added.statusCode, added.body).toBe(201);
    // Same session cookie: access changes without signing in again.
    expect((await call(person, 'GET', '/api/v1/admin/apps')).statusCode).toBe(200);
    const listed = await call(admin, 'GET', '/api/v1/admin/staff');
    expect(listed.statusCode, listed.body).toBe(200);
    const row = JSON.stringify(listed.json());
    expect(row).toContain('staffer@example.com');
    expect(row).toContain('product-owner');
    expect(row).toContain('Product A');
    expect(row).toContain('admin@example.com');

    expect((await staff(person.id, 'viewer')).statusCode).toBe(200);
    expect(
      await connection.db.select().from(productOwners).where(eq(productOwners.userId, person.id)),
    ).toEqual([]);
    expectProblem(
      await call(person, 'PATCH', `/api/v1/admin/products/${productA}`, { description: 'x' }),
      403,
    );
    expect((await staff(person.id, 'admin')).statusCode).toBe(200);
    expect((await call(person, 'GET', '/api/v1/admin/staff')).statusCode).toBe(200);

    const removed = await call(admin, 'DELETE', `/api/v1/admin/staff/${person.id}`);
    expect(removed.statusCode, removed.body).toBe(204);
    expectProblem(await call(person, 'GET', '/api/v1/admin/apps'), 403);
    const [after] = await connection.db.select().from(user).where(eq(user.id, person.id));
    expect(after!.role).toBe('developer');
  });

  it('refuses to remove or downgrade the last portal admin with 409 problem+json', async () => {
    const demote = await staff(admin.id, 'viewer');
    expectProblem(demote, 409);
    expect(demote.json().type).toBe('/problems/last-portal-admin');
    const remove = await call(admin, 'DELETE', `/api/v1/admin/staff/${admin.id}`);
    expectProblem(remove, 409);
    expect(remove.json().type).toBe('/problems/last-portal-admin');
    const [row] = await connection.db.select().from(user).where(eq(user.id, admin.id));
    expect(row!.role).toBe('admin');
  });

  it('keeps one portal admin when two demotions race', async () => {
    const second = await account('second-admin@example.com');
    expect((await call(admin, 'POST', '/api/v1/admin/staff', { email: second.email, role: 'admin' })).statusCode).toBe(201);
    const results = await Promise.all([
      call(admin, 'PUT', `/api/v1/admin/staff/${second.id}`, { role: 'viewer' }),
      call(second, 'PUT', `/api/v1/admin/staff/${admin.id}`, { role: 'viewer' }),
    ]);
    const codes = results.map((r) => r.statusCode).sort();
    // Either one wins and the other is refused, or the second request is denied because its
    // caller was demoted first; never zero admins.
    expect(codes).not.toEqual([200, 200]);
    const admins = await connection.db.select().from(user).where(eq(user.role, 'admin'));
    expect(admins.length).toBeGreaterThanOrEqual(1);
    // Restore: the original admin must be admin for the rest of the suite.
    const [orig] = await connection.db.select().from(user).where(eq(user.id, admin.id));
    if (orig!.role !== 'admin') await call(second, 'PUT', `/api/v1/admin/staff/${admin.id}`, { role: 'admin' });
    if ((await connection.db.select().from(user).where(eq(user.id, second.id)))[0]!.role !== 'developer')
      expect((await call(admin, 'DELETE', `/api/v1/admin/staff/${second.id}`)).statusCode).toBe(204);
  });

  it('refuses unknown, duplicate and non-admin staff writes', async () => {
    expectProblem(
      await call(admin, 'POST', '/api/v1/admin/staff', { email: 'nobody@example.com', role: 'viewer' }),
      404,
    );
    const viewer = await account('dup-viewer@example.com');
    expect((await call(admin, 'POST', '/api/v1/admin/staff', { email: viewer.email, role: 'viewer' })).statusCode).toBe(201);
    const duplicate = await call(admin, 'POST', '/api/v1/admin/staff', { email: viewer.email, role: 'viewer' });
    expectProblem(duplicate, 409);
    expect(duplicate.json().type).toBe('/problems/already-staff');
    expectProblem(await call(admin, 'POST', '/api/v1/admin/staff', { email: 'x', role: 'root' }), 400);
    expectProblem(
      await call(viewer, 'POST', '/api/v1/admin/staff', { email: developer.email, role: 'admin' }),
      403,
    );
    expectProblem(await call(null, 'GET', '/api/v1/admin/staff'), 401);
    expectProblem(
      await call(admin, 'POST', '/api/v1/admin/staff', { email: 'staffer-bad@example.com', role: 'product-owner', productIds: ['not-a-uuid'] }),
      400,
    );
    await call(admin, 'DELETE', `/api/v1/admin/staff/${viewer.id}`);
  });
});

describe('AC 2: product owner scope', () => {
  let owner: Account;
  beforeAll(async () => {
    owner = await account('owner@example.com');
    expect((await call(admin, 'POST', '/api/v1/admin/staff', {
      email: owner.email,
      role: 'product-owner',
      productIds: [productA],
    })).statusCode).toBe(201);
  });

  it('saves edits to an owned product and its plans', async () => {
    const patched = await call(owner, 'PATCH', `/api/v1/admin/products/${productA}`, {
      description: 'Changed by owner',
    });
    expect(patched.statusCode, patched.body).toBe(200);
    const plan = await call(owner, 'POST', `/api/v1/admin/products/${productA}/plans`, {
      name: 'Owner plan',
      rateLimit: 10,
      rateLimitUnit: 'minute',
      monthlyQuota: 1000,
      apiIds: [productApiId],
    });
    expect(plan.statusCode, plan.body).toBe(201);
  });

  it('answers 403 problem+json and changes nothing for product B and admin-only areas', async () => {
    const before = (await connection.db.select().from(products).where(eq(products.id, productB)))[0]!;
    const auditBefore = (await auditRows()).length;
    const attempts: [Parameters<typeof call>[1], string, unknown][] = [
      ['PATCH', `/api/v1/admin/products/${productB}`, { description: 'hijack' }],
      ['POST', `/api/v1/admin/products/${productB}/plans`, { name: 'x', rateLimit: 1, rateLimitUnit: 'minute', monthlyQuota: 1, apiIds: [apiId] }],
      ['PUT', `/api/v1/admin/products/${productB}/plans/${planB}`, { name: 'x', rateLimit: 1, rateLimitUnit: 'minute', monthlyQuota: 1, apiIds: [productApiId] }],
      ['PUT', `/api/v1/admin/products/${productB}/access`, { visibility: 'public' }],
      ['POST', '/api/v1/admin/products', { name: 'new', description: 'new', apiIds: [apiId] }],
      ['DELETE', `/api/v1/admin/gateways/${gatewayId}`, undefined],
      ['POST', '/api/v1/admin/gateways', { name: 'g', adminUrl: 'http://g:8001' }],
      ['PATCH', `/api/v1/admin/gateways/${gatewayId}`, { adminUrl: 'http://evil:8001' }],
      ['PUT', '/api/v1/admin/theme', {}],
      ['POST', '/api/v1/admin/pages', { title: 't', slug: 't', body: '', visibility: 'public', status: 'published' }],
      ['POST', '/api/v1/admin/staff', { email: developer.email, role: 'admin' }],
      ['PUT', '/api/v1/admin/settings/registration', { requireApproval: true, privatePortal: true, allowedEmailDomains: [], fields: { company: false, useCase: false } }],
      ['GET', '/api/v1/admin/settings/registration', undefined],
      ['GET', '/api/v1/admin/staff', undefined],
    ];
    for (const [method, url, payload] of attempts) {
      const response = await call(owner, method, url, payload);
      expect(response.statusCode, `${method} ${url}: ${response.body}`).toBe(403);
      expect(String(response.headers['content-type'])).toContain('application/problem+json');
    }
    const after = (await connection.db.select().from(products).where(eq(products.id, productB)))[0]!;
    expect(after.description).toBe(before.description);
    expect((await auditRows()).length).toBe(auditBefore);
    const [settings] = await connection.db.select().from(accountSettings);
    expect(settings!.privatePortal).toBe(false);
  });

  it('decides access requests for product A but not product B', async () => {
    const reqA = await call(developer, 'POST', '/api/v1/access-requests', {
      planId: planA,
      name: 'owner-a',
      reason: 'Integration',
    });
    expect(reqA.statusCode, reqA.body).toBe(201);
    const reqB = await call(developer, 'POST', '/api/v1/access-requests', {
      planId: planB,
      name: 'owner-b',
      reason: 'Integration',
    });
    expect(reqB.statusCode, reqB.body).toBe(201);
    const idA = reqA.json().id ?? reqA.json().request?.id;
    const idB = reqB.json().id ?? reqB.json().request?.id;
    expectProblem(
      await call(owner, 'POST', `/api/v1/admin/access-requests/${idB}/approve`, {}),
      403,
    );
    const rejected = await call(owner, 'POST', `/api/v1/admin/access-requests/${idA}/reject`, {
      note: 'Not now',
    });
    expect(rejected.statusCode, rejected.body).toBe(200);
  });
});

describe('AC 3: viewer is read-only', () => {
  let viewer: Account;
  beforeAll(async () => {
    viewer = await account('viewer@example.com');
    expect((await call(admin, 'POST', '/api/v1/admin/staff', { email: viewer.email, role: 'viewer' })).statusCode).toBe(201);
  });

  it('reads APIs, products, apps, requests and insights', async () => {
    for (const url of [
      '/api/v1/admin/gateway/services',
      `/api/v1/admin/products/${productA}/access`,
      '/api/v1/admin/apps',
      '/api/v1/admin/access-requests',
      '/api/v1/admin/insights',
    ]) {
      const response = await call(viewer, 'GET', url);
      expect(response.statusCode, `${url}: ${response.body}`).toBe(200);
    }
  });

  it('gets 403 problem+json on every admin write route and nothing changes', async () => {
    const before = (await auditRows()).length;
    const productsBefore = JSON.stringify(await connection.db.select().from(products));
    const writes = [...server.staffPolicies.keys()].filter((key) => !key.startsWith('GET ') && !key.startsWith('HEAD '));
    expect(writes.length).toBeGreaterThan(20);
    for (const key of writes) {
      const [method, route] = key.split(' ') as [Parameters<typeof call>[1], string];
      const url = route.replace(/:productId/g, productA).replace(/:[A-Za-z]+/g, uuidv7());
      const response = await call(viewer, method, url, {});
      expect(response.statusCode, `${key}: ${response.body}`).toBe(403);
      expect(String(response.headers['content-type']), key).toContain('application/problem+json');
    }
    expect((await auditRows()).length).toBe(before);
    expect(JSON.stringify(await connection.db.select().from(products))).toBe(productsBefore);
  });

  it('cannot read staff, settings or the audit log', async () => {
    // GET /v1/admin/registrations is also "Portal admin" in the contract; see the minor bug in the spec.
    for (const url of ['/api/v1/admin/staff', '/api/v1/admin/settings/registration', '/api/v1/admin/audit-log'])
      expectProblem(await call(viewer, 'GET', url), 403);
  });

  // Minor (spec 015 Bugs): the contract says Portal admin, but viewers read the
  // sign-up queue (emails, company, use case). Flip it.fails to it once fixed.
  it.fails('cannot read the sign-up queue', async () => {
    expectProblem(await call(viewer, 'GET', '/api/v1/admin/registrations?status=pending'), 403);
  });
});

describe('AC 4–5: registration approval', () => {
  let existing: Account;
  let pending: Account;

  it('creates pending accounts that may sign in but cannot create apps, teams, keys or requests', async () => {
    existing = await account('existing@example.com');
    await setRegistration({ requireApproval: true });
    pending = await account('pending@example.com');
    const me = await call(pending, 'GET', '/api/v1/me');
    expect(me.statusCode, me.body).toBe(200);
    expect(me.json().accountStatus).toBe('pending');
    expect((await signIn(pending.email)).statusCode).toBe(200);
    const denied: [Parameters<typeof call>[1], string, unknown][] = [
      ['POST', '/api/v1/apps', { name: 'pending-app', apiIds: [apiId] }],
      ['POST', '/api/v1/teams', { name: 'Pending team' }],
      ['POST', `/api/v1/apps/${uuidv7()}/credentials`, {}],
      ['POST', '/api/v1/access-requests', { planId: planA, name: 'p', reason: 'p' }],
      ['POST', '/api/v1/invitations/accept', { token: 'x'.repeat(43) }],
      ['GET', '/api/v1/apps', undefined],
    ];
    for (const [method, url, payload] of denied) {
      const response = await call(pending, method, url, payload);
      expect(response.statusCode, `${method} ${url}: ${response.body}`).toBe(403);
      expect(response.json().type, url).toBe('/problems/account-pending');
    }
  });

  it('leaves accounts that existed before approval was turned on unaffected', async () => {
    const [row] = await connection.db.select().from(user).where(eq(user.id, existing.id));
    expect(row!.accountStatus).toBe('active');
    const team = await call(existing, 'POST', '/api/v1/teams', { name: 'Existing team' });
    expect(team.statusCode, team.body).toBe(201);
  });

  it('approve without SMTP lets the developer in on the next request and sends no email', async () => {
    const queue = await call(admin, 'GET', '/api/v1/admin/registrations');
    expect(queue.statusCode).toBe(200);
    expect(JSON.stringify(queue.json())).toContain(pending.email);
    mail.length = 0;
    const approved = await call(admin, 'POST', `/api/v1/admin/registrations/${pending.id}/approve`, {});
    expect(approved.statusCode, approved.body).toBe(200);
    expect(mail.filter((m) => m.template === 'registration-approved')).toEqual([]);
    const team = await call(pending, 'POST', '/api/v1/teams', { name: 'Approved team' });
    expect(team.statusCode, team.body).toBe(201);
    const again = await call(admin, 'POST', `/api/v1/admin/registrations/${pending.id}/approve`, {});
    expectProblem(again, 409);
    expect(again.json().type).toBe('/problems/registration-decided');
  });

  it('approve with SMTP queues the approval email', async () => {
    const saved = await call(admin, 'PUT', '/api/v1/admin/settings/mail', {
      host: 'smtp.example.com',
      port: 587,
      security: 'starttls',
      username: 'mailer',
      password: smtpPassword,
      senderName: 'Portal',
      senderAddress: 'portal@example.com',
    });
    expect(saved.statusCode, saved.body).toBe(200);
    const next = await account('emailed@example.com');
    mail.length = 0;
    expect((await call(admin, 'POST', `/api/v1/admin/registrations/${next.id}/approve`, {})).statusCode).toBe(200);
    expect(mail).toEqual([
      expect.objectContaining({ template: 'registration-approved', to: 'emailed@example.com' }),
    ]);
  });

  it('reject blocks sign-in, ends sessions and leaves the queue', async () => {
    const declined = await account('declined@example.com');
    const rejected = await call(admin, 'POST', `/api/v1/admin/registrations/${declined.id}/reject`, {});
    expect(rejected.statusCode, rejected.body).toBe(200);
    expect(await connection.db.select().from(session).where(eq(session.userId, declined.id))).toEqual([]);
    expect((await call(declined, 'GET', '/api/v1/me')).statusCode).toBe(401);
    const signin = await signIn(declined.email);
    expect(signin.statusCode, signin.body).toBe(403);
    expect(signin.body).toContain('ACCOUNT_REJECTED');
    const wrong = await server.inject({
      method: 'POST',
      url: '/api/auth/sign-in/email',
      payload: { email: declined.email, password: 'wrong-password-1' },
    });
    expect(wrong.body).not.toContain('ACCOUNT_REJECTED');
    const pendingList = JSON.stringify((await call(admin, 'GET', '/api/v1/admin/registrations')).json());
    expect(pendingList).not.toContain(declined.email);
    const rejectedList = JSON.stringify((await call(admin, 'GET', '/api/v1/admin/registrations?status=rejected')).json());
    expect(rejectedList).toContain(declined.email);
  });

  it('refuses decisions from non-admins and on unknown accounts', async () => {
    const waiting = await account('waiting@example.com');
    const viewer = await account('queue-viewer@example.com');
    await call(admin, 'POST', '/api/v1/admin/staff', { email: viewer.email, role: 'viewer' });
    expectProblem(await call(viewer, 'POST', `/api/v1/admin/registrations/${waiting.id}/approve`, {}), 403);
    expectProblem(await call(admin, 'POST', `/api/v1/admin/registrations/${uuidv7()}/approve`, {}), 404);
    const [row] = await connection.db.select().from(user).where(eq(user.id, waiting.id));
    expect(row!.accountStatus).toBe('pending');
    await setRegistration({});
  });
});

describe('AC 6 and 8: sign-up fields and allowed domains', () => {
  async function userCount(email: string) {
    const [row] = await connection.db.select({ n: count() }).from(user).where(eq(user.email, email.toLowerCase()));
    return row!.n;
  }

  it('requires Company and Use case when turned on and shows them in the queue', async () => {
    await setRegistration({ requireApproval: true, fields: { company: true, useCase: true } });
    const noCompany = await signUp('fields1@example.com', { useCase: 'Payments' });
    expectProblem(noCompany, 400);
    expect(noCompany.json().errors.map((e: { pointer: string }) => e.pointer)).toEqual(['/company']);
    const blank = await signUp('fields1@example.com', { company: '   ', useCase: 'Payments' });
    expectProblem(blank, 400);
    const noUseCase = await signUp('fields1@example.com', { company: 'Acme' });
    expectProblem(noUseCase, 400);
    expect(noUseCase.json().errors.map((e: { pointer: string }) => e.pointer)).toEqual(['/useCase']);
    const tooLong = await signUp('fields1@example.com', { company: 'a'.repeat(201), useCase: 'x' });
    expectProblem(tooLong, 400);
    expect(await userCount('fields1@example.com')).toBe(0);
    const ok = await signUp('fields1@example.com', { company: 'Acme Corp', useCase: 'Payments integration' });
    expect(ok.statusCode, ok.body).toBe(200);
    const queue = (await call(admin, 'GET', '/api/v1/admin/registrations')).json();
    const entry = JSON.stringify(queue).includes('fields1@example.com') ? queue.registrations.find((r: { email: string }) => r.email === 'fields1@example.com') : null;
    expect(entry).toMatchObject({ company: 'Acme Corp', useCase: 'Payments integration' });
  });

  it('limits sign-up to allowed domains, ignoring case, without listing them', async () => {
    await setRegistration({ requireApproval: true, allowedEmailDomains: ['example.com'] });
    const other = await signUp('dev@other.org');
    expectProblem(other, 403);
    expect(other.json().type).toBe('/problems/email-domain-not-allowed');
    expect(other.json().title).toBe('Sign-up is limited to approved email domains');
    expect(other.body).not.toContain('example.com');
    expect(await userCount('dev@other.org')).toBe(0);
    expectProblem(await signUp('dev@sub.example.com'), 403);
    expectProblem(await signUp('dev@example.com.evil.org'), 403);
    const upper = await signUp('DEV@EXAMPLE.COM');
    expect(upper.statusCode, upper.body).toBe(200);
    const [row] = await connection.db.select().from(user).where(eq(user.email, 'dev@example.com'));
    expect(row!.accountStatus).toBe('pending');
    const policy = await call(null, 'GET', '/api/v1/registration');
    expect(policy.body).not.toContain('example.com');
  });

  it('applies the domain check to email changes', async () => {
    const changed = await call(developer, 'POST', '/api/v1/me/email', {
      newEmail: 'developer@other.org',
    });
    expectProblem(changed, 403);
    expect(changed.json().type).toBe('/problems/email-domain-not-allowed');
    await setRegistration({});
  });

  it('rejects malformed registration settings', async () => {
    expectProblem(
      await call(admin, 'PUT', '/api/v1/admin/settings/registration', {
        requireApproval: true,
        privatePortal: false,
        allowedEmailDomains: ['not a domain'],
        fields: { company: false, useCase: false },
      }),
      400,
    );
    expectProblem(
      await call(admin, 'PUT', '/api/v1/admin/settings/registration', {
        requireApproval: true,
        privatePortal: false,
        allowedEmailDomains: Array.from({ length: 51 }, (_, i) => `d${i}.example.com`),
        fields: { company: false, useCase: false },
      }),
      400,
    );
  });
});

describe('AC 7: private portal', () => {
  const anonymous = [
    '/api/v1/apis',
    '/api/v1/apis/sample',
    '/api/v1/apis/sample/openapi.json',
    '/api/v1/apis/sample/versions/0.1.0/openapi.json',
    '/api/v1/apis/sample/spec',
    '/api/v1/apis/sample/reference.md',
    '/api/v1/apis/sample/changelog',
    '/api/v1/llms.txt',
    '/api/v1/search?q=sample',
    '/api/v1/products',
    '/api/v1/products/product-a',
    '/api/v1/pages/getting-started',
    '/api/v1/navigation',
  ];

  it('answers anonymous catalog, page, search and spec requests with 401 and no content', async () => {
    await setRegistration({ privatePortal: true });
    for (const url of anonymous) {
      const response = await call(null, 'GET', url);
      expectProblem(response, 401);
      expect(response.body, url).not.toContain('Secret Sample API');
      expect(response.body, url).not.toContain('Product A');
    }
  });

  it('keeps sign-in, registration policy and health reachable and lets active members read', async () => {
    expect((await call(null, 'GET', '/api/v1/registration')).statusCode).toBe(200);
    expect((await call(null, 'GET', '/api/v1/registration')).json()).toMatchObject({ privatePortal: true });
    expect((await call(null, 'GET', '/api/v1/health/live')).statusCode).toBe(200);
    expect((await signIn(developer.email)).statusCode).toBe(200);
    const read = await call(developer, 'GET', '/api/v1/apis');
    expect(read.statusCode, read.body).toBe(200);
  });

  it('treats a pending account like an anonymous visitor', async () => {
    await setRegistration({ privatePortal: true, requireApproval: true });
    const waiting = await account('private-pending@example.com');
    expectProblem(await call(waiting, 'GET', '/api/v1/apis'), 401);
    await setRegistration({});
    expect((await call(null, 'GET', '/api/v1/apis')).statusCode).toBe(200);
  });
});

describe('AC 9–10: audit log', () => {
  let keyEntry: { label: string; hint: string; key: string } | undefined;
  it('writes one entry per audited action with actor, target and result, and no secret', async () => {
    await connection.client`delete from audit_events`;
    // Team admin (developer, personal team) creates an app and revokes its key.
    const created = await call(developer, 'POST', '/api/v1/apps', { name: 'Audit App', apiIds: [apiId] });
    expect(created.statusCode, created.body).toBe(201);
    const { app, credential } = created.json();
    const revoked = await call(developer, 'DELETE', `/api/v1/apps/${app.id}/credentials/${credential.id}`);
    expect(revoked.statusCode, revoked.body).toBeLessThan(300);
    // Portal admin approves a sign-up and changes a staff role.
    await setRegistration({ requireApproval: true });
    const signup = await account('audit-signup@example.com');
    expect((await call(admin, 'POST', `/api/v1/admin/registrations/${signup.id}/approve`, {})).statusCode).toBe(200);
    expect((await call(admin, 'POST', '/api/v1/admin/staff', { email: signup.email, role: 'viewer' })).statusCode).toBe(201);
    // Gateway connection with a token.
    const gateway = await call(admin, 'PATCH', `/api/v1/admin/gateways/${gatewayId}`, {
      adminToken: gatewayToken,
    });
    expect(gateway.statusCode, gateway.body).toBeLessThan(300);
    await setRegistration({});

    const entries = (await call(admin, 'GET', '/api/v1/admin/audit-log?limit=200')).json().entries as {
      occurredAt: string;
      actor: string;
      action: string;
      target: { type: string; label: string };
      result: string;
    }[];
    const one = (action: string) => {
      const found = entries.filter((e) => e.action === action);
      expect(found, action).toHaveLength(1);
      return found[0]!;
    };
    const keyRevoke = one('key.revoke');
    expect(keyRevoke).toMatchObject({ actor: developer.email, result: 'success' });
    keyEntry = { label: keyRevoke.target.label, hint: credential.key.slice(-4), key: credential.key };
    expect(one('app.create')).toMatchObject({ actor: developer.email });
    const keyCreate = one('key.create');
    expect(keyCreate).toMatchObject({ actor: developer.email, result: 'success' });
    expect(keyCreate.target.label).toContain(credential.key.slice(-4));
    expect(keyCreate.target.label).toContain('Audit App');
    expect(one('registration.approve')).toMatchObject({ actor: admin.email, result: 'success' });
    expect(one('staff.role.set').target.label).toContain(signup.email);
    expect(one('gateway.update')).toMatchObject({ actor: admin.email });
    expect(entries.filter((e) => e.action === 'settings.registration.update').length).toBe(2);
    for (const e of entries) expect(e.occurredAt).toMatch(/Z$/);

    const dump = JSON.stringify(await auditRows());
    expect(dump).not.toContain(credential.key);
    expect(dump).not.toContain(gatewayToken);
    expect(dump).not.toContain(smtpPassword);
  });

  // Key entries are labelled "key …<hint> · app <name> · team <name>".
  it('names a key by its app, team and key prefix, never the key', () => {
    expect(keyEntry).toBeDefined();
    expect(keyEntry!.label).not.toContain(keyEntry!.key);
    expect(keyEntry!.label).toContain(keyEntry!.hint);
    expect(keyEntry!.label).toContain('Audit App');
    expect(keyEntry!.label).toMatch(/team/i);
  });

  it('audits product, plan, access-request, page and settings changes once each', async () => {
    await connection.client`delete from audit_events`;
    expect((await call(admin, 'PATCH', `/api/v1/admin/products/${productA}`, { description: 'Audited' })).statusCode).toBe(200);
    expect((await call(admin, 'POST', `/api/v1/admin/products/${productA}/plans`, {
      name: 'Audited plan', rateLimit: 5, rateLimitUnit: 'minute', monthlyQuota: 500, apiIds: [productApiId],
    })).statusCode).toBe(201);
    const request = await call(developer, 'POST', '/api/v1/access-requests', { planId: planA, name: 'audited-req', reason: 'Audit' });
    expect(request.statusCode, request.body).toBe(201);
    const requestId = request.json().id ?? request.json().request?.id;
    expect((await call(admin, 'POST', `/api/v1/admin/access-requests/${requestId}/approve`, {})).statusCode).toBeLessThan(300);
    const page = await call(admin, 'POST', '/api/v1/admin/pages', {
      title: 'Audited page', slug: 'audited-page', body: '# Hi', visibility: 'public', status: 'published',
    });
    expect(page.statusCode, page.body).toBe(201);
    expect((await call(admin, 'PUT', '/api/v1/admin/settings/mail', {
      host: 'smtp.example.com', port: 587, security: 'starttls', username: 'mailer',
      password: smtpPassword, senderName: 'Portal', senderAddress: 'portal@example.com',
    })).statusCode).toBe(200);
    const entries = (await call(admin, 'GET', '/api/v1/admin/audit-log?limit=200')).json().entries as { action: string; actor: string; result: string }[];
    for (const action of ['product.update', 'plan.create', 'access-request.approve', 'page.create', 'settings.mail.update'])
      expect(entries.filter((e) => e.action === action), action).toEqual([
        expect.objectContaining({ actor: admin.email, result: 'success' }),
      ]);
    expect(JSON.stringify(await auditRows())).not.toContain(smtpPassword);
  });

  // Minor (spec 015 Bugs): testing a gateway connection is not a change, but it is
  // recorded as gateway.create. Flip it.fails to it once fixed.
  it.fails('does not audit a gateway connection test as a change', async () => {
    await connection.client`delete from audit_events`;
    await call(admin, 'POST', '/api/v1/admin/gateways/test', {
      adminUrl: 'http://kong:8001', proxyInternalUrl: 'http://kong:8000', proxyPublicUrl: 'http://localhost:8000', gatewayId,
    });
    expect(await auditRows()).toEqual([]);
  });

  it('writes nothing for denied requests', async () => {
    const before = (await auditRows()).length;
    expectProblem(await call(developer, 'POST', '/api/v1/admin/staff', { email: 'x@example.com', role: 'admin' }), 403);
    expectProblem(await call(admin, 'PUT', `/api/v1/admin/staff/${admin.id}`, { role: 'viewer' }), 409);
    expectProblem(await call(null, 'DELETE', `/api/v1/admin/gateways/${gatewayId}`), 401);
    expect((await auditRows()).length).toBe(before);
  });

  it('filters by actor, action and date range, and the CSV holds exactly the same rows and columns', async () => {
    await connection.client`delete from audit_events`;
    const row = (occurredAt: string, actorEmail: string, action: string, label: string) => ({
      id: uuidv7(),
      occurredAt: new Date(occurredAt),
      actorUserId: null,
      actorEmail,
      actorRole: 'admin',
      action,
      targetType: 'product',
      targetId: null,
      targetLabel: label,
      result: 'success',
    });
    await connection.db.insert(auditEvents).values([
      row('2026-11-01T10:00:00Z', 'alice@example.com', 'product.update', 'Alpha'),
      row('2026-11-02T23:59:59Z', 'alice@example.com', 'product.update', 'Beta'),
      row('2026-11-03T00:00:00Z', 'alice@example.com', 'product.update', 'Gamma'),
      row('2026-11-02T08:00:00Z', 'bob@example.com', 'product.update', 'Delta'),
      row('2026-11-02T09:00:00Z', 'alice@example.com', 'plan.create', 'Epsilon'),
      row('2026-11-02T11:00:00Z', 'alice@example.com', 'product.update', '=HYPERLINK("http://evil")'),
    ] as (typeof auditEvents.$inferInsert)[]);
    const query = 'actor=ALICE@example.com&action=product.update&from=2026-11-01&to=2026-11-02';
    const list = await call(admin, 'GET', `/api/v1/admin/audit-log?${query}`);
    expect(list.statusCode, list.body).toBe(200);
    const labels = list.json().entries.map((e: { target: { label: string } }) => e.target.label);
    expect(labels).toEqual(['Beta', '=HYPERLINK("http://evil")', 'Alpha']);

    const csv = await call(admin, 'GET', `/api/v1/admin/audit-log.csv?${query}`);
    expect(csv.statusCode, csv.body).toBe(200);
    expect(String(csv.headers['content-type'])).toContain('text/csv');
    expect(String(csv.headers['content-disposition'])).toContain('attachment');
    const lines = csv.body.trim().split(/\r\n/);
    expect(lines[0]).toBe('"time","actor","role","action","target","result"');
    expect(lines).toHaveLength(4);
    expect(lines[1]).toContain('"Beta"');
    expect(lines[2]).toContain(`"'=HYPERLINK(""http://evil"")"`);
    expect(lines[3]).toContain('"Alpha"');
    for (const line of lines.slice(1)) expect(line).toContain('"alice@example.com"');

    // Paging returns every filtered row exactly once.
    const first = (await call(admin, 'GET', `/api/v1/admin/audit-log?${query}&limit=2`)).json();
    expect(first.entries).toHaveLength(2);
    const second = (await call(admin, 'GET', `/api/v1/admin/audit-log?${query}&limit=2&cursor=${first.nextCursor}`)).json();
    expect(second.entries.map((e: { target: { label: string } }) => e.target.label)).toEqual(['Alpha']);
    expect([...first.entries, ...second.entries].map((e: { target: { label: string } }) => e.target.label)).toEqual(labels);
    expect(second.nextCursor).toBeNull();
  });

  it('rejects bad filters and refuses product owners, viewers, developers and anonymous callers', async () => {
    expectProblem(await call(admin, 'GET', '/api/v1/admin/audit-log?from=2026-13-45'), 400);
    expectProblem(await call(admin, 'GET', '/api/v1/admin/audit-log?cursor=garbage'), 400);
    expectProblem(await call(admin, 'GET', '/api/v1/admin/audit-log?limit=500'), 400);
    const po = await account('audit-owner@example.com');
    const vw = await account('audit-viewer@example.com');
    await call(admin, 'POST', '/api/v1/admin/staff', { email: po.email, role: 'product-owner', productIds: [productA] });
    await call(admin, 'POST', '/api/v1/admin/staff', { email: vw.email, role: 'viewer' });
    for (const who of [po, vw, developer]) {
      expectProblem(await call(who, 'GET', '/api/v1/admin/audit-log'), 403);
      expectProblem(await call(who, 'GET', '/api/v1/admin/audit-log.csv'), 403);
    }
    expectProblem(await call(null, 'GET', '/api/v1/admin/audit-log.csv'), 401);
  });
});
