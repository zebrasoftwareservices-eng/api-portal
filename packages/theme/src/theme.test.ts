// SPDX-License-Identifier: Apache-2.0
import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import {
  COLOR_KEYS,
  CONTRAST_PAIRS,
  DEFAULT_THEME,
  EXTRA_COLOR_KEYS,
  type ThemeColorKey,
  type ThemeColors,
  type ThemeValues,
} from './index.js';
import { contrastRatio } from './contrast.js';
import { renderThemeCss } from './css.js';
import { sha256Hex, themeEtag } from './hash.js';
import { hasCssImport, parseAsset, parseThemeWrite, validateTheme, withDefaults } from './validate.js';

const DESIGN_LIGHT: ThemeColors = {
  background: '#ffffff',
  foreground: '#0a0a0a',
  muted: '#f5f5f5',
  mutedForeground: '#525252',
  primary: '#4f46e5',
  primaryForeground: '#ffffff',
  accent: '#eef2ff',
  accentForeground: '#3730a3',
  border: '#e5e5e5',
  codeBg: '#0a0a0a',
  codeFg: '#e5e5e5',
  codeMuted: '#a3a3a3',
  codeBorder: '#262626',
  proposal: '#b45309',
  proposalFg: '#ffffff',
  mGet: '#047857',
  mGetBg: '#ecfdf5',
  mPost: '#4338ca',
  mPostBg: '#eef2ff',
  mPatch: '#a16207',
  mPatchBg: '#fefce8',
  mDelete: '#b91c1c',
  mDeleteBg: '#fef2f2',
  hoverShadow: '#0a0a0a0f',
};

const DESIGN_DARK: ThemeColors = {
  background: '#0a0a0a',
  foreground: '#fafafa',
  muted: '#171717',
  mutedForeground: '#a3a3a3',
  primary: '#818cf8',
  primaryForeground: '#0a0a0a',
  accent: '#1e1b4b',
  accentForeground: '#c7d2fe',
  border: '#262626',
  codeBg: '#050505',
  codeFg: '#e5e5e5',
  codeMuted: '#a3a3a3',
  codeBorder: '#262626',
  proposal: '#fbbf24',
  proposalFg: '#0a0a0a',
  mGet: '#6ee7b7',
  mGetBg: '#022c22',
  mPost: '#a5b4fc',
  mPostBg: '#1e1b4b',
  mPatch: '#fde047',
  mPatchBg: '#2a2205',
  mDelete: '#fca5a5',
  mDeleteBg: '#3b0a0a',
  hoverShadow: '#00000080',
};

const CSS_TOKEN: Record<string, ThemeColorKey> = {
  '--background': 'background',
  '--foreground': 'foreground',
  '--muted': 'muted',
  '--muted-foreground': 'mutedForeground',
  '--primary': 'primary',
  '--primary-foreground': 'primaryForeground',
  '--accent': 'accent',
  '--accent-foreground': 'accentForeground',
  '--border': 'border',
  '--code-bg': 'codeBg',
  '--code-fg': 'codeFg',
  '--code-muted': 'codeMuted',
  '--code-border': 'codeBorder',
  '--proposal': 'proposal',
  '--proposal-fg': 'proposalFg',
  '--m-get': 'mGet',
  '--m-get-bg': 'mGetBg',
  '--m-post': 'mPost',
  '--m-post-bg': 'mPostBg',
  '--m-patch': 'mPatch',
  '--m-patch-bg': 'mPatchBg',
  '--m-delete': 'mDelete',
  '--m-delete-bg': 'mDeleteBg',
  '--hover-shadow': 'hoverShadow',
};

/** Spec 013 palette, kept so a stored row can be built without the new keys. */
const LEGACY_LIGHT: Record<string, string> = {
  background: '#ffffff',
  foreground: '#0f172a',
  muted: '#f1f5f9',
  mutedForeground: '#475569',
  primary: '#1d4ed8',
  primaryForeground: '#ffffff',
  accent: '#eff6ff',
  accentForeground: '#1e3a8a',
  border: '#e2e8f0',
};

