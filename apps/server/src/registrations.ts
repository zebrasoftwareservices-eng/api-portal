// SPDX-License-Identifier: Apache-2.0
import type { FastifyInstance } from 'fastify';
import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { accountSettings, session, user, type Database } from '@portal/db';
import type { Auth } from './auth.js';
import { requireUser } from './auth.js';
import { Problem, notFound } from './problem.js';
import type { EnqueueMail } from './mail/queue.js';
import { effectiveSettings } from './mail/settings.js';
import type { Config } from './config.js';

const domain = z.string().trim().toLowerCase().min(3).max(253).regex(/^(?=.{3,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/);
const settingsSchema = z.strictObject({
  requireApproval: z.boolean(),
  privatePortal: z.boolean(),
  allowedEmailDomains: z.array(domain).max(50),
  fields: z.strictObject({ company: z.boolean(), useCase: z.boolean() }),
});
export async function registrationSettingsView(db: Database) {
  const [row] = await db.select().from(accountSettings);
  if (!row) throw new Error('Account settings missing');
  return {
    requireApproval: row.requireApproval,
    privatePortal: row.privatePortal,
    allowedEmailDomains: row.allowedEmailDomains,
    fields: { company: row.signupCompany, useCase: row.signupUseCase },
  };
}
const registrationView = (row: typeof user.$inferSelect) => ({
  userId: row.id,
  email: row.email,
  name: row.name,
  company: row.company,
  useCase: row.useCase,
  status: row.accountStatus,
  createdAt: row.createdAt.toISOString(),
  decidedAt: row.statusDecidedAt?.toISOString() ?? null,
});

export function registerRegistrations(
  server: FastifyInstance,
  db: Database,
  auth: Auth,
  config: Config,
  enqueue: EnqueueMail,
) {
  server.get('/api/v1/registration', async () => {
    const view = await registrationSettingsView(db);
    return {
      privatePortal: view.privatePortal,
      approvalRequired: view.requireApproval,
      fields: view.fields,
    };
  });
  server.get('/api/v1/admin/settings/registration', () => registrationSettingsView(db));
  server.put('/api/v1/admin/settings/registration', async (request) => {
    const input = settingsSchema.parse(request.body);
    const allowedEmailDomains = [...new Set(input.allowedEmailDomains.map((value) => value.toLowerCase()))];
    await db.update(accountSettings).set({
      requireApproval: input.requireApproval,
      privatePortal: input.privatePortal,
      allowedEmailDomains,
      signupCompany: input.fields.company,
      signupUseCase: input.fields.useCase,
      updatedAt: new Date(),
    }).where(eq(accountSettings.id, 1));
    return registrationSettingsView(db);
  });
  server.get('/api/v1/admin/registrations', async (request) => {
    const { status } = z.object({ status: z.enum(['pending', 'rejected']).default('pending') }).parse(request.query);
    const rows = await db.select().from(user).where(eq(user.accountStatus, status)).orderBy(asc(user.createdAt), asc(user.id));
    return { registrations: rows.map(registrationView) };
  });
  for (const decision of ['approve', 'reject'] as const)
    server.post(`/api/v1/admin/registrations/:userId/${decision}`, async (request) => {
      const actor = await requireUser(auth, request);
      const mailConfigured = decision === 'approve' && !!(await effectiveSettings(db, config));
      const { userId } = z.object({ userId: z.uuid() }).parse(request.params);
      const decided = await db.transaction(async (tx) => {
        const [row] = await tx.select().from(user).where(eq(user.id, userId)).for('update');
        if (!row) throw notFound();
        if (row.accountStatus !== 'pending')
          throw new Problem(409, 'registration-decided', 'This registration has already been decided.');
        const [updated] = await tx.update(user).set({
          accountStatus: decision === 'approve' ? 'active' : 'rejected',
          statusDecidedAt: new Date(),
          statusDecidedBy: actor.id,
          updatedAt: new Date(),
        }).where(eq(user.id, userId)).returning();
        if (decision === 'reject') await tx.delete(session).where(eq(session.userId, userId));
        if (mailConfigured)
          await enqueue({ template: 'registration-approved', userId, to: row.email, link: new URL('/sign-in', config.PORTAL_PUBLIC_URL).href }, tx);
        return updated!;
      });
      return registrationView(decided);
    });
}
