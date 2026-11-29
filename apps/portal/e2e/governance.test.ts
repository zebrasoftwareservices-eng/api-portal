// SPDX-License-Identifier: Apache-2.0
// Spec 015 portal governance journeys against the Compose stack.
import { readFile } from 'node:fs/promises';
import {
  expect,
  test,
  type APIRequestContext,
  type Browser,
  type Page,
} from '@playwright/test';

const password = 'QA-password-123';
const adminEmail = 'admin@example.com';
const adminPassword = 'change-me-now';
const off = {
  requireApproval: false,
  privatePortal: false,
  allowedEmailDomains: [] as string[],
  fields: { company: false, useCase: false },
};

async function signInAdmin(request: APIRequestContext) {
  const response = await request.post('/api/auth/sign-in/email', {
    data: { email: adminEmail, password: adminPassword },
  });
  expect(response.status()).toBe(200);
}
async function registration(request: APIRequestContext, input: Partial<typeof off>) {
  const response = await request.put('/api/v1/admin/settings/registration', {
    data: { ...off, ...input },
  });
  expect(response.status(), await response.text()).toBe(200);
}
async function developerPage(browser: Browser, email: string) {
  const context = await browser.newContext({ baseURL: test.info().project.use.baseURL });
  const signup = await context.request.post('/api/auth/sign-up/email', {
    data: { name: 'Governance QA', email, password },
  });
  expect(signup.status(), await signup.text()).toBe(200);
  return { context, page: await context.newPage(), id: (await signup.json()).user.id as string };
}
async function addStaffInUi(page: Page, email: string, role: string, product?: string) {
  await page.getByRole('button', { name: 'Add staff member' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Add staff member' });
  await dialog.getByLabel('Email').fill(email);
  await dialog.getByLabel('Role').selectOption(role);
  if (product) await dialog.getByRole('checkbox', { name: product }).check();
  await dialog.getByRole('button', { name: 'Add staff member' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('row').filter({ hasText: email })).toBeVisible();
}

test('015 AC 1–3: admin assigns a product owner and a viewer, and each sees only their controls', async ({
  page,
  context,
  browser,
}) => {
  await signInAdmin(context.request);
  const run = crypto.randomUUID().slice(0, 8);
  const sample = (await (await context.request.get('/api/v1/apis')).json()).items[0];
  const product = async (name: string) => {
    const response = await context.request.post('/api/v1/admin/products', {
      data: { name, description: `${name} for governance QA`, apiIds: [sample.id] },
    });
    expect(response.status(), await response.text()).toBe(201);
    return response.json() as Promise<{ id: string; slug: string; name: string }>;
  };
  const owned = await product(`Gov A ${run}`);
  const other = await product(`Gov B ${run}`);
  const ownerEmail = `gov-owner-${run}@example.com`;
  const viewerEmail = `gov-viewer-${run}@example.com`;
  const owner = await developerPage(browser, ownerEmail);
  const viewer = await developerPage(browser, viewerEmail);
  try {
    await page.goto('/admin/staff');
    await expect(page.getByRole('heading', { name: 'Staff', level: 1 })).toBeVisible();
    await addStaffInUi(page, viewerEmail, 'viewer');
    await addStaffInUi(page, ownerEmail, 'product-owner', owned.name);
    const ownerRow = page.getByRole('row').filter({ hasText: ownerEmail });
    await expect(ownerRow).toContainText('Product owner');
    await expect(ownerRow).toContainText(owned.name);

    // Last portal admin cannot be downgraded.
    const staff = (await (await context.request.get('/api/v1/admin/staff')).json()).staff as { email: string; role: string }[];
    if (staff.filter((s) => s.role === 'admin').length === 1) {
      await page.getByRole('button', { name: `Change role for ${adminEmail}` }).click();
      const dialog = page.getByRole('dialog');
      await dialog.getByLabel('Role').selectOption('viewer');
      await dialog.getByRole('button', { name: 'Save role' }).click();
      await expect(dialog.getByRole('alert')).toContainText('One portal admin must remain');
      await dialog.getByRole('button', { name: 'Cancel' }).click();
    }

    // Viewer: read-only everywhere, no access to staff.
    await viewer.page.goto(`/admin/products/${owned.slug}`);
    await expect(viewer.page.getByText(/You have view-only access/)).toBeVisible();
    await expect(viewer.page.getByRole('link', { name: 'Edit product' })).toHaveCount(0);
    await viewer.page.goto('/admin/staff');
    await expect(viewer.page.getByRole('heading', { name: "You don't have access to this page" })).toBeVisible();
    expect((await viewer.context.request.patch(`/api/v1/admin/products/${owned.id}`, { data: { description: 'x' } })).status()).toBe(403);

    // Product owner: edit on A only.
    await owner.page.goto(`/admin/products/${owned.slug}`);
    await expect(owner.page.getByRole('link', { name: 'Edit product' })).toBeVisible();
    await owner.page.goto(`/admin/products/${other.slug}`);
    await expect(owner.page.getByText(/Only its product owners and portal admins can change it/)).toBeVisible();
    await expect(owner.page.getByRole('link', { name: 'Edit product' })).toHaveCount(0);
    expect((await owner.context.request.patch(`/api/v1/admin/products/${other.id}`, { data: { description: 'x' } })).status()).toBe(403);
    expect((await owner.context.request.patch(`/api/v1/admin/products/${owned.id}`, { data: { description: 'Owner edit' } })).status()).toBe(200);
  } finally {
    for (const id of [owner.id, viewer.id]) await context.request.delete(`/api/v1/admin/staff/${id}`);
    await owner.context.close();
    await viewer.context.close();
  }
});

test('015 AC 1: Staff dialogs take focus, trap Tab, close on Escape and return focus (keyboard)', async ({
  page,
  context,
}) => {
  await signInAdmin(context.request);
  await page.goto('/admin/staff');
  await expect(page.getByRole('heading', { name: 'Staff', level: 1 })).toBeVisible();

  // Change role: focus moves in, Tab stays inside, no second dialog, Escape returns focus.
  const change = page.getByRole('button', { name: `Change role for ${adminEmail}` });
  await change.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: `Change role for ${adminEmail}` });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel('Role')).toBeFocused();
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab');
    expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  }
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(change).toBeFocused();

  // Add staff member: focus on Email, Escape closes.
  const add = page.getByRole('button', { name: 'Add staff member' }).first();
  await add.focus();
  await page.keyboard.press('Enter');
  const addDialog = page.getByRole('dialog', { name: 'Add staff member' });
  await expect(addDialog.getByLabel('Email')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(addDialog).toBeHidden();
  await expect(add).toBeFocused();

  // Remove: confirmation opens on Cancel, Escape closes and changes nothing.
  const remove = page.getByRole('button', { name: `Remove ${adminEmail} from staff` });
  await remove.focus();
  await page.keyboard.press('Enter');
  const confirm = page.getByRole('alertdialog');
  await expect(confirm.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(confirm).toBeHidden();
  await expect(remove).toBeFocused();
  await expect(page.getByRole('row').filter({ hasText: adminEmail })).toBeVisible();
});

test('015 AC 4–6, 8: sign-up with required fields waits for approval, then enters the developer area', async ({
  page,
  context,
  browser,
}) => {
  await signInAdmin(context.request);
  const run = crypto.randomUUID().slice(0, 8);
  const email = `gov-signup-${run}@example.com`;
  const visitor = await browser.newContext({ baseURL: test.info().project.use.baseURL });
  const signup = await visitor.newPage();
  try {
    await registration(context.request, {
      requireApproval: true,
      allowedEmailDomains: ['example.com'],
      fields: { company: true, useCase: true },
    });
    await signup.goto('/sign-up');
    await signup.getByLabel('Name', { exact: true }).fill('Pending QA');
    await signup.getByLabel('Email', { exact: true }).fill(`gov-${run}@other.org`);
    await signup.getByLabel('Password', { exact: true }).fill(password);
    await signup.getByLabel('Company', { exact: true }).fill('Acme QA');
    await signup.getByLabel('Use case', { exact: true }).fill('Testing the approval flow');
    await signup.getByRole('button', { name: 'Create account', exact: true }).click();
    await expect(signup.getByText('Sign-up is limited to approved email domains.')).toBeVisible();
    await expect(signup.getByText('example.com')).toHaveCount(0);

    await signup.getByLabel('Email', { exact: true }).fill(email.toUpperCase());
    await signup.getByRole('button', { name: 'Create account', exact: true }).click();
    await expect(signup).toHaveURL(/\/pending/);
    await expect(signup.getByRole('heading', { name: 'Your account is waiting for approval' })).toBeVisible();
    await signup.goto('/dashboard');
    await expect(signup).toHaveURL(/\/pending/);
    expect((await visitor.request.post('/api/v1/teams', { data: { name: 'nope' } })).status()).toBe(403);

    await page.goto('/admin/sign-ups');
    const row = page.getByRole('row').filter({ hasText: email });
    await expect(row).toContainText('Acme QA');
    await expect(row).toContainText('Testing the approval flow');
    await row.getByRole('button', { name: `Approve ${email}` }).click();
    await expect(row).toBeHidden();

    await signup.goto('/dashboard');
    await expect(signup).toHaveURL(/\/dashboard/);
  } finally {
    await registration(context.request, {});
    await visitor.close();
  }
});

test('015 AC 7: private portal sends anonymous visitors to sign-in and leaks no API content', async ({
  context,
  browser,
}) => {
  await signInAdmin(context.request);
  const anonymous = await browser.newContext({ baseURL: test.info().project.use.baseURL });
  const page = await anonymous.newPage();
  try {
    await registration(context.request, { privatePortal: true });
    for (const path of ['/', '/apis/sample', '/search?q=sample']) {
      await page.goto(path);
      await expect(page, path).toHaveURL(/\/sign-in/);
      expect(await page.content(), path).not.toContain('Sample HTTP API');
    }
    for (const path of ['/api/v1/apis', '/api/v1/apis/sample/openapi.json', '/api/v1/llms.txt', '/api/v1/search?q=sample']) {
      const response = await anonymous.request.get(path);
      expect(response.status(), path).toBe(401);
      expect(await response.text(), path).not.toContain('Sample HTTP API');
    }
    for (const path of ['/sign-in', '/sign-up', '/forgot-password']) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(200);
      await expect(page, path).toHaveURL(new RegExp(path));
    }
  } finally {
    await registration(context.request, {});
    await anonymous.close();
  }
  expect((await context.request.get('/api/v1/apis')).status()).toBe(200);
});

