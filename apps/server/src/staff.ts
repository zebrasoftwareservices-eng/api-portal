// SPDX-License-Identifier: Apache-2.0
import type { FastifyInstance } from 'fastify';
import { and, asc, eq, ilike, inArray, ne } from 'drizzle-orm';
import { z } from 'zod';
import { productOwners, products, user, type Database } from '@portal/db';
import type { Auth } from './auth.js';
import { requireUser } from './auth.js';
import { Problem, notFound } from './problem.js';
import type { Tx } from './auth-limits.js';
type Db = Database | Tx;

const role = z.enum(['admin', 'product-owner', 'viewer']);
const write = z
  .strictObject({ role, productIds: z.array(z.uuid()).max(200).optional() })
  .superRefine((value, ctx) => {
    if (value.role !== 'product-owner' && value.productIds?.length)
      ctx.addIssue({ code: 'custom', path: ['productIds'], message: 'Only product owners can have products.' });
    if (value.productIds && new Set(value.productIds).size !== value.productIds.length)
      ctx.addIssue({ code: 'custom', path: ['productIds'], message: 'Product ids must be unique.' });
  });

async function staffView(db: Database, row: typeof user.$inferSelect) {
  const assigned = row.role === 'product-owner'
    ? await db.select({ id: products.id, name: products.name }).from(productOwners)
        .innerJoin(products, eq(products.id, productOwners.productId))
        .where(eq(productOwners.userId, row.id)).orderBy(asc(products.name), asc(products.id))
    : [];
  return { userId: row.id, email: row.email, name: row.name, role: row.role, products: assigned };
}
async function setProducts(db: Db, userId: string, roleName: string, productIds: string[]) {
  await db.delete(productOwners).where(eq(productOwners.userId, userId));
  if (roleName !== 'product-owner' || !productIds.length) return;
  const found = await db.select({ id: products.id }).from(products).where(inArray(products.id, productIds));
  if (found.length !== productIds.length) throw notFound('A product was not found.');
  await db.insert(productOwners).values(productIds.map((productId) => ({ productId, userId })));
}
async function lockAdmins(db: Db) {
  return db.select({ id: user.id }).from(user).where(eq(user.role, 'admin')).orderBy(asc(user.id)).for('update');
}

export function registerStaff(server: FastifyInstance, db: Database, auth: Auth) {
  server.get('/api/v1/admin/staff', async () => {
    const rows = await db.select().from(user).where(ne(user.role, 'developer')).orderBy(asc(user.email));
    return { staff: await Promise.all(rows.map((row) => staffView(db, row))) };
  });
  server.post('/api/v1/admin/staff', async (request, reply) => {
    await requireUser(auth, request);
    const input = write.extend({ email: z.email().max(254).transform((v) => v.trim().toLowerCase()) }).parse(request.body);
    const row = await db.transaction(async (tx) => {
      const [account] = await tx.select().from(user).where(ilike(user.email, input.email)).for('update');
      if (!account) throw new Problem(404, 'account-not-found', 'No account has this email address.');
      if (account.accountStatus !== 'active') throw new Problem(409, 'account-not-active', 'Only an active account can become staff.');
      if (account.role !== 'developer') throw new Problem(409, 'already-staff', 'This account is already staff.');
      const [updated] = await tx.update(user).set({ role: input.role, updatedAt: new Date() }).where(eq(user.id, account.id)).returning();
      await setProducts(tx, account.id, input.role, input.productIds ?? []);
      return updated!;
    });
    return reply.code(201).send(await staffView(db, row));
  });
  server.put('/api/v1/admin/staff/:userId', async (request) => {
    const { userId } = z.object({ userId: z.uuid() }).parse(request.params);
    const input = write.parse(request.body);
    const row = await db.transaction(async (tx) => {
      await lockAdmins(tx);
      const [account] = await tx.select().from(user).where(eq(user.id, userId)).for('update');
      if (!account || account.role === 'developer') throw notFound();
      if (account.role === 'admin' && input.role !== 'admin') {
        const [other] = await tx.select({ id: user.id }).from(user).where(and(eq(user.role, 'admin'), ne(user.id, userId))).limit(1);
        if (!other) throw new Problem(409, 'last-portal-admin', 'One portal admin must remain.');
      }
      const [updated] = await tx.update(user).set({ role: input.role, updatedAt: new Date() }).where(eq(user.id, userId)).returning();
      await setProducts(tx, userId, input.role, input.productIds ?? []);
      return updated!;
    });
    return staffView(db, row);
  });
  server.delete('/api/v1/admin/staff/:userId', async (request, reply) => {
    const { userId } = z.object({ userId: z.uuid() }).parse(request.params);
    await db.transaction(async (tx) => {
      await lockAdmins(tx);
      const [account] = await tx.select().from(user).where(eq(user.id, userId)).for('update');
      if (!account || account.role === 'developer') throw notFound();
      if (account.role === 'admin') {
        const [other] = await tx.select({ id: user.id }).from(user).where(and(eq(user.role, 'admin'), ne(user.id, userId))).limit(1);
        if (!other) throw new Problem(409, 'last-portal-admin', 'One portal admin must remain.');
      }
      await tx.delete(productOwners).where(eq(productOwners.userId, userId));
      await tx.update(user).set({ role: 'developer', updatedAt: new Date() }).where(eq(user.id, userId));
    });
    return reply.code(204).send();
  });
}
