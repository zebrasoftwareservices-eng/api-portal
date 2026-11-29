// SPDX-License-Identifier: Apache-2.0
import { expect, it } from 'vitest';
import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate as runMigration } from 'drizzle-orm/postgres-js/migrator';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { connect, migrate } from './index.js';

it('upgrades existing users to active and creates governance tables and defaults', async () => {
  const container = await new PostgreSqlContainer('postgres:17-alpine').start();
  const folder = await mkdtemp(join(tmpdir(), 'portal-governance-'));
  const url = container.getConnectionUri();
  const { client } = connect(url);
  try {
    await mkdir(join(folder, 'meta'));
    const journal = JSON.parse(
      await readFile(new URL('../migrations/meta/_journal.json', import.meta.url), 'utf8'),
    ) as { entries: { tag: string }[] };
    journal.entries = journal.entries.slice(0, -1);
    await writeFile(join(folder, 'meta/_journal.json'), JSON.stringify(journal));
    for (let index = 0; index < journal.entries.length; index += 1) {
      const name = journal.entries[index]!.tag;
      await writeFile(
        join(folder, `${name}.sql`),
        await readFile(new URL(`../migrations/${name}.sql`, import.meta.url)),
      );
    }
    await runMigration(drizzle(client), { migrationsFolder: folder });
    const userId = '019a3cc0-0000-7000-8000-0000000000f1';
    await client`insert into "user" (id,name,email,role) values (${userId},'Existing','existing@example.com','developer')`;
    await migrate(url);
    expect(await client`select account_status from "user" where id=${userId}`).toEqual([
      { account_status: 'active' },
    ]);
    expect(
      await client`select require_approval,private_portal,allowed_email_domains,signup_company,signup_use_case from account_settings`,
    ).toEqual([
      {
        require_approval: false,
        private_portal: false,
        allowed_email_domains: [],
        signup_company: false,
        signup_use_case: false,
      },
    ]);
    expect(await client`select count(*)::int as count from product_owners`).toEqual([{ count: 0 }]);
    expect(await client`select count(*)::int as count from audit_events`).toEqual([{ count: 0 }]);
  } finally {
    await client.end();
    await container.stop();
    await rm(folder, { recursive: true, force: true });
  }
});
