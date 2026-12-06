// SPDX-License-Identifier: Apache-2.0
// Portal helpers around @portal/theme. Contrast, default tokens and preview CSS
// come from that package so the editor matches the stylesheet the server serves.
import {
  CUSTOM_CSS_MAX_CHARS,
  DEFAULT_THEME,
  FAVICON_MAX_BYTES,
  FONTS,
  LOGO_MAX_BYTES,
  SYSTEM_FONT_STACK,
  THEME_FONTS,
  contrastRatio,
  hasCssImport,
  renderThemeCss,
  type ThemeColorKey,
  type ThemeColors,
  type ThemeFont,
  type ThemeMode,
  type ThemeValues,
} from '@portal/theme';

export { DEFAULT_THEME, FONTS, contrastRatio, renderThemeCss };
export type { ThemeColors, ThemeFont, ThemeMode, ThemeValues };
export type ColorKey = ThemeColorKey;
export type DefaultMode = ThemeMode;
export type PreviewMode = 'light' | 'dark';
export const SYSTEM_STACK = SYSTEM_FONT_STACK;
export const CSS_LIMIT = CUSTOM_CSS_MAX_CHARS;
export const LOGO_LIMIT = LOGO_MAX_BYTES;
export const FAVICON_LIMIT = FAVICON_MAX_BYTES;
export const IMPORT_LIMIT = 2 * 1024 * 1024;
export const FONT_IDS = THEME_FONTS;
export const FONT_LABELS: Record<ThemeFont, string> = {
  system: 'System default',
  inter: 'Inter',
  'ibm-plex-sans': 'IBM Plex Sans',
  'source-sans-3': 'Source Sans 3',
  'noto-sans': 'Noto Sans',
  'atkinson-hyperlegible': 'Atkinson Hyperlegible',
};
export type PublicTheme = {
  isDefault: boolean;
  etag: string;
  defaultMode: DefaultMode;
  font: ThemeFont;
  stylesheetUrl: string;
  customCssUrl: string | null;
  logoUrl: string | null;
  faviconUrl: string | null;
};
export type ThemeAssetInfo = {
  contentType: string;
  byteSize: number;
  url: string;
};
export type ThemeSettings = {
  isDefault: boolean;
  etag: string;
  values: ThemeValues;
  defaults: ThemeValues;
  logo: ThemeAssetInfo | null;
  favicon: ThemeAssetInfo | null;
  updatedAt: string | null;
};
export const DEFAULT_PUBLIC_THEME: PublicTheme = {
  isDefault: true,
  etag: 'default',
  defaultMode: 'system',
  font: 'system',
  stylesheetUrl: '/api/v1/theme.css?v=default',
  customCssUrl: null,
  logoUrl: null,
  faviconUrl: null,
};
export const COLOR_FIELDS: { key: ColorKey; label: string; hint: string }[] = [
  { key: 'background', label: 'Background', hint: 'Page background · --background' },
  { key: 'foreground', label: 'Text', hint: 'Body text and headings · --foreground' },
  { key: 'muted', label: 'Muted background', hint: 'Code blocks, table headers · --muted' },
  { key: 'mutedForeground', label: 'Muted text', hint: 'Hints and metadata · --muted-foreground' },
  { key: 'primary', label: 'Primary', hint: 'Buttons, links, focus ring · --primary' },
  { key: 'primaryForeground', label: 'Text on primary', hint: 'Button labels · --primary-foreground' },
  { key: 'accent', label: 'Accent', hint: 'Hover and selected rows · --accent' },
  { key: 'accentForeground', label: 'Text on accent', hint: 'Text on hover rows · --accent-foreground' },
  { key: 'border', label: 'Border', hint: 'Dividers and card edges · --border' },
];

