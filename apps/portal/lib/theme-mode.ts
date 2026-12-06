// SPDX-License-Identifier: Apache-2.0
// Visitor theme choice. The cookie is allow-listed; anything else is absent
// and is never written into HTML. See ADR 0022.

export const THEME_COOKIE = 'portal-theme';
export const THEME_COOKIE_MAX_AGE = 31_536_000;

export const THEME_CHOICES = ['light', 'dark', 'system'] as const;
export type ThemeChoice = (typeof THEME_CHOICES)[number];

export function parseThemeCookie(value: string | undefined | null): ThemeChoice | null {
  if (value === 'light' || value === 'dark' || value === 'system') return value;
  return null;
}

/** Read `portal-theme` from a Cookie header or `document.cookie` string. */
export function readThemeCookie(cookieHeader: string | undefined | null): ThemeChoice | null {
  if (!cookieHeader) return null;
  const match = /(?:^|; )portal-theme=([^;]*)/.exec(cookieHeader);
  if (!match?.[1]) return null;
  let decoded = match[1];
  try {
    decoded = decodeURIComponent(match[1]);
  } catch {
    return null;
  }
  return parseThemeCookie(decoded);
}

export function resolveThemeChoice(
  cookie: string | undefined | null,
  siteDefault: string | undefined | null,
): ThemeChoice {
  return parseThemeCookie(cookie) ?? parseThemeCookie(siteDefault) ?? 'system';
}

/** `system` omits the attribute so the CSS media query paints the first frame. */
export function dataThemeFor(choice: ThemeChoice): 'light' | 'dark' | undefined {
  return choice === 'system' ? undefined : choice;
}

export function themeCookieAssignment(choice: ThemeChoice, secure: boolean): string {
  return `${THEME_COOKIE}=${choice}; Path=/; Max-Age=${THEME_COOKIE_MAX_AGE}; SameSite=Lax${secure ? '; Secure' : ''}`;
}

export function writeThemeCookie(choice: ThemeChoice): void {
  document.cookie = themeCookieAssignment(choice, window.location.protocol === 'https:');
}

export function applyThemeChoice(choice: ThemeChoice): void {
  const root = document.documentElement;
  if (choice === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', choice);
  const dark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  root.style.colorScheme = choice === 'system' ? (dark ? 'dark' : 'light') : choice;
}

/**
 * Fixed head script. No interpolated values. It corrects a cached page whose
 * markup disagrees with the cookie and keeps `color-scheme` in step with the OS.
 */
export const THEME_HEAD_SCRIPT =
  '(function(){var m=document.cookie.match(/(?:^|; )portal-theme=([^;]*)/),v="";try{v=m?decodeURIComponent(m[1]):""}catch(e){v=""}if(v!="light"&&v!="dark"&&v!="system")v="";var d=document.documentElement;if(v=="system")d.removeAttribute("data-theme");else if(v)d.setAttribute("data-theme",v);var q=matchMedia("(prefers-color-scheme: dark)");function s(){var t=d.getAttribute("data-theme");d.style.colorScheme=t=="light"||t=="dark"?t:q.matches?"dark":"light"}s();q.addEventListener("change",s)})();';
