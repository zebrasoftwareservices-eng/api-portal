// SPDX-License-Identifier: Apache-2.0
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { and, desc, eq, gt, ilike, lt, lte, or, type SQL } from 'drizzle-orm';
import { uuidv7 } from 'uuidv7';
import { z } from 'zod';
import { apps, auditEvents, credentials, teams, type Database } from '@portal/db';
import type { Auth } from './auth.js';
import { headersFor } from './auth.js';
import { Problem } from './problem.js';

export type AuditActor = { id: string; email: string; role: string } | null;
export type AuditTarget = { type: string; id: string | null; label: string };
type AuditDb = Pick<Database, 'insert'>;
const target = (type: string) => (id: string | null, label: string): AuditTarget => ({
  type,
  id,
  label: label.slice(0, 500),
});
export const keyTarget = target('key');
export const appTarget = target('app');
export const productTarget = target('product');
export const planTarget = target('plan');
export const userTarget = target('user');
export const gatewayTarget = target('gateway');
export const apiTarget = target('api');
export const pageTarget = target('page');
export const settingsTarget = target('settings');

export async function recordAudit(
  db: AuditDb,
  actor: AuditActor,
  action: string,
  auditTarget: AuditTarget,
  result: 'success' | 'failure' = 'success',
) {
  await db.insert(auditEvents).values({
    id: uuidv7(),
    actorUserId: actor?.id ?? null,
    actorEmail: actor?.email ?? null,
    actorRole: actor?.role ?? 'admin',
    action,
    targetType: auditTarget.type,
    targetId: auditTarget.id,
    targetLabel: auditTarget.label,
    result,
  });
}

const filtersSchema = z.object({
  actor: z.string().max(254).optional(),
  action: z.string().max(100).optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});
function parseDate(value: string, end = false) {
  const date = new Date(`${value}T${end ? '23:59:59.999' : '00:00:00.000'}Z`);
  if (Number.isNaN(date.getTime())) throw new Problem(400, 'validation', 'Invalid date.');
  return date;
}
function decodeCursor(value: string) {
  try {
    const [time, id, extra] = Buffer.from(value, 'base64url').toString().split('|');
    const date = new Date(time!);
    if (!id || extra || Number.isNaN(date.getTime())) throw new Error();
    return { date, id };
  } catch {
    throw new Problem(400, 'validation', 'Invalid audit cursor.');
  }
}
function whereFor(input: z.infer<typeof filtersSchema>, includeCursor: boolean) {
  const clauses: (SQL | undefined)[] = [
    input.actor ? ilike(auditEvents.actorEmail, input.actor) : undefined,
    input.action ? eq(auditEvents.action, input.action) : undefined,
    input.from ? gt(auditEvents.occurredAt, new Date(parseDate(input.from).getTime() - 1)) : undefined,
    input.to ? lte(auditEvents.occurredAt, parseDate(input.to, true)) : undefined,
  ];
  if (includeCursor && input.cursor) {
    const cursor = decodeCursor(input.cursor);
    clauses.push(
      or(
        lt(auditEvents.occurredAt, cursor.date),
        and(eq(auditEvents.occurredAt, cursor.date), lt(auditEvents.id, cursor.id)),
      ),
    );
  }
  return and(...clauses.filter((clause): clause is SQL => !!clause));
}
const view = (row: typeof auditEvents.$inferSelect) => ({
  id: row.id,
  occurredAt: row.occurredAt.toISOString(),
  actor: row.actorEmail,
  actorRole: row.actorRole,
  action: row.action,
  target: { type: row.targetType, id: row.targetId, label: row.targetLabel },
  result: row.result,
});
const csvCell = (value: string) => {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
};

function actionFor(request: FastifyRequest): { action: string; target: AuditTarget } | null {
  const method = request.method;
  const url = request.routeOptions.url ?? '';
  const params = (request.params ?? {}) as Record<string, string>;
  const body = (request.body ?? {}) as Record<string, unknown>;
  const id = params.userId ?? params.productId ?? params.planId ?? params.appId ?? params.credentialId ?? params.requestId ?? params.pageId ?? params.gatewayId ?? params.apiId ?? null;
  const label = String(body.name ?? body.title ?? body.email ?? id ?? url);
  const entries: [RegExp, string, (id: string | null, label: string) => AuditTarget][] = [
    [/\/staff\/:userId$/, method === 'DELETE' ? 'staff.role.remove' : 'staff.role.set', userTarget],
    [/\/staff$/, 'staff.role.set', userTarget],
    [/\/settings\/registration$/, 'settings.registration.update', settingsTarget],
    [/\/settings\/accounts$/, 'settings.accounts.update', settingsTarget],
    [/\/settings\/mail$/, 'settings.mail.update', settingsTarget],
    [/\/settings\/tracing/, 'settings.tracing.update', settingsTarget],
    [/\/registrations\/:userId\/approve$/, 'registration.approve', userTarget],
    [/\/registrations\/:userId\/reject$/, 'registration.reject', userTarget],
    [/\/gateways/, method === 'DELETE' ? 'gateway.delete' : method === 'POST' ? 'gateway.create' : 'gateway.update', gatewayTarget],
    [/\/apis/, method === 'DELETE' ? 'api.delete' : method === 'PATCH' ? 'api.update' : 'api.publish', apiTarget],
    [/\/plans/, method === 'DELETE' ? 'plan.delete' : method === 'POST' ? 'plan.create' : 'plan.update', planTarget],
    [/\/products\/:productId\/access$/, body.existingSubscriptions === 'revoke' ? 'product-access.revoke' : 'product-access.grant', productTarget],
    [/\/products/, method === 'DELETE' ? 'product.delete' : method === 'POST' ? 'product.create' : 'product.update', productTarget],
    [/\/access-requests\/:requestId\/approve$/, 'access-request.approve', productTarget],
    [/\/access-requests\/:requestId\/reject$/, 'access-request.reject', productTarget],
    [/\/pages/, method === 'DELETE' ? 'page.delete' : method === 'POST' ? 'page.create' : 'page.update', pageTarget],
    [/\/navigation/, 'navigation.update', settingsTarget],
    [/\/theme/, 'theme.publish', settingsTarget],
    [/\/(?:keys|credentials)/, method === 'DELETE' ? 'key.revoke' : url.includes('regenerate') ? 'key.regenerate' : 'key.create', keyTarget],
    [/\/apps/, method === 'DELETE' ? 'app.delete' : 'app.create', appTarget],
  ];
  const found = entries.find(([pattern]) => pattern.test(url));
  return found ? { action: found[1], target: found[2](id, label) } : null;
}

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function payloadIds(payload: unknown): { id: string | null; credentialId: string | null; appId: string | null } {
  const none = { id: null, credentialId: null, appId: null };
  if (typeof payload !== 'string') return none;
  const uuid = (value: unknown) => (typeof value === 'string' && uuidPattern.test(value) ? value : null);
  try {
    const body = JSON.parse(payload) as { id?: unknown; app?: { id?: unknown }; credential?: { id?: unknown } };
    return { id: uuid(body?.id), credentialId: uuid(body?.credential?.id), appId: uuid(body?.app?.id) };
  } catch {
    return none;
  }
}