function blockAfter(css: string, needle: string) {
  const at = css.indexOf(needle);
  if (at < 0) return null;
  const open = css.indexOf('{', at);
  if (open < 0) return null;
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth += 1;
    else if (css[i] === '}') {
      depth -= 1;
      if (depth === 0) return css.slice(open + 1, i);
    }
  }
  return null;
}

function declarations(block: string) {
  const found = new Map<string, string>();
  for (const match of block.matchAll(/(--[A-Za-z0-9-]+)\s*:\s*([^;]+);/g))
    found.set(match[1]!, match[2]!.trim());
  return found;
}

function mergeDecls(base: Map<string, string>, over: Map<string, string>) {
  const merged = new Map(base);
  for (const [key, value] of over) merged.set(key, value);
  return merged;
}

function resolveDecl(map: Map<string, string>, name: string, seen = new Set<string>()): string | null {
  const raw = map.get(name)?.trim().toLowerCase();
  if (!raw || seen.has(name)) return null;
  const nested = /^var\(\s*(--[a-z0-9-]+)\s*\)$/.exec(raw);
  if (!nested?.[1]) return raw;
  seen.add(name);
  return resolveDecl(map, nested[1], seen);
}

function expectPalette(found: Map<string, string>, palette: ThemeColors, selector: string) {
  for (const [token, key] of Object.entries(CSS_TOKEN)) {
    const value = found.get(token)?.toLowerCase();
    const expected =
      key === 'hoverShadow' ? `0 4px 14px ${palette.hoverShadow}` : palette[key];
    expect(value, `${selector} ${token}`).toBe(expected);
  }
}

function legacyTheme(): ThemeValues {
  const values = structuredClone(DEFAULT_THEME);
  values.colors.light = { ...DEFAULT_THEME.colors.light, ...LEGACY_LIGHT };
  values.font = 'system';
  values.radius = 8;
  for (const mode of ['light', 'dark'] as const)
    for (const key of EXTRA_COLOR_KEYS) delete values.colors[mode][key];
  return values;
}

function b64(bytes: Uint8Array) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function svg(body = '') {
  return b64(
    new TextEncoder().encode(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1">${body}</svg>`,
    ),
  );
}

const PNG = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);

