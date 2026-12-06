// SPDX-License-Identifier: Apache-2.0
import {
  expect,
  test,
  type APIRequestContext,
  type APIResponse,
  type Browser,
  type BrowserContext,
  type Page,
} from '@playwright/test';

const origin = process.env.PORTAL_PUBLIC_URL ?? 'http://localhost:3000';
const adminEmail = 'admin@example.com';
const adminPassword = 'change-me-now';
const LIGHT = {
  '--primary': '#4f46e5',
  '--background': '#ffffff',
  '--foreground': '#0a0a0a',
  '--border': '#e5e5e5',
  '--radius': '6px',
  '--code-bg': '#0a0a0a',
  '--m-get': '#047857',
} as const;
const DARK = {
  '--primary': '#818cf8',
  '--background': '#0a0a0a',
  '--foreground': '#fafafa',
  '--card': '#0f0f0f',
  '--code-bg': '#050505',
  '--m-get': '#6ee7b7',
} as const;
const LIGHT_BG = 'rgb(255, 255, 255)';
const DARK_BG = 'rgb(10, 10, 10)';
const BLUE = 'rgb(0, 0, 255)';
// Colours that exist in the light palette and not in the dark palette.
const LIGHT_ONLY = [
  'ffffff',
  'f5f5f5',
  '525252',
  '4f46e5',
  'eef2ff',
  '3730a3',
  'b91c1c',
  'fef2f2',
  '15803d',
  'f0fdf4',
  '92400e',
  'fffbeb',
  'b45309',
  '047857',
  'ecfdf5',
  '4338ca',
  'a16207',
  'fefce8',
];
const NEW_COLOR_KEYS = [
  'codeBg',
  'codeFg',
  'codeMuted',
  'codeBorder',
  'proposal',
  'proposalFg',
  'mGet',
  'mGetBg',
  'mPost',
  'mPostBg',
  'mPatch',
  'mPatchBg',
  'mDelete',
  'mDeleteBg',
  'hoverShadow',
] as const;
const FONT_HOST = /fonts\.(googleapis|gstatic)\.com|use\.typekit\.net|cdnfonts\.com|fonts\.bunny\.net|fast\.fonts\.net|fontshare\.com|rsms\.me/i;

test.use({
  extraHTTPHeaders: { origin },
  viewport: { width: 1280, height: 900 },
  deviceScaleFactor: 1,
});
test.describe.configure({ timeout: 120_000 });

function themeButton(page: Page) {
  return page.locator('.theme-slot-desktop').getByRole('button', { name: 'Theme' });
}

async function signIn(request: APIRequestContext, email = adminEmail, password = adminPassword) {
  const result = await request.post('/api/auth/sign-in/email', { data: { email, password } });
  expect(result.status(), await result.text()).toBe(200);
}

async function developerState(browser: Browser) {
  const context = await browser.newContext({ baseURL: origin, extraHTTPHeaders: { origin } });
  const email = `theme-029-${crypto.randomUUID()}@example.com`;
  const signed = await context.request.post('/api/auth/sign-up/email', {
    data: { name: 'Theme Developer', email, password: 'QA-password-123' },
  });
  expect(signed.status(), await signed.text()).toBe(200);
  const state = await context.storageState();
  await context.close();
  return state;
}

async function freshAdmin(playwright: { request: { newContext: (options: { baseURL?: string; extraHTTPHeaders: { origin: string } }) => Promise<APIRequestContext> } }, baseURL: string | undefined) {
  const admin = await playwright.request.newContext({
    baseURL,
    extraHTTPHeaders: { origin: baseURL ?? origin },
  });
  await signIn(admin);
  return admin;
}

async function clearTheme(playwright: { request: { newContext: (options: { baseURL?: string; extraHTTPHeaders: { origin: string } }) => Promise<APIRequestContext> } }, baseURL: string | undefined) {
  const admin = await freshAdmin(playwright, baseURL);
  try {
    const reset = await admin.delete('/api/v1/admin/theme');
    expect(reset.status(), await reset.text()).toBe(200);
  } finally {
    await admin.dispose();
  }
}

async function readBody(response: APIResponse) {
  const text = await response.text();
  let body: unknown = text;
  try {
    body = JSON.parse(text) as unknown;
  } catch {
    body = text;
  }
  return { status: response.status(), text, body, headers: response.headers() };
}

