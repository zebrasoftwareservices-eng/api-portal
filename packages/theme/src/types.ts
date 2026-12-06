// SPDX-License-Identifier: Apache-2.0

export const BASE_COLOR_KEYS = [
  'background',
  'foreground',
  'muted',
  'mutedForeground',
  'primary',
  'primaryForeground',
  'accent',
  'accentForeground',
  'border',
] as const;

/**
 * Spec 029 keys. Optional on save and import; a missing one is filled from
 * `DEFAULT_THEME`. `hoverShadow` is eight-digit `#rrggbbaa`; the rest are
 * six-digit hex. Required keys stay the nine spec 013 keys.
 */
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

export const COLOR_KEYS = [...BASE_COLOR_KEYS, ...EXTRA_COLOR_KEYS] as const;

export type ThemeColorKey = (typeof COLOR_KEYS)[number];
export type ThemeColors = Record<ThemeColorKey, string>;

export const THEME_FONTS = [
  'system',
  'inter',
  'ibm-plex-sans',
  'source-sans-3',
  'noto-sans',
  'atkinson-hyperlegible',
] as const;

export type ThemeFont = (typeof THEME_FONTS)[number];
export type ThemeMode = 'system' | 'light' | 'dark';

export interface ThemeValues {
  colors: { light: ThemeColors; dark: ThemeColors };
  font: ThemeFont;
  radius: number;
  defaultMode: ThemeMode;
  customCss: string;
}

/** Theme values stored in `theme_settings.values`. Custom CSS is its own column. */
export type StoredThemeValues = Omit<ThemeValues, 'customCss'>;

export const ASSET_KINDS = ['logo', 'favicon'] as const;
export type AssetKind = (typeof ASSET_KINDS)[number];

export const ASSET_CONTENT_TYPES = [
  'image/png',
  'image/svg+xml',
  'image/webp',
  'image/x-icon',
] as const;
export type AssetContentType = (typeof ASSET_CONTENT_TYPES)[number];

export interface FieldError {
  pointer: string;
  message: string;
}

export interface ParsedAsset {
  contentType: AssetContentType;
  data: Uint8Array;
  byteSize: number;
  sha256: string;
}

/** Omitted on save means keep the stored asset. `null` removes it. */
export type AssetUpdate = ParsedAsset | null | undefined;

export interface ParsedThemeWrite {
  values: ThemeValues;
  logo: AssetUpdate;
  favicon: AssetUpdate;
}

export const LOGO_MAX_BYTES = 512 * 1024;
export const FAVICON_MAX_BYTES = 128 * 1024;
export const ASSET_BASE64_MAX_CHARS = 700_000;
export const CUSTOM_CSS_MAX_CHARS = 65_536;

export const SYSTEM_FONT_STACK =
  "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

export const FONTS: Record<ThemeFont, string> = {
  system: SYSTEM_FONT_STACK,
  inter: `'Inter Variable', ${SYSTEM_FONT_STACK}`,
  'ibm-plex-sans': `'IBM Plex Sans Variable', ${SYSTEM_FONT_STACK}`,
  'source-sans-3': `'Source Sans 3 Variable', ${SYSTEM_FONT_STACK}`,
  'noto-sans': `'Noto Sans Variable', ${SYSTEM_FONT_STACK}`,
  'atkinson-hyperlegible': `'Atkinson Hyperlegible', ${SYSTEM_FONT_STACK}`,
};

/**
 * Text on surface, all judged at 4.5:1. Order matches the theme editor.
 * `border`, `codeBorder` and `hoverShadow` are decorative and are not listed.
 */
export const CONTRAST_PAIRS = [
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
] as const satisfies readonly (readonly [ThemeColorKey, ThemeColorKey])[];

/** Light palette from docs/design/tokens.md. Light proposal is #b45309 so the pair clears 4.5:1. */
const LIGHT: ThemeColors = {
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

/** Dark palette from docs/design/tokens.md. It meets the contrast pairs at 4.5:1. */
const DARK: ThemeColors = {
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

export const DEFAULT_THEME: ThemeValues = {
  colors: { light: LIGHT, dark: DARK },
  font: 'inter',
  radius: 6,
  defaultMode: 'system',
  customCss: '',
};

export const COLOR_CSS: readonly (readonly [ThemeColorKey, string])[] = [
  ['background', '--background'],
  ['foreground', '--foreground'],
  ['muted', '--muted'],
  ['mutedForeground', '--muted-foreground'],
  ['primary', '--primary'],
  ['primaryForeground', '--primary-foreground'],
  ['accent', '--accent'],
  ['accentForeground', '--accent-foreground'],
  ['border', '--border'],
  ['codeBg', '--code-bg'],
  ['codeFg', '--code-fg'],
  ['codeMuted', '--code-muted'],
  ['codeBorder', '--code-border'],
  ['proposal', '--proposal'],
  ['proposalFg', '--proposal-fg'],
  ['mGet', '--m-get'],
  ['mGetBg', '--m-get-bg'],
  ['mPost', '--m-post'],
  ['mPostBg', '--m-post-bg'],
  ['mPatch', '--m-patch'],
  ['mPatchBg', '--m-patch-bg'],
  ['mDelete', '--m-delete'],
  ['mDeleteBg', '--m-delete-bg'],
  ['hoverShadow', '--hover-shadow'],
];