async function filteredAuditLog(page: Page, request: APIRequestContext) {
  await signInAdmin(request);
  // Two registration-settings changes guarantee rows for this filter.
  await registration(request, {});
  await registration(request, {});
  const today = new Date().toISOString().slice(0, 10);
  await page.goto('/admin/audit-log');
  await expect(page.getByRole('heading', { name: 'Audit log', level: 1 })).toBeVisible();
  await page.getByLabel('Actor email', { exact: true }).fill(adminEmail.toUpperCase());
  await page.getByRole('combobox', { name: 'Action', exact: true }).selectOption('settings.registration.update');
  await page.getByLabel('From', { exact: true }).fill(today);
  await page.getByLabel('To', { exact: true }).fill(today);
  await expect(page).toHaveURL(/action=settings\.registration\.update/);
  await expect(page).toHaveURL(new RegExp(`to=${today}`));
  const table = page.getByRole('table', { name: 'Audit log entries' });
  await expect(table.getByRole('row').nth(1)).toContainText('settings.registration.update');
  // Load every page so the table holds the whole filtered set.
  while (await page.getByRole('button', { name: 'Load more' }).isVisible())
    await page.getByRole('button', { name: 'Load more' }).click();
  const rows = table.getByRole('row');
  const visible = (await rows.count()) - 1;
  for (let i = 1; i <= visible; i++) {
    await expect(rows.nth(i)).toContainText(adminEmail);
    await expect(rows.nth(i)).toContainText('settings.registration.update');
  }
  return { today, visible, query: new URL(page.url()).search };
}
function expectCsv(text: string, today: string, visible: number) {
  const lines = text.trim().split(/\r\n/);
  expect(lines[0]).toBe('"time","actor","role","action","target","result"');
  expect(lines.length - 1).toBe(visible);
  for (const line of lines.slice(1)) {
    expect(line).toContain(`"${adminEmail}"`);
    expect(line).toContain('"settings.registration.update"');
    expect(line.startsWith(`"${today}`)).toBe(true);
  }
}

test('015 AC 9–10: audit log filters in the URL match the CSV export endpoint', async ({ page, context }) => {
  const { today, visible, query } = await filteredAuditLog(page, context.request);
  const csv = await context.request.get(`/api/v1/admin/audit-log.csv${query}`);
  expect(csv.status()).toBe(200);
  expect(csv.headers()['content-disposition']).toContain('attachment');
  expectCsv(await csv.text(), today, visible);
});

test('015 AC 10: Export CSV button downloads exactly the filtered entries', async ({ page, context }) => {
  test.setTimeout(20_000);
  const { today, visible } = await filteredAuditLog(page, context.request);
  const download = page.waitForEvent('download', { timeout: 5_000 });
  await page.getByRole('button', { name: /Export CSV/ }).click();
  const file = await (await download).path();
  expectCsv(await readFile(file!, 'utf8'), today, visible);
});