async function cssVar(page: Page, name: string) {
  return page.locator('html').evaluate((element, property) => {
    return getComputedStyle(element).getPropertyValue(property).trim().toLowerCase();
  }, name);
}

async function expectVars(page: Page, vars: Record<string, string>) {
  await expect.poll(async () => {
    const read = await page.locator('html').evaluate((element, names) => {
      const style = getComputedStyle(element);
      return names.map((name) => style.getPropertyValue(name).trim().toLowerCase());
    }, Object.keys(vars));
    return read;
  }).toEqual(Object.values(vars));
}

async function bodyBackground(page: Page) {
  return page.locator('body').evaluate((element) => getComputedStyle(element).backgroundColor);
}

async function openTheme(page: Page) {
  await page.goto('/admin/theme');
  await expect(page.getByText(/^(Default|Custom) theme$/)).toBeVisible();
}

async function setHex(page: Page, id: string, value: string) {
  const field = page.locator(`#${id}`);
  await field.fill(value);
  await field.blur();
}

async function saveTheme(page: Page) {
  const save = page.getByRole('button', { name: 'Save theme', exact: true });
  await expect(save).toBeEnabled();
  await save.click();
  await expect(page.getByText('Theme saved. Visitors see it on their next page load.')).toBeVisible();
}

async function withContext(
  browser: Browser,
  options: {
    colorScheme?: 'light' | 'dark';
    cookie?: string;
    javaScriptEnabled?: boolean;
    storageState?: Awaited<ReturnType<BrowserContext['storageState']>>;
  } = {},
) {
  const context = await browser.newContext({
    colorScheme: options.colorScheme ?? 'light',
    javaScriptEnabled: options.javaScriptEnabled ?? true,
    extraHTTPHeaders: { origin },
    viewport: { width: 1280, height: 900 },
    deviceScaleFactor: 1,
    storageState: options.storageState,
  });
  if (options.cookie)
    await context.addCookies([{ name: 'portal-theme', value: options.cookie, url: origin }]);
  return context;
}

async function lightLeftovers(page: Page) {
  return page.evaluate((banned) => {
    const blocked = new Set(banned);
    const hexOf = (value: string) => {
      const match = value.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)/);
      if (!match) return null;
      const alpha = match[4] === undefined ? 1 : Number(match[4]);
      if (alpha < 0.99) return null;
      return [match[1], match[2], match[3]]
        .map((channel) => Math.round(Number(channel)).toString(16).padStart(2, '0'))
        .join('');
    };
    const hits: string[] = [];
    const visit = (root: ParentNode) => {
      for (const node of root.querySelectorAll<HTMLElement>('*')) {
        if (node.shadowRoot) visit(node.shadowRoot);
        const style = getComputedStyle(node);
        if (style.display === 'none' || style.visibility === 'hidden') continue;
        const box = node.getBoundingClientRect();
        if (box.width < 1 || box.height < 1) continue;
        const colours: [string, string][] = [
          ['background', style.backgroundColor],
          ['text', style.color],
          ['border', style.borderTopColor],
        ];
        for (const [part, colour] of colours) {
          const hex = hexOf(colour);
          if (!hex || !blocked.has(hex)) continue;
          const label = node.id
            ? `#${node.id}`
            : typeof node.className === 'string' && node.className
              ? `${node.tagName.toLowerCase()}.${node.className.trim().split(/\s+/).slice(0, 2).join('.')}`
              : node.tagName.toLowerCase();
          hits.push(`${label} ${part} ${hex}`);
          break;
        }
        if (hits.length >= 8) return;
      }
    };
    visit(document.body);
    return hits;
  }, LIGHT_ONLY);
}

test.beforeEach(async ({ playwright, baseURL }) => {
  await clearTheme(playwright, baseURL);
});

test.afterEach(async ({ playwright, baseURL }) => {
  await clearTheme(playwright, baseURL);
});