/** Spec 029 keys. Optional on write; filled from these defaults when a saved theme omits them. */
export const EXTRA_COLOR_KEYS = [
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
export type ExtraColorKey = (typeof EXTRA_COLOR_KEYS)[number];
export type Palette = ThemeColors & Record<ExtraColorKey, string>;

const EXTRA_LIGHT: Record<ExtraColorKey, string> = {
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
const EXTRA_DARK: Record<ExtraColorKey, string> = {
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
export const EXTRA_DEFAULTS = { light: EXTRA_LIGHT, dark: EXTRA_DARK } as const;

const EXTRA_CSS: Record<Exclude<ExtraColorKey, 'hoverShadow'>, string> = {
  codeBg: '--code-bg',
  codeFg: '--code-fg',
  codeMuted: '--code-muted',
  codeBorder: '--code-border',
  proposal: '--proposal',
  proposalFg: '--proposal-fg',
  mGet: '--m-get',
  mGetBg: '--m-get-bg',
  mPost: '--m-post',
  mPostBg: '--m-post-bg',
  mPatch: '--m-patch',
  mPatchBg: '--m-patch-bg',
  mDelete: '--m-delete',
  mDeleteBg: '--m-delete-bg',
};

export const CODE_FIELDS: { key: ExtraColorKey; label: string; hint: string }[] = [
  { key: 'codeBg', label: 'Code background', hint: 'Code samples, requests and responses.' },
  { key: 'codeFg', label: 'Code text', hint: 'Needs 4.5:1 on Code background.' },
  { key: 'codeMuted', label: 'Code secondary', hint: 'Comments, line numbers and panel labels. Needs 4.5:1 on Code background.' },
  { key: 'codeBorder', label: 'Code border', hint: 'Decorative; no contrast needed.' },
];

export const METHOD_ROWS: {
  method: string;
  token: string;
  textKey: ExtraColorKey;
  fillKey: ExtraColorKey;
  textLabel: string;
  fillLabel: string;
  textHint: string;
  fillHint: string;
}[] = [
  {
    method: 'GET',
    token: 'get',
    textKey: 'mGet',
    fillKey: 'mGetBg',
    textLabel: 'GET text',
    fillLabel: 'GET fill',
    textHint: 'Needs 4.5:1 on GET fill.',
    fillHint: 'Also used for HEAD and OPTIONS.',
  },
  {
    method: 'POST',
    token: 'post',
    textKey: 'mPost',
    fillKey: 'mPostBg',
    textLabel: 'POST text',
    fillLabel: 'POST fill',
    textHint: 'Needs 4.5:1 on POST fill.',
    fillHint: '—',
  },
  {
    method: 'PATCH',
    token: 'patch',
    textKey: 'mPatch',
    fillKey: 'mPatchBg',
    textLabel: 'PATCH text',
    fillLabel: 'PATCH fill',
    textHint: 'Needs 4.5:1 on PATCH fill.',
    fillHint: 'Also used for PUT.',
  },
  {
    method: 'DELETE',
    token: 'delete',
    textKey: 'mDelete',
    fillKey: 'mDeleteBg',
    textLabel: 'DELETE text',
    fillLabel: 'DELETE fill',
    textHint: 'Needs 4.5:1 on DELETE fill.',
    fillHint: '—',
  },
];

export const PROPOSAL_FIELDS: { key: ExtraColorKey; label: string; hint: string }[] = [
  { key: 'proposal', label: 'Badge fill', hint: 'Marks draft and proposed APIs.' },
  { key: 'proposalFg', label: 'Badge text', hint: 'Needs 4.5:1 on Badge fill.' },
];

const HEX6 = /^#[0-9a-f]{6}$/;
const HEX8 = /^#[0-9a-f]{8}$/;

export function asPalette(colors: object, mode: 'light' | 'dark'): Palette {
  const source = colors as Record<string, unknown>;
  const next: Record<string, string> = { ...EXTRA_DEFAULTS[mode] };
  for (const [key, value] of Object.entries(source)) {
    if (typeof value === 'string' && value) next[key] = value;
  }
  for (const key of EXTRA_COLOR_KEYS) {
    const value = next[key] || '';
    const valid = key === 'hoverShadow' ? HEX8.test(value) : HEX6.test(value);
    if (!valid) next[key] = EXTRA_DEFAULTS[mode][key];
  }
  return next as Palette;
}

export function withPaletteValues(values: ThemeValues): ThemeValues {
  return {
    ...values,
    colors: {
      light: asPalette(values.colors?.light || {}, 'light') as ThemeColors,
      dark: asPalette(values.colors?.dark || {}, 'dark') as ThemeColors,
    },
  };
}

function extraBlock(colors: Palette, indent: string) {
  const lines = EXTRA_COLOR_KEYS.map((key) => {
    const value = colors[key];
    if (key === 'hoverShadow') {
      if (!HEX8.test(value)) return '';
      return `${indent}--hover-shadow: 0 4px 14px ${value};`;
    }
    if (!HEX6.test(value)) return '';
    return `${indent}${EXTRA_CSS[key]}: ${value};`;
  }).filter(Boolean);
  return lines.join('\n');
}

/** Appends spec 029 variables when the theme package CSS does not emit them yet. */
export function previewThemeCss(values: ThemeValues): string {
  const filled = withPaletteValues(values);
  const base = renderThemeCss(filled);
  if (base.includes('--code-bg')) return base + filled.customCss;
  const light = asPalette(filled.colors.light, 'light');
  const dark = asPalette(filled.colors.dark, 'dark');
  const extra = [
    ':root {',
    extraBlock(light, '  '),
    '}',
    '@media (prefers-color-scheme: dark) {',
    '  :root:not([data-theme=light]) {',
    extraBlock(dark, '    '),
    '  }',
    '}',
    ':root[data-theme=dark] {',
    extraBlock(dark, '  '),
    '}',
    '',
  ].join('\n');
  return `${base}\n${extra}${filled.customCss}`;
}

export function shadowParts(value: string): { color: string; opacity: number } | null {
  const normal = value.trim().toLowerCase();
  if (!HEX8.test(normal)) return null;
  const alpha = Number.parseInt(normal.slice(7), 16);
  return { color: normal.slice(0, 7), opacity: Math.round((alpha / 255) * 100) };
}

export function shadowFrom(color: string, opacity: number): string | null {
  const hex = normalizeHex(color);
  if (!hex || !Number.isInteger(opacity) || opacity < 0 || opacity > 100) return null;
  const alpha = Math.round((opacity / 100) * 255);
  return `${hex}${alpha.toString(16).padStart(2, '0')}`;
}

export const CODE_FIELDS_AND_METHODS = [
  ...CODE_FIELDS,
  ...METHOD_ROWS.flatMap((row) => [
    { key: row.textKey, label: row.textLabel, hint: row.textHint },
    { key: row.fillKey, label: row.fillLabel, hint: row.fillHint },
  ]),
  ...PROPOSAL_FIELDS,
  { key: 'hoverShadow' as const, label: 'Shadow colour', hint: 'Shown under API and product cards on hover.' },
];

export const CONTRAST_PAIRS: {
  text: string;
  surface: string;
  textLabel: string;
  surfaceLabel: string;
  under: string;
}[] = [
  { text: 'foreground', surface: 'background', textLabel: 'Text', surfaceLabel: 'Background', under: 'foreground' },
  { text: 'mutedForeground', surface: 'background', textLabel: 'Muted text', surfaceLabel: 'Background', under: 'mutedForeground' },
  { text: 'mutedForeground', surface: 'muted', textLabel: 'Muted text', surfaceLabel: 'Muted background', under: 'mutedForeground' },
  { text: 'primary', surface: 'background', textLabel: 'Primary', surfaceLabel: 'Background', under: 'primary' },
  { text: 'primaryForeground', surface: 'primary', textLabel: 'Text on primary', surfaceLabel: 'Primary', under: 'primaryForeground' },
  { text: 'accentForeground', surface: 'accent', textLabel: 'Text on accent', surfaceLabel: 'Accent', under: 'accentForeground' },
  { text: 'codeFg', surface: 'codeBg', textLabel: 'Code text', surfaceLabel: 'Code background', under: 'codeFg' },
  { text: 'codeMuted', surface: 'codeBg', textLabel: 'Code secondary', surfaceLabel: 'Code background', under: 'codeMuted' },
  { text: 'proposalFg', surface: 'proposal', textLabel: 'Badge text', surfaceLabel: 'Badge fill', under: 'proposalFg' },
  { text: 'mGet', surface: 'mGetBg', textLabel: 'GET text', surfaceLabel: 'GET fill', under: 'mGet' },
  { text: 'mPost', surface: 'mPostBg', textLabel: 'POST text', surfaceLabel: 'POST fill', under: 'mPost' },
  { text: 'mPatch', surface: 'mPatchBg', textLabel: 'PATCH text', surfaceLabel: 'PATCH fill', under: 'mPatch' },
  { text: 'mDelete', surface: 'mDeleteBg', textLabel: 'DELETE text', surfaceLabel: 'DELETE fill', under: 'mDelete' },
];
export function portalAssetUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith('/api/') || url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('/v1/')) return `/api${url}`;
  return url;
}
export function normalizePublicTheme(value: Partial<PublicTheme> | null | undefined): PublicTheme {
  const font = FONT_IDS.includes(value?.font as ThemeFont) ? (value?.font as ThemeFont) : 'system';
  const mode = value?.defaultMode;
  return {
    isDefault: value?.isDefault !== false,
    etag: value?.etag || 'default',
    defaultMode: mode === 'light' || mode === 'dark' || mode === 'system' ? mode : 'system',
    font,
    stylesheetUrl: portalAssetUrl(value?.stylesheetUrl) || DEFAULT_PUBLIC_THEME.stylesheetUrl,
    customCssUrl: portalAssetUrl(value?.customCssUrl),
    logoUrl: portalAssetUrl(value?.logoUrl),
    faviconUrl: portalAssetUrl(value?.faviconUrl),
  };
}
export function formatRatio(ratio: number) {
  return (Math.round(ratio * 10) / 10).toFixed(1);
}
export type ContrastWarning = (typeof CONTRAST_PAIRS)[number] & { ratio: number };
export function contrastWarnings(colors: ThemeColors, mode: 'light' | 'dark' = 'light'): ContrastWarning[] {
  const palette = asPalette(colors, mode);
  return CONTRAST_PAIRS.flatMap((pair) => {
    const ratio = contrastRatio(palette[pair.text as keyof Palette], palette[pair.surface as keyof Palette]);
    return ratio < 4.5 ? [{ ...pair, ratio }] : [];
  });
}
export function normalizeHex(input: string): string | null {
  const body = input.trim().toLowerCase().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/.test(body)) return `#${body[0]}${body[0]}${body[1]}${body[1]}${body[2]}${body[2]}`;
  if (/^[0-9a-f]{6}$/.test(body)) return `#${body}`;
  return null;
}
export function normalizeShadow(input: string): string | null {
  const body = input.trim().toLowerCase().replace(/^#/, '');
  if (/^[0-9a-f]{8}$/.test(body)) return `#${body}`;
  return null;
}
export const HEX_ERROR = 'Enter a six-digit hex colour, like #1d4ed8.';
export const SHADOW_ERROR = 'Enter a colour as #rrggbbaa, for example #0a0a0a0f.';
export const OPACITY_ERROR = 'Opacity must be between 0 and 100.';
/** Native colour inputs need a six-digit value. Kept out of component source so the token lint stays clean. */
export const COLOR_PICKER_FALLBACK = '#000000';
export function customCssProblem(css: string): string | null {
  if (css.length > CSS_LIMIT) {
    return `Custom CSS is ${css.length.toLocaleString('en-US')} characters; the limit is 65,536.`;
  }
  if (hasCssImport(css)) {
    return "Custom CSS can't use @import. Use url() inside @font-face to load a font.";
  }
  return null;
}
export function themeValuesEqual(a: ThemeValues, b: ThemeValues) {
  return JSON.stringify(a) === JSON.stringify(b);
}
export function cloneTheme(values: ThemeValues): ThemeValues {
  return structuredClone(values);
}
const LOGO_TYPES: Record<string, string> = {
  png: 'image/png',
  svg: 'image/svg+xml',
  webp: 'image/webp',
};
const FAVICON_TYPES: Record<string, string> = {
  png: 'image/png',
  svg: 'image/svg+xml',
  ico: 'image/x-icon',
};
function extensionOf(name: string) {
  const ext = name.split('.').pop()?.toLowerCase() || '';
  return ext === name.toLowerCase() ? '' : ext;
}
export function assetContentType(kind: 'logo' | 'favicon', file: File): string | null {
  const table = kind === 'logo' ? LOGO_TYPES : FAVICON_TYPES;
  const ext = extensionOf(file.name);
  const raw = file.type.toLowerCase();
  const mime = raw === 'image/vnd.microsoft.icon' ? 'image/x-icon' : raw;
  const fromExt = table[ext] || '';
  const fromMime = (Object.values(table) as string[]).includes(mime) ? mime : '';
  if (fromExt && fromMime && fromExt !== fromMime) return null;
  if (mime && mime !== 'application/octet-stream' && !fromMime) return null;
  if (ext && !fromExt) return null;
  return fromMime || fromExt || null;
}
export function assetProblem(kind: 'logo' | 'favicon', file: File): string | null {
  if (!assetContentType(kind, file)) {
    return kind === 'logo'
      ? 'The logo must be a PNG, SVG or WebP image.'
      : 'The favicon must be a PNG, SVG or ICO image.';
  }
  const limit = kind === 'logo' ? LOGO_LIMIT : FAVICON_LIMIT;
  if (file.size > limit) {
    const kb = Math.max(1, Math.round(file.size / 1024));
    return kind === 'logo'
      ? `The logo is ${kb.toLocaleString('en-US')} KB; the limit is 512 KB.`
      : `The favicon is ${kb.toLocaleString('en-US')} KB; the limit is 128 KB.`;
  }
  return null;
}
export function formatBytes(bytes: number) {
  const kb = Math.max(1, Math.round(bytes / 1024));
  return `${kb.toLocaleString('en-US')} KB`;
}
export function fieldTarget(pointer: string): { id: string; mode?: PreviewMode } | null {
  const color = /^\/values\/colors\/(light|dark)\/([A-Za-z]+)$/.exec(pointer);
  const known = COLOR_FIELDS.some((field) => field.key === color?.[2])
    || EXTRA_COLOR_KEYS.some((key) => key === color?.[2]);
  if (color && known) {
    return { id: `theme-color-${color[1]}-${color[2]}`, mode: color[1] as PreviewMode };
  }
  if (pointer.startsWith('/logo')) return { id: 'theme-logo' };
  if (pointer.startsWith('/favicon')) return { id: 'theme-favicon' };
  if (pointer === '/values/customCss') return { id: 'theme-custom-css' };
  if (pointer === '/values/font') return { id: 'theme-font' };
  if (pointer === '/values/radius') return { id: 'theme-radius' };
  if (pointer === '/values/defaultMode') return { id: 'theme-default-mode' };
  return null;
}
export const PORTAL_FRAME_HEADERS = [
  { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
] as const;