describe('defaults', () => {
  it('ships the spec 029 palette and matches styles.css once that sheet adopts it', async () => {
    expect(DEFAULT_THEME.colors.light).toEqual(DESIGN_LIGHT);
    expect(DEFAULT_THEME.colors.dark).toEqual(DESIGN_DARK);
    expect(DEFAULT_THEME.font).toBe('inter');
    expect(DEFAULT_THEME.radius).toBe(6);
    expect(DEFAULT_THEME.defaultMode).toBe('system');
    expect(DEFAULT_THEME.customCss).toBe('');
    expect(DEFAULT_THEME.colors.light.proposal).toBe('#b45309');
    const css = (await readFile(
      new URL('../../ui/src/styles.css', import.meta.url),
      'utf8',
    )).replaceAll("'", '"');
    const rootMatch = /^:root\s*\{/m.exec(css);
    expect(rootMatch).not.toBeNull();
    const light = declarations(blockAfter(css.slice(rootMatch!.index), ':root')!);
    // packages/ui still owns the stylesheet. Until its primary is the spec 029
    // indigo, this stays the spec 013 sheet. After that, every token must match.
    const adopted = light.get('--primary')?.toLowerCase() === DESIGN_LIGHT.primary;
    if (!adopted) {
      expect(light.get('--primary')?.toLowerCase()).toBe('#1d4ed8');
      expect(light.get('--radius')).toBe('8px');
      return;
    }
    expectPalette(light, DEFAULT_THEME.colors.light, ':root');
    expect(light.get('--radius')).toBe(`${DEFAULT_THEME.radius}px`);
    for (const selector of [':root:not([data-theme="light"])', ':root[data-theme="dark"]']) {
      const block = blockAfter(css, selector);
      expect(block, selector).not.toBeNull();
      expectPalette(declarations(block!), DEFAULT_THEME.colors.dark, selector);
    }
  });

  it('passes AA for every contrast pair in both palettes', () => {
    for (const palette of [DEFAULT_THEME.colors.light, DEFAULT_THEME.colors.dark])
      for (const [text, surface] of CONTRAST_PAIRS)
        expect(contrastRatio(palette[text], palette[surface]), `${text} on ${surface}`).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 5);
    expect(CONTRAST_PAIRS).toEqual([
      ['foreground', 'background'],
      ['mutedForeground', 'background'],
      ['mutedForeground', 'muted'],
      ['primary', 'background'],
      ['primaryForeground', 'primary'],
      ['accentForeground', 'accent'],
      ['codeFg', 'codeBg'],
      ['codeMuted', 'codeBg'],
      ['proposalFg', 'proposal'],
      ['mGet', 'mGetBg'],
      ['mPost', 'mPostBg'],
      ['mPatch', 'mPatchBg'],
      ['mDelete', 'mDeleteBg'],
    ]);
  });

  it('keeps every styles.css text pair at 4.5:1 in light and both dark blocks', async () => {
    const css = (await readFile(new URL('../../ui/src/styles.css', import.meta.url), 'utf8')).replaceAll("'", '"');
    const light = declarations(blockAfter(css, ':root {') ?? '');
    const forced = mergeDecls(light, declarations(blockAfter(css, ':root[data-theme="dark"]') ?? ''));
    const system = mergeDecls(light, declarations(blockAfter(css, ':root:not([data-theme="light"])') ?? ''));
    const pairs = [
      ['--foreground', '--background'],
      ['--card-foreground', '--card'],
      ['--popover-foreground', '--popover'],
      ['--muted-foreground', '--background'],
      ['--muted-foreground', '--muted'],
      ['--muted-foreground', '--card'],
      ['--primary', '--background'],
      ['--primary', '--card'],
      ['--primary', '--accent'],
      ['--primary-foreground', '--primary'],
      ['--secondary-foreground', '--secondary'],
      ['--accent-foreground', '--accent'],
      ['--destructive', '--background'],
      ['--destructive-foreground', '--destructive'],
      ['--destructive', '--portal-destructive-subtle'],
      ['--portal-success', '--background'],
      ['--portal-success', '--portal-success-subtle'],
      ['--portal-warning', '--background'],
      ['--portal-warning', '--portal-warning-subtle'],
      ['--code-fg', '--code-bg'],
      ['--code-muted', '--code-bg'],
      ['--proposal-fg', '--proposal'],
      ['--m-get', '--m-get-bg'],
      ['--m-post', '--m-post-bg'],
      ['--m-patch', '--m-patch-bg'],
      ['--m-delete', '--m-delete-bg'],
    ] as const;
    for (const [label, block] of [
      ['light', light],
      ['dark', forced],
      ['system-dark', system],
    ] as const)
      for (const [text, surface] of pairs) {
        const left = resolveDecl(block, text);
        const right = resolveDecl(block, surface);
        expect(left, `${label} ${text}`).toMatch(/^#[0-9a-f]{6}$/);
        expect(right, `${label} ${surface}`).toMatch(/^#[0-9a-f]{6}$/);
        expect(contrastRatio(left!, right!), `${label} ${text} on ${surface}`).toBeGreaterThanOrEqual(4.5);
      }
  });
});

describe('renderThemeCss', () => {
  it('writes light tokens, the system dark query and the dark attribute', () => {
    const css = renderThemeCss(DEFAULT_THEME);
    expect(css).toContain(':root {');
    expect(css).toContain('--primary: #4f46e5;');
    expect(css).toContain('--radius: 6px;');
    expect(css).toContain("'Inter Variable'");
    expect(css).toContain('--portal-font-sans:');
    expect(css).toContain('@media (prefers-color-scheme: dark)');
    expect(css).toContain(':root:not([data-theme=light])');
    expect(css).toContain(':root[data-theme=dark]');
    expect(css).toContain('--primary: #818cf8;');
    expect(css).toContain('--hover-shadow: 0 4px 14px #0a0a0a0f;');
    expect(css).toContain('--hover-shadow: 0 4px 14px #00000080;');
    expect(css).toContain('--m-get: #047857;');
    expect(css).toContain('--m-get-bg: #022c22;');
    expect(css).not.toContain('custom-marker');
  });

  it('keeps the color-scheme query for every site mode', () => {
    for (const defaultMode of ['system', 'light', 'dark'] as const) {
      const css = renderThemeCss({ ...DEFAULT_THEME, defaultMode });
      expect(css, defaultMode).toContain('@media (prefers-color-scheme: dark)');
      expect(css, defaultMode).toContain(':root:not([data-theme=light])');
      expect(css, defaultMode).toContain(':root[data-theme=dark]');
      expect(css, defaultMode).toContain('--primary: #4f46e5;');
    }
  });

  it('uses the self-hosted family and leaves custom CSS out', () => {
    const css = renderThemeCss({
      ...DEFAULT_THEME,
      font: 'inter',
      customCss: 'body{display:none} custom-marker',
    });
    expect(css).toContain("'Inter Variable'");
    expect(css).not.toContain('custom-marker');
    expect(css).not.toContain('display:none');
  });
});

describe('validateTheme', () => {
  it('accepts the default and names bad fields', () => {
    expect(validateTheme(DEFAULT_THEME)).toEqual([]);
    const bad = structuredClone(DEFAULT_THEME);
    bad.colors.dark.primary = 'blue';
    bad.font = 'comic-sans' as typeof bad.font;
    bad.radius = 25;
    bad.defaultMode = 'sepia' as typeof bad.defaultMode;
    bad.customCss = '@IMPORT url("https://evil.example/x.css");';
    const pointers = validateTheme(bad).map((error) => error.pointer);
    expect(pointers).toContain('/values/colors/dark/primary');
    expect(pointers).toContain('/values/font');
    expect(pointers).toContain('/values/radius');
    expect(pointers).toContain('/values/defaultMode');
    expect(pointers).toContain('/values/customCss');
    expect(validateTheme(bad).find((error) => error.pointer === '/values/customCss')?.message).toBe(
      "Custom CSS can't use @import",
    );
  });

  it('allows @import inside a comment and rejects it outside', () => {
    const commented = structuredClone(DEFAULT_THEME);
    commented.customCss = '/* @import "https://evil.example/x.css"; */\nbody { color: red; }';
    expect(hasCssImport(commented.customCss)).toBe(false);
    expect(validateTheme(commented)).toEqual([]);
    const imported = structuredClone(DEFAULT_THEME);
    imported.customCss = 'body { background: url(https://example.com/a.png); }\n@import "x.css";';
    expect(validateTheme(imported).map((error) => error.pointer)).toContain('/values/customCss');
  });

  it('rejects custom CSS over 64 KB', () => {
    const huge = structuredClone(DEFAULT_THEME);
    huge.customCss = 'a'.repeat(65_537);
    expect(validateTheme(huge)[0]?.pointer).toBe('/values/customCss');
  });
});

describe('themeEtag', () => {
  it('is a stable 16-character hash of the values and asset hashes', async () => {
    expect(await sha256Hex('')).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
    const first = await themeEtag(DEFAULT_THEME, []);
    expect(first).toMatch(/^[0-9a-f]{16}$/);
    expect(await themeEtag(DEFAULT_THEME, [])).toBe(first);
    const recolored = structuredClone(DEFAULT_THEME);
    recolored.colors.light.primary = '#112233';
    expect(await themeEtag(recolored, [])).not.toBe(first);
    const shadow = structuredClone(DEFAULT_THEME);
    shadow.colors.light.hoverShadow = '#11223344';
    expect(await themeEtag(shadow, [])).not.toBe(first);
    const withCss = structuredClone(DEFAULT_THEME);
    withCss.customCss = 'body{}';
    expect(await themeEtag(withCss, [])).not.toBe(first);
    expect(await themeEtag(DEFAULT_THEME, [{ kind: 'logo', sha256: 'abc' }])).not.toBe(first);
    expect(
      await themeEtag(DEFAULT_THEME, [
        { kind: 'favicon', sha256: 'b' },
        { kind: 'logo', sha256: 'a' },
      ]),
    ).toBe(
      await themeEtag(DEFAULT_THEME, [
        { kind: 'logo', sha256: 'a' },
        { kind: 'favicon', sha256: 'b' },
      ]),
    );
  });
});

describe('assets', () => {
  it('accepts a PNG logo, a WebP logo and an ICO favicon', async () => {
    const png = await parseAsset('logo', { contentType: 'image/png', data: b64(PNG) });
    expect(png.errors).toEqual([]);
    expect(png.asset?.byteSize).toBe(PNG.length);
    const webp = new Uint8Array(12);
    webp.set([0x52, 0x49, 0x46, 0x46], 0);
    webp.set([0x57, 0x45, 0x42, 0x50], 8);
    expect((await parseAsset('logo', { contentType: 'image/webp', data: b64(webp) })).errors).toEqual(
      [],
    );
    const ico = Uint8Array.from([0x00, 0x00, 0x01, 0x00, 0x01, 0x00]);
    expect(
      (await parseAsset('favicon', { contentType: 'image/x-icon', data: b64(ico) })).errors,
    ).toEqual([]);
  });

  it('rejects the wrong kind, a mismatched type, a script SVG and an external href', async () => {
    expect(
      (await parseAsset('logo', { contentType: 'image/x-icon', data: b64(Uint8Array.from([0, 0, 1, 0])) }))
        .errors[0],
    ).toMatchObject({ pointer: '/logo/contentType', message: "Logos can't be ICO." });
    expect(
      (await parseAsset('favicon', { contentType: 'image/webp', data: b64(PNG) })).errors[0]?.message,
    ).toBe("Favicons can't be WebP.");
    const mismatch = await parseAsset('logo', { contentType: 'image/webp', data: b64(PNG) });
    expect(mismatch.errors[0]?.pointer).toBe('/logo/data');
    expect(mismatch.errors[0]?.message).toContain("don't match");
    for (const [body, message] of [
      ['<script>alert(1)</script>', '<script'],
      ['<foreignObject></foreignObject>', 'foreignObject'],
      ['', ''],
    ] as const) {
      if (!body) continue;
      const parsed = await parseAsset('logo', {
        contentType: 'image/svg+xml',
        data: svg(body),
      });
      expect(parsed.errors[0]?.message).toContain(message);
    }
    const onload = await parseAsset('logo', {
      contentType: 'image/svg+xml',
      data: b64(new TextEncoder().encode('<svg onload="alert(1)"></svg>')),
    });
    expect(onload.errors[0]?.message).toContain('event handler');
    const javascript = await parseAsset('logo', {
      contentType: 'image/svg+xml',
      data: svg('<a href="javascript:alert(1)">x</a>'),
    });
    expect(javascript.errors.some((error) => error.message.includes('javascript'))).toBe(true);
    const external = await parseAsset('logo', {
      contentType: 'image/svg+xml',
      data: svg('<use href="https://evil.example/a.svg#x"/>'),
    });
    expect(external.errors[0]?.message).toContain('external href');
    const internal = await parseAsset('logo', {
      contentType: 'image/svg+xml',
      data: svg('<use href="#icon"/>'),
    });
    expect(internal.errors).toEqual([]);
    const prolog = await parseAsset('logo', {
      contentType: 'image/svg+xml',
      data: b64(
        new TextEncoder().encode(
          '<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg"></svg>',
        ),
      ),
    });
    expect(prolog.errors).toEqual([]);
  });

  it('reports an oversized logo before decoding and a just-over logo after', async () => {
    const huge = new Uint8Array(600 * 1024);
    huge.set(PNG.subarray(0, 8), 0);
    const early = await parseAsset('logo', { contentType: 'image/png', data: b64(huge) });
    expect(early.errors[0]).toMatchObject({
      pointer: '/logo/data',
      message: 'Logo is 600 KB; the limit is 512 KB',
    });
    const justOver = new Uint8Array(512 * 1024 + 1);
    justOver.set([0x89, 0x50, 0x4e, 0x47], 0);
    const late = await parseAsset('logo', { contentType: 'image/png', data: b64(justOver) });
    expect(late.errors[0]?.message).toBe('Logo is 513 KB; the limit is 512 KB');
  });
});

describe('parseThemeWrite', () => {
  it('keeps an omitted asset and requires both assets on import', async () => {
    const save = await parseThemeWrite({ values: DEFAULT_THEME }, 'save');
    expect(save.errors).toEqual([]);
    expect(save.theme?.logo).toBeUndefined();
    expect(save.theme?.favicon).toBeUndefined();
    const imported = await parseThemeWrite(
      { format: 'portal-theme', version: 1, values: DEFAULT_THEME, logo: null, favicon: null },
      'import',
    );
    expect(imported.errors).toEqual([]);
    expect(imported.theme?.logo).toBeNull();
    const bad = await parseThemeWrite(
      { format: 'other', version: 2, values: DEFAULT_THEME, logo: null, favicon: null },
      'import',
    );
    expect(bad.errors.map((error) => error.pointer)).toEqual(
      expect.arrayContaining(['/format', '/version']),
    );
  });

  it('fills missing spec 029 keys and keeps a stored primary, font and radius', async () => {
    const legacy = legacyTheme();
    const filled = withDefaults(legacy) as ThemeValues;
    expect(validateTheme(filled)).toEqual([]);
    expect(filled.colors.light.primary).toBe('#1d4ed8');
    expect(filled.colors.light.proposal).toBe('#b45309');
    expect(filled.colors.dark.hoverShadow).toBe('#00000080');
    expect(filled.font).toBe('system');
    expect(filled.radius).toBe(8);
    const saved = await parseThemeWrite({ values: legacy }, 'save');
    expect(saved.errors).toEqual([]);
    expect(saved.theme?.values.colors.light.primary).toBe('#1d4ed8');
    expect(saved.theme?.values.colors.light.mGet).toBe(DEFAULT_THEME.colors.light.mGet);
    expect(saved.theme?.values.colors.dark.codeBg).toBe('#050505');
    expect(Object.keys(saved.theme?.values.colors.light ?? {})).toHaveLength(COLOR_KEYS.length);
  });

  it('rejects a bad method colour and a six-digit hover shadow', async () => {
    const bad = structuredClone(DEFAULT_THEME);
    bad.colors.dark.mGet = 'green';
    bad.colors.light.hoverShadow = '#0a0a0a';
    const parsed = await parseThemeWrite({ values: bad }, 'save');
    const pointers = parsed.errors.map((error) => error.pointer);
    expect(pointers).toContain('/values/colors/dark/mGet');
    expect(pointers).toContain('/values/colors/light/hoverShadow');
    expect(parsed.theme).toBeUndefined();
    const shadow = parsed.errors.find((error) => error.pointer === '/values/colors/light/hoverShadow');
    expect(shadow?.message).toBe('Enter an eight-digit hex colour, like #0a0a0a0f.');
  });
});