test('029 AC 1: a fresh install renders the light palette and a same-origin Inter', async ({ page }) => {
  const fontUrls: string[] = [];
  const thirdParty: string[] = [];
  page.on('request', (request) => {
    const url = request.url();
    if (FONT_HOST.test(url)) thirdParty.push(url);
    if (request.resourceType() === 'font' || /\.woff2?(\?|$)/i.test(url)) fontUrls.push(url);
  });
  const response = await page.goto('/');
  expect(response?.status()).toBe(200);
  await expect(page.getByRole('heading', { name: 'APIs', exact: true, level: 1 })).toBeVisible();
  await expectVars(page, LIGHT);
  const font = await page.locator('body').evaluate((element) => getComputedStyle(element).fontFamily);
  expect(font.toLowerCase().startsWith('"inter variable"') || font.toLowerCase().startsWith('inter variable') || font.toLowerCase().startsWith('inter,')).toBe(true);
  expect(thirdParty, thirdParty.join('\n')).toEqual([]);
  expect(fontUrls.length).toBeGreaterThan(0);
  const portalHost = new URL(page.url()).host;
  expect(fontUrls.every((url) => new URL(url).host === portalHost), fontUrls.join('\n')).toBe(true);
});

test('029 AC 2: dark mode uses the dark palette on the public, reference, apps and admin pages', async ({
  page,
  browser,
}) => {
  await signIn(page.context().request);
  const adminState = await page.context().storageState();
  const developer = await developerState(browser);
  const targets: { path: string; heading: string | RegExp; state?: typeof adminState }[] = [
    { path: '/', heading: 'APIs' },
    { path: '/apis', heading: 'APIs' },
    { path: '/apis/sample', heading: /Sample HTTP API/ },
    { path: '/dashboard', heading: 'My apps', state: developer },
    { path: '/admin', heading: 'Admin overview', state: adminState },
  ];
  const failures: string[] = [];
  for (const target of targets) {
    const context = await withContext(browser, { colorScheme: 'dark', cookie: 'dark', storageState: target.state });
    const visitor = await context.newPage();
    try {
      await visitor.goto(target.path);
      await expect(visitor.getByRole('heading', { name: target.heading, exact: typeof target.heading === 'string' }).first()).toBeVisible();
      if (target.path === '/apis/sample')
        await expect(visitor.getByRole('button', { name: /Test Request/ }).first()).toBeVisible();
      await expectVars(visitor, DARK);
      expect(await bodyBackground(visitor)).toBe(DARK_BG);
      const leftovers = await lightLeftovers(visitor);
      if (leftovers.length) failures.push(`${target.path}\n${leftovers.join('\n')}`);
    } finally {
      await context.close();
    }
  }
  expect(failures, failures.join('\n\n')).toEqual([]);
});