/** Key audit label: `key …<keyHint> · app <name> · team <name>`. Never the key itself. */
export async function keyAuditTarget(
  db: Pick<Database, 'select'>,
  credentialId: string | null,
  appId: string | null,
): Promise<AuditTarget> {
  if (credentialId && uuidPattern.test(credentialId)) {
    const [row] = await db
      .select({ hint: credentials.keyHint, app: apps.name, team: teams.name })
      .from(credentials)
      .innerJoin(apps, eq(apps.id, credentials.appId))
      .innerJoin(teams, eq(teams.id, apps.teamId))
      .where(eq(credentials.id, credentialId))
      .limit(1);
    if (row) return keyTarget(credentialId, `key …${row.hint} · app ${row.app} · team ${row.team}`);
  }
  if (appId && uuidPattern.test(appId)) {
    const [row] = await db
      .select({ app: apps.name, team: teams.name })
      .from(apps)
      .innerJoin(teams, eq(teams.id, apps.teamId))
      .where(eq(apps.id, appId))
      .limit(1);
    if (row) return keyTarget(credentialId, `key · app ${row.app} · team ${row.team}`);
  }
  return keyTarget(credentialId, 'key');
}

export function registerAudit(server: FastifyInstance, db: Database, auth: Auth) {
  server.get('/api/v1/admin/audit-log', async (request) => {
    const input = filtersSchema.parse(request.query);
    const rows = await db.select().from(auditEvents).where(whereFor(input, true))
      .orderBy(desc(auditEvents.occurredAt), desc(auditEvents.id)).limit(input.limit + 1);
    const page = rows.slice(0, input.limit);
    const last = page.at(-1);
    return {
      entries: page.map(view),
      nextCursor: rows.length > input.limit && last
        ? Buffer.from(`${last.occurredAt.toISOString()}|${last.id}`).toString('base64url')
        : null,
    };
  });
  server.get('/api/v1/admin/audit-log.csv', async (request, reply) => {
    const input = filtersSchema.omit({ cursor: true, limit: true }).parse(request.query);
    const rows = await db.select().from(auditEvents).where(whereFor({ ...input, limit: 50 }, false))
      .orderBy(desc(auditEvents.occurredAt), desc(auditEvents.id));
    const lines = [['time', 'actor', 'role', 'action', 'target', 'result'].map(csvCell).join(',')];
    for (const row of rows)
      lines.push([row.occurredAt.toISOString(), row.actorEmail ?? '', row.actorRole, row.action, row.targetLabel, row.result].map(csvCell).join(','));
    return reply.header('Content-Disposition', 'attachment; filename="audit-log.csv"')
      .type('text/csv; charset=utf-8').send(`${lines.join('\r\n')}\r\n`);
  });
  server.addHook('onSend', async (request, reply, payload) => {
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)) return payload;
    const audited = actionFor(request);
    if (!audited || (reply.statusCode >= 300 && reply.statusCode < 500)) return payload;
    const session = await auth.api.getSession({ headers: headersFor(request) });
    if (!session) return payload;
    let auditTarget = audited.target;
    if (audited.action.startsWith('key.')) {
      const params = (request.params ?? {}) as Record<string, string>;
      const credentialId = audited.action === 'key.revoke'
        ? (params.credentialId ?? null)
        : payloadIds(payload).id ?? params.credentialId ?? null;
      auditTarget = await keyAuditTarget(db, credentialId, params.appId ?? null);
    }
    await recordAudit(
      db,
      session.user,
      audited.action,
      auditTarget,
      reply.statusCode >= 500 ? 'failure' : 'success',
    );
    // Creating an app (or subscribing to a product) issues its first key in the
    // same request; record that key too so every issued key has a key.create entry.
    if (audited.action === 'app.create' && reply.statusCode < 300) {
      const issued = payloadIds(payload);
      if (issued.credentialId)
        await recordAudit(
          db,
          session.user,
          'key.create',
          await keyAuditTarget(db, issued.credentialId, issued.appId),
        );
    }
    return payload;
  });
}
