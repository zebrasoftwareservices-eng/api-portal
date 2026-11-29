// SPDX-License-Identifier: Apache-2.0
import { betterAuth } from 'better-auth';
import { APIError } from 'better-auth/api';
import { eq } from 'drizzle-orm';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { uuidv7 } from 'uuidv7';
import { accountSettings, schema, user, type Database } from '@portal/db';
import type { Config } from './config.js';
import type { FastifyRequest } from 'fastify';
import { mailQueue, type EnqueueMail } from './mail/queue.js';
import { ensurePersonalTeam } from './teams.js';
import { Problem } from './problem.js';
export function createAuth(
  db: Database,
  config: Config,
  enqueue: EnqueueMail = mailQueue(config),
) {
  return betterAuth({
    baseURL: config.PORTAL_PUBLIC_URL,
    basePath: '/api/auth',
    secret: config.BETTER_AUTH_SECRET,
    trustedOrigins: [config.PORTAL_PUBLIC_URL],
    database: drizzleAdapter(db, { provider: 'pg', schema }),
    databaseHooks: {
      user: {
        create: {
          after: async (created) => {
            await db.transaction((tx) => ensurePersonalTeam(tx, created.id));
          },
          before: async (candidate) => {
            const [admin] = await db
              .select({ id: user.id })
              .from(user)
              .where(eq(user.role, 'admin'))
              .limit(1);
            if (!admin)
              throw new APIError('FORBIDDEN', {
                message:
                  'Create the first administrator through setup before signing up.',
              });
            const [settings] = await db.select().from(accountSettings);
            return {
              data: {
                ...candidate,
                accountStatus: settings?.requireApproval ? 'pending' : 'active',
              },
            };
          },
        },
      },
      session: {
        create: {
          before: async (candidate) => {
            const [account] = await db
              .select({ accountStatus: user.accountStatus })
              .from(user)
              .where(eq(user.id, candidate.userId));
            if (account?.accountStatus === 'rejected')
              throw new APIError('FORBIDDEN', {
                code: 'ACCOUNT_REJECTED',
                message: 'This registration was declined.',
              });
          },
        },
      },
    },
    emailAndPassword: {
      enabled: true,
      autoSignIn: true,
      requireEmailVerification: false,
      resetPasswordTokenExpiresIn: 3600,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        await enqueue({
          template: 'reset-password',
          userId: user.id,
          to: user.email,
          link: (() => {
            const link = new URL(url);
            link.searchParams.set('callbackURL', '/reset-password');
            return link.href;
          })(),
        });
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      expiresIn: 86400,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) => {
        await enqueue({
          template: 'verify',
          userId: user.id,
          to: user.email,
          link: (() => {
            const link = new URL(url);
            link.searchParams.set('callbackURL', '/profile?verified=1');
            return link.href;
          })(),
        });
      },
    },
    user: {
      additionalFields: {
        role: {
          type: 'string',
          required: true,
          defaultValue: 'developer',
          input: false,
        },
        accountStatus: {
          type: 'string',
          required: true,
          defaultValue: 'active',
          input: false,
        },
        company: { type: 'string', required: false, input: true },
        useCase: { type: 'string', required: false, input: true },
      },
    },
    advanced: { database: { generateId: () => uuidv7() } },
  });
}
export type Auth = ReturnType<typeof createAuth>;
export function headersFor(request: FastifyRequest) {
  const headers = new Headers();
  for (const [key, value] of Object.entries(request.headers)) {
    if (value !== undefined)
      headers.set(key, Array.isArray(value) ? value.join(',') : value);
  }
  return headers;
}
export async function requireUser(
  auth: Auth,
  request: FastifyRequest,
  options: { allowPending?: boolean } = {},
) {
  const session = await auth.api.getSession({ headers: headersFor(request) });
  if (!session)
    throw new Problem(401, 'unauthenticated', 'Sign in to continue.');
  if (
    (session.user as { accountStatus?: string }).accountStatus === 'pending' &&
    !options.allowPending
  )
    throw new Problem(403, 'account-pending', 'Your registration is waiting for approval.');
  return session.user;
}
// A portal admin is an operator, not a developer (ADR 0017). Call this
// immediately after requireUser, before any other check or write.
export function requireDeveloper(user: { role: string }) {
  if (user.role !== 'developer')
    throw new Problem(
      403,
      'admin-not-developer',
      'Use a developer account to create apps, request access or hold API keys.',
    );
}