test('029 AC 4: saving GET text recolours the GET badge on an API page', async ({ page, browser }) => {
  await signIn(page.context().request);
  await openTheme(page);
  await expect(page.locator('#theme-color-light-primary')).toBeVisible();
  for (const mode of ['light', 'dark'] as const) {
    await page.getByRole('tablist', { name: 'Colour mode' }).getByRole('tab', { name: mode === 'light' ? 'Light' : 'Dark', exact: true }).click();
    for (const key of NEW_COLOR_KEYS)
      await expect(page.locator(`#theme-color-${mode}-${key}`)).toBeVisible();
  }
  await page.getByRole('tab', { name: 'Light', exact: true }).click();
  await setHex(page, 'theme-color-light-mGet', '#0000ff');
  await expect(page.locator('.theme-samples .method-get')).toHaveCSS('color', BLUE);
  await saveTheme(page);
  const context = await withContext(browser, { colorScheme: 'light', cookie: 'light' });
  const visitor = await context.newPage();
  try {
    await visitor.goto('/apis/sample');
    await expect(visitor.getByRole('heading', { name: /Sample HTTP API/ }).first()).toBeVisible();
    await expect(visitor.getByRole('button', { name: /Test Request/ }).first()).toBeVisible();
    await expect.poll(() => cssVar(visitor, '--m-get')).toBe('#0000ff');
    const badges = await visitor.evaluate(() => {
      const hits: { tag: string; className: string; color: string }[] = [];
      const visit = (root: ParentNode) => {
        for (const element of root.querySelectorAll<HTMLElement>('*')) {
          if (element.shadowRoot) visit(element.shadowRoot);
          const text = [...element.childNodes].some(
            (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim().toUpperCase() === 'GET',
          );
          if (!text && !element.classList.contains('method-get')) continue;
          hits.push({
            tag: element.tagName.toLowerCase(),
            className: String(element.className).slice(0, 80),
            color: getComputedStyle(element).color,
          });
          if (hits.length >= 12) return;
        }
      };
      visit(document.body);
      return hits;
    });
    expect(badges.some((badge) => badge.color === BLUE), JSON.stringify(badges)).toBe(true);
  } finally {
    await context.close();
  }
});

test('029 AC 4: export and import round-trip the new colour keys', async ({ page, browser }) => {
  const request = page.context().request;
  await signIn(request);
  await openTheme(page);
  await setHex(page, 'theme-color-light-mGet', '#0000ff');
  await setHex(page, 'theme-color-light-codeBg', '#111111');
  await saveTheme(page);
  const saved = await request.get('/api/v1/theme');
  expect(saved.status()).toBe(200);
  const etag = (await saved.json()).etag as string;
  const [download, exported] = await Promise.all([
    page.waitForEvent('download'),
    page.waitForResponse(
      (response) => response.url().includes('/api/v1/admin/theme/export') && response.request().method() === 'GET',
    ),
    page.getByRole('button', { name: 'Export', exact: true }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('portal-theme.json');
  const file = await exported.json();
  expect(file).toMatchObject({
    format: 'portal-theme',
    version: 1,
    values: { colors: { light: { mGet: '#0000ff', codeBg: '#111111' }, dark: { mGet: '#6ee7b7', hoverShadow: '#00000080' } } },
  });
  for (const key of NEW_COLOR_KEYS) {
    expect(file.values.colors.light[key], key).toEqual(expect.any(String));
    expect(file.values.colors.dark[key], key).toEqual(expect.any(String));
  }
  await page.getByRole('button', { name: 'Reset to default', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Reset to default', exact: true }).click();
  await expect(page.getByText('Default theme', { exact: true })).toBeVisible();
  await page.locator('input[aria-label="Import"]').setInputFiles({
    name: 'portal-theme.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(file)),
  });
  const dialog = page.getByRole('alertdialog');
  await dialog.getByRole('button', { name: 'Import and apply', exact: true }).click();
  await expect(page.getByText('Theme imported and applied.')).toBeVisible();
  expect((await (await request.get('/api/v1/theme')).json()).etag).toBe(etag);
  const context = await withContext(browser, { colorScheme: 'light', cookie: 'light' });
  try {
    const visitor = await context.newPage();
    await visitor.goto('/');
    await expect.poll(() => cssVar(visitor, '--m-get')).toBe('#0000ff');
    await expect.poll(() => cssVar(visitor, '--code-bg')).toBe('#111111');
  } finally {
    await context.close();
  }
});

test('029 AC 5: the Theme menu is on every screen and works from the keyboard', async ({ page }) => {
  const screens = ['/', '/sign-in', '/apis', '/apis/sample'];
  for (const path of screens) {
    await page.goto(path);
    await expect(themeButton(page)).toBeVisible();
    await keyboardTheme(page, 'System default');
  }
  await signIn(page.context().request);
  for (const path of ['/dashboard', '/admin', '/admin/theme']) {
    await page.goto(path);
    await expect(page.getByRole('heading').first()).toBeVisible();
    await expect(themeButton(page)).toBeVisible();
    await keyboardTheme(page, 'System default');
  }
});

test('029 AC 6: Light and Dark stick in the cookie and the first frame', async ({ page, browser }) => {
  await page.goto('/');
  await themeButton(page).focus();
  await page.keyboard.press('Enter');
  const lightChoice = page.getByRole('menuitemradio', { name: 'Light', exact: true });
  await expect(lightChoice).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await expect(lightChoice).toBeFocused();
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => document.cookie)).toContain('portal-theme=light');
  expect(await bodyBackground(page)).toBe(LIGHT_BG);
  const lightHtml = await page.request.get('/');
  expect(await lightHtml.text()).toContain('data-theme="light"');
  await page.keyboard.press('Enter');
  await page.getByRole('menuitemradio', { name: 'Dark', exact: true }).click();
  await expect.poll(() => page.evaluate(() => document.cookie)).toContain('portal-theme=dark');
  const cookies = await page.context().cookies(origin);
  const theme = cookies.find((cookie) => cookie.name === 'portal-theme');
  expect(theme).toMatchObject({ value: 'dark', path: '/', httpOnly: false, sameSite: 'Lax' });
  const reloaded = await page.request.get('/apis');
  expect(await reloaded.text()).toContain('data-theme="dark"');
  const disabled = await withContext(browser, { javaScriptEnabled: false, cookie: 'dark' });
  try {
    const plain = await disabled.newPage();
    const response = await plain.goto('/');
    const html = (await response?.text()) ?? '';
    expect(html).toContain('<html');
    expect(html).toContain('data-theme="dark"');
    expect(html).not.toContain('data-theme="light"');
    const buttons = plain.locator('.theme-menu-button');
    expect(await buttons.count()).toBeGreaterThan(0);
    for (const button of await buttons.all()) await expect(button).toBeHidden();
  } finally {
    await disabled.close();
  }
  const painted = await firstBackground(browser, 'dark', 'light');
  try {
    expect(painted.first).toBe(DARK_BG);
    expect(await painted.page.locator('html').getAttribute('data-theme')).toBe('dark');
  } finally {
    await painted.context.close();
  }
});

test('029 AC 7: System default follows the operating system, including a live switch', async ({ browser }) => {
  const context = await withContext(browser, { colorScheme: 'dark' });
  await watchFirstBackground(context);
  const page = await context.newPage();
  try {
    const response = await page.goto('/');
    const html = (await response?.text()) ?? '';
    expect(html).not.toMatch(/data-theme=/);
    expect(html).toContain('prefers-color-scheme: dark');
    expect(html).toContain('portal-theme');
    await expect(page.getByRole('heading', { name: 'APIs', exact: true, level: 1 })).toBeVisible();
    const first = await page.evaluate(() => (window as Window & { __firstBg?: string }).__firstBg);
    expect(first).toBe(DARK_BG);
    expect(await page.locator('html').getAttribute('data-theme')).toBeNull();
    await expectVars(page, DARK);
    await themeButton(page).click();
    await expect(page.getByRole('menuitemradio', { name: 'System default', exact: true })).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByText('Follows your device · now Dark')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect.poll(() => bodyBackground(page)).toBe(LIGHT_BG);
    await themeButton(page).click();
    await expect(page.getByText('Follows your device · now Light')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect.poll(() => bodyBackground(page)).toBe(DARK_BG);
  } finally {
    await context.close();
  }
});

test('029 AC 8: Always dark is the site default until this browser chooses Light', async ({ page, browser }) => {
  await signIn(page.context().request);
  await openTheme(page);
  await page.getByRole('radio', { name: 'Always dark' }).check();
  await saveTheme(page);
  const first = await withContext(browser, { colorScheme: 'light' });
  const second = await withContext(browser, { colorScheme: 'light' });
  try {
    const visitor = await first.newPage();
    await visitor.goto('/');
    expect(await visitor.locator('html').getAttribute('data-theme')).toBe('dark');
    await expectVars(visitor, DARK);
    await themeButton(visitor).click();
    await expect(visitor.getByRole('menuitemradio', { name: 'Dark', exact: true })).toHaveAttribute('aria-checked', 'true');
    await visitor.getByRole('menuitemradio', { name: 'Light', exact: true }).click();
    await expect.poll(() => cssVar(visitor, '--background')).toBe('#ffffff');
    await visitor.reload();
    expect(await visitor.locator('html').getAttribute('data-theme')).toBe('light');
    await expectVars(visitor, LIGHT);
    const other = await second.newPage();
    await other.goto('/');
    expect(await other.locator('html').getAttribute('data-theme')).toBe('dark');
    await expectVars(other, DARK);
    await themeButton(other).click();
    await expect(other.getByRole('menuitemradio', { name: 'Dark', exact: true })).toHaveAttribute('aria-checked', 'true');
  } finally {
    await first.close();
    await second.close();
  }
});

test('029 AC 9: a tampered theme cookie renders as System and is not echoed', async ({ browser }) => {
  for (const value of ['purple', '"><script>']) {
    const context = await withContext(browser, { colorScheme: 'light', cookie: value });
    const page = await context.newPage();
    try {
      const response = await page.goto('/');
      const html = (await response?.text()) ?? '';
      expect(html).not.toMatch(/data-theme=/);
      expect(html).not.toContain(value);
      await themeButton(page).click();
      await expect(page.getByRole('menuitemradio', { name: 'System default', exact: true })).toHaveAttribute('aria-checked', 'true');
      await page.getByRole('menuitemradio', { name: 'Dark', exact: true }).click();
      await expect.poll(() => page.evaluate(() => document.cookie)).toContain('portal-theme=dark');
      expect(await page.evaluate(() => document.cookie)).not.toContain(value);
      expect(await page.locator('html').getAttribute('data-theme')).toBe('dark');
    } finally {
      await context.close();
    }
  }
});

test('029 failure paths: invalid colours, a repeated save, a missing session and a missing permission', async ({
  page,
  playwright,
  baseURL,
}) => {
  const request = page.context().request;
  await signIn(request);
  await openTheme(page);
  await setHex(page, 'theme-color-light-mGet', 'blue');
  await expect(page.getByText('Enter a six-digit hex colour, like #1d4ed8.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save theme', exact: true })).toBeDisabled();
  const current = await readBody(await request.get('/api/v1/admin/theme'));
  expect(current.status).toBe(200);
  const values = (current.body as { values: { colors: { light: Record<string, string> } } }).values;
  values.colors.light.mGet = 'blue';
  const badColour = await readBody(await request.put('/api/v1/admin/theme', { data: { values } }));
  expect(badColour.status, badColour.text).toBe(400);
  expect(badColour.headers['content-type']).toContain('application/problem+json');
  expect(badColour.body).toMatchObject({
    type: '/problems/validation',
    errors: [expect.objectContaining({ pointer: '/values/colors/light/mGet' })],
  });
  const again = (await readBody(await request.get('/api/v1/admin/theme'))).body as {
    values: { colors: { light: Record<string, string> } };
  };
  again.values.colors.light.hoverShadow = '#112233';
  const badShadow = await readBody(await request.put('/api/v1/admin/theme', { data: { values: again.values } }));
  expect(badShadow.status, badShadow.text).toBe(400);
  expect((badShadow.body as { errors: { pointer: string }[] }).errors[0]?.pointer).toBe(
    '/values/colors/light/hoverShadow',
  );
  const clean = (await readBody(await request.get('/api/v1/admin/theme'))).body as { values: unknown };
  const first = await readBody(await request.put('/api/v1/admin/theme', { data: { values: clean.values } }));
  expect(first.status, first.text).toBe(200);
  const saved = first.body as { etag: string; values: unknown };
  const second = await readBody(await request.put('/api/v1/admin/theme', { data: { values: saved.values } }));
  expect(second.status, second.text).toBe(200);
  expect((second.body as { etag: string }).etag).toBe(saved.etag);
  await request.post('/api/auth/sign-out');
  const ended = await readBody(await request.put('/api/v1/admin/theme', { data: { values: clean.values } }));
  expect(ended.status, ended.text).toBe(401);
  expect((ended.body as { type: string }).type).toBe('/problems/unauthenticated');
  const anonymous = await playwright.request.newContext({
    baseURL,
    extraHTTPHeaders: { origin: baseURL ?? origin },
  });
  const developer = await playwright.request.newContext({
    baseURL,
    extraHTTPHeaders: { origin: baseURL ?? origin },
  });
  try {
    const refused = await anonymous.put('/api/v1/admin/theme', { data: { values: clean.values } });
    expect(refused.status()).toBe(401);
    expect((await refused.json()).type).toBe('/problems/unauthenticated');
    const email = `theme-029-${crypto.randomUUID()}@example.com`;
    expect(
      (await developer.post('/api/auth/sign-up/email', {
        data: { name: 'Theme Failure', email, password: 'QA-password-123' },
      })).status(),
    ).toBe(200);
    const forbidden = await readBody(await developer.put('/api/v1/admin/theme', { data: { values: clean.values } }));
    expect(forbidden.status, forbidden.text).toBe(403);
    expect((forbidden.body as { type: string }).type).toBe('/problems/forbidden');
  } finally {
    await anonymous.dispose();
    await developer.dispose();
  }
  await page.goto('/');
  await expect.poll(() => cssVar(page, '--m-get')).toBe('#047857');
});

test('029 AC 10: home, an API page and My apps match the visual baselines in light and dark', async ({ browser }) => {
  test.skip(process.platform !== 'linux', 'Visual baselines are committed from the Linux CI image');
  const developer = await developerState(browser);
  const shots: { name: string; path: string; scheme: 'light' | 'dark'; signedIn?: boolean; ready: 'apis' | 'reference' | 'apps' }[] = [
    { name: 'home-light.png', path: '/', scheme: 'light', ready: 'apis' },
    { name: 'home-dark.png', path: '/', scheme: 'dark', ready: 'apis' },
    { name: 'api-light.png', path: '/apis/sample', scheme: 'light', ready: 'reference' },
    { name: 'api-dark.png', path: '/apis/sample', scheme: 'dark', ready: 'reference' },
    { name: 'my-apps-light.png', path: '/dashboard', scheme: 'light', signedIn: true, ready: 'apps' },
    { name: 'my-apps-dark.png', path: '/dashboard', scheme: 'dark', signedIn: true, ready: 'apps' },
  ];
  for (const shot of shots) {
    const context = await withContext(browser, {
      colorScheme: shot.scheme,
      cookie: shot.scheme,
      storageState: shot.signedIn ? developer : undefined,
    });
    const page = await context.newPage();
    try {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(shot.path);
      if (shot.ready === 'apis')
        await expect(page.getByRole('heading', { name: 'APIs', exact: true, level: 1 })).toBeVisible();
      if (shot.ready === 'reference')
        await expect(page.getByRole('button', { name: /Test Request/ }).first()).toBeVisible();
      if (shot.ready === 'apps')
        await expect(page.getByRole('heading', { name: 'My apps', exact: true })).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      // The gateway port and the signed-in address differ by install and by run.
      // Rewrite them to one value so the Linux baselines match CI's localhost:8000.
      await page.evaluate(() => {
        const email = 'theme-029-00000000-0000-4000-8000-000000000000@example.com';
        const visit = (root: Node) => {
          const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          let node = walker.nextNode();
          while (node) {
            const text = node.textContent ?? '';
            const next = text
              .replace(/localhost:\d+/g, 'localhost:8000')
              .replace(/theme-029-[0-9a-f-]+@example\.com/g, email);
            if (next !== text) node.textContent = next;
            node = walker.nextNode();
          }
          const elements = root instanceof Document || root instanceof ShadowRoot || root instanceof Element
            ? root.querySelectorAll('*')
            : [];
          elements.forEach((element) => {
            if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
              element.value = element.value.replace(/localhost:\d+/g, 'localhost:8000');
            }
            if (element.shadowRoot) visit(element.shadowRoot);
          });
        };
        visit(document);
      });
      await expect(page).toHaveScreenshot(shot.name, { animations: 'disabled', caret: 'hide' });
    } finally {
      await context.close();
    }
  }
});

async function keyboardTheme(page: Page, checked: string) {
  const button = themeButton(page);
  await button.focus();
  await page.keyboard.press('Enter');
  const menu = page.getByRole('menu', { name: 'Theme' });
  await expect(menu).toBeVisible();
  await expect(page.getByRole('menuitemradio', { name: checked, exact: true })).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('ArrowDown');
  if (checked === 'System default')
    await expect(page.getByRole('menuitemradio', { name: 'Light', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(button).toBeFocused();
  await page.keyboard.press('Space');
  await expect(menu).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(button).toBeFocused();
}

async function watchFirstBackground(context: BrowserContext) {
  await context.addInitScript(() => {
    const host = window as Window & { __firstBg?: string };
    const tick = () => {
      if (host.__firstBg) return;
      if (document.body) {
        const background = getComputedStyle(document.body).backgroundColor;
        if (background && background !== 'rgba(0, 0, 0, 0)') host.__firstBg = background;
      }
      if (!host.__firstBg) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

async function firstBackground(browser: Browser, cookie: string, colorScheme: 'light' | 'dark') {
  const context = await withContext(browser, { cookie, colorScheme });
  await watchFirstBackground(context);
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'APIs', exact: true, level: 1 })).toBeVisible();
  const first = await page.evaluate(() => (window as Window & { __firstBg?: string }).__firstBg);
  return { context, page, first };
}
