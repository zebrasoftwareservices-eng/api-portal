// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_THEME } from '@portal/theme';
import {
  PORTAL_FRAME_HEADERS,
  assetProblem,
  contrastWarnings,
  customCssProblem,
  fieldTarget,
  normalizeHex,
  normalizePublicTheme,
  portalAssetUrl,
  previewThemeCss,
  renderThemeCss,
  shadowFrom,
  shadowParts,
  withPaletteValues,
} from './theme';

const CSS_VARS: Record<string, string> = {
  background: '--background',
  foreground: '--foreground',
  muted: '--muted',
  mutedForeground: '--muted-foreground',
  primary: '--primary',
  primaryForeground: '--primary-foreground',
  accent: '--accent',
  accentForeground: '--accent-foreground',
  border: '--border',
};

function block(css: string, start: string) {
  const at = css.indexOf(start);
  expect(at).toBeGreaterThan(-1);
  return css.slice(at, css.indexOf('}', at));
}

describe('theme helpers', () => {
  it('matches the dark default tokens in styles.css, including the media query', () => {
    const css = readFileSync(join(process.cwd(), '../../packages/ui/src/styles.css'), 'utf8');
    const root = css.slice(0, css.indexOf(":root[data-theme='dark']"));
    expect(root).toContain('--card: var(--background)');
    expect(root).toContain('--ring: var(--primary)');
    expect(root).toContain('--primary: #4f46e5');
    expect(root).toContain('--radius: 6px');
    expect(root).toContain('--code-bg: #0a0a0a');
    expect(root).toContain('--hover-shadow: 0 4px 14px #0a0a0a0f');
    for (const section of [":root[data-theme='dark']", ":root:not([data-theme='light'])"]) {
      const body = block(css, section);
      expect(body).toContain('--background: #0a0a0a');
      expect(body).toContain('--foreground: #fafafa');
      expect(body).toContain('--card: #0f0f0f');
      expect(body).toContain('--primary: #818cf8');
      expect(body).toContain('--code-bg: #050505');
      expect(body).toContain('--code-fg: #e5e5e5');
      expect(body).toContain('--code-muted: #a3a3a3');
      expect(body).toContain('--code-border: #262626');
      expect(body).toContain('--hover-shadow: 0 4px 14px #00000080');
      for (const [key, value] of Object.entries(DEFAULT_THEME.colors.dark)) {
        const token = CSS_VARS[key];
        if (!token) continue;
        expect(body).toContain(`${token}: ${value}`);
      }
    }
  });

  it('renders light tokens on :root and dark tokens for system and data-theme', () => {
    const system = renderThemeCss(DEFAULT_THEME);
    expect(system).toContain('--background: #ffffff');
    expect(system).toContain('--background: #0a0a0a');
    expect(system).toContain('@media (prefers-color-scheme: dark)');
    expect(system).toContain(':root[data-theme=dark]');
    expect(system).toContain(`--radius: ${DEFAULT_THEME.radius}px`);
    const light = renderThemeCss({ ...DEFAULT_THEME, defaultMode: 'light' });
    expect(light).toContain('@media (prefers-color-scheme: dark)');
    expect(light).toContain(':root[data-theme=dark]');
  });

  it('warns below 4.5:1 and ignores @import hidden in a comment', () => {
    const warnings = contrastWarnings({ ...DEFAULT_THEME.colors.light, foreground: '#ffffff' });
    expect(warnings.some((warning) => warning.text === 'foreground' && warning.surface === 'background')).toBe(true);
    expect(contrastWarnings(DEFAULT_THEME.colors.dark)).toEqual([]);
    expect(customCssProblem('/* @import "x"; */ body { color: red; }')).toBeNull();
    expect(customCssProblem('@import "https://example.com/a.css";')).toMatch(/@import/);
    expect(customCssProblem('a'.repeat(65537))).toMatch(/65,536/);
  });

  it('normalises hex, asset urls and problem pointers', () => {
    expect(normalizeHex('#ABC')).toBe('#aabbcc');
    expect(normalizeHex('zz')).toBeNull();
    expect(portalAssetUrl('/v1/theme/assets/logo')).toBe('/api/v1/theme/assets/logo');
    expect(portalAssetUrl('/api/v1/theme.css')).toBe('/api/v1/theme.css');
    expect(normalizePublicTheme({ stylesheetUrl: '/v1/theme.css?v=1', font: 'inter', defaultMode: 'dark' }).stylesheetUrl).toBe(
      '/api/v1/theme.css?v=1',
    );
    expect(fieldTarget('/values/colors/dark/primary')).toEqual({
      id: 'theme-color-dark-primary',
      mode: 'dark',
    });
    expect(fieldTarget('/values/colors/dark/hoverShadow')).toEqual({
      id: 'theme-color-dark-hoverShadow',
      mode: 'dark',
    });
    expect(shadowParts('#0a0a0a0f')).toEqual({ color: '#0a0a0a', opacity: 6 });
    expect(shadowParts('#00000080')).toEqual({ color: '#000000', opacity: 50 });
    expect(shadowFrom('#0a0a0a', 6)).toBe('#0a0a0a0f');
    const legacy = structuredClone(DEFAULT_THEME);
    delete (legacy.colors.light as { codeBg?: string }).codeBg;
    expect(withPaletteValues(legacy).colors.light.codeBg).toBe('#0a0a0a');
    expect(previewThemeCss({ ...DEFAULT_THEME, customCss: '/* custom-marker */' })).toContain('/* custom-marker */');
    expect(fieldTarget('/logo/data')?.id).toBe('theme-logo');
    expect(fieldTarget('/nope')).toBeNull();
  });

  it('rejects a logo that is too large or the wrong type', () => {
    const png = new File([new Uint8Array(8)], 'logo.png', { type: 'image/png' });
    expect(assetProblem('logo', png)).toBeNull();
    const gif = new File([new Uint8Array(8)], 'logo.gif', { type: 'image/gif' });
    expect(assetProblem('logo', gif)).toMatch(/PNG, SVG or WebP/);
    const big = new File([new Uint8Array(513 * 1024)], 'logo.png', { type: 'image/png' });
    expect(assetProblem('logo', big)).toMatch(/512 KB/);
  });

  it('allows same-origin framing only', () => {
    expect(PORTAL_FRAME_HEADERS).toEqual([
      { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
      { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
    ]);
    const config = readFileSync(join(process.cwd(), 'next.config.ts'), 'utf8');
    expect(config).toContain('PORTAL_FRAME_HEADERS');
    const layout = readFileSync(join(process.cwd(), 'app/layout.tsx'), 'utf8');
    expect(layout).toContain('@fontsource-variable/inter/wght.css');
    expect(layout).toContain('@fontsource/atkinson-hyperlegible/latin-700.css');
    expect(layout).toContain('THEME_HEAD_SCRIPT');
    expect(layout).toContain('resolveThemeChoice');
    expect(layout).toContain('data-theme={dataTheme}');
  });

  it('points the component lint rule at portal components and package ui', () => {
    const portal = readFileSync(join(process.cwd(), 'eslint.config.mjs'), 'utf8');
    const ui = readFileSync(join(process.cwd(), '../../packages/ui/eslint.config.mjs'), 'utf8');
    const rule = readFileSync(join(process.cwd(), '../../packages/ui/eslint-tokens.mjs'), 'utf8');
    expect(portal).toContain("files: ['components/**/*.{ts,tsx}']");
    expect(portal).toContain('tokenLiteralRestrictions');
    expect(ui).toContain('tokenLiteralRestrictions');
    expect(ui).toContain("'src/styles.css'");
    expect(rule).toContain('Use a colour design token instead of a hex colour.');
    expect(rule).toContain('Use the radius token instead of a px radius.');
    expect(rule).toContain('Use a font token instead of a font-family literal.');
  });
});
