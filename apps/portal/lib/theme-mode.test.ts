// SPDX-License-Identifier: Apache-2.0
import { afterEach, describe, expect, it } from 'vitest';
import {
  THEME_HEAD_SCRIPT,
  dataThemeFor,
  parseThemeCookie,
  readThemeCookie,
  resolveThemeChoice,
  themeCookieAssignment,
} from './theme-mode';

function media() {
  return {
    matches: false,
    media: '(prefers-color-scheme: dark)',
    onchange: null,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {
      return false;
    },
  };
}

describe('theme mode', () => {
  afterEach(() => {
    document.cookie = 'portal-theme=; Path=/; Max-Age=0';
    document.documentElement.removeAttribute('data-theme');
  });

  it('allow-lists the cookie and resolves the site default', () => {
    expect(parseThemeCookie('light')).toBe('light');
    expect(parseThemeCookie('dark')).toBe('dark');
    expect(parseThemeCookie('system')).toBe('system');
    expect(parseThemeCookie('purple')).toBeNull();
    expect(parseThemeCookie('<script>')).toBeNull();
    expect(parseThemeCookie(undefined)).toBeNull();
    expect(readThemeCookie('session=1; portal-theme=dark; other=2')).toBe('dark');
    expect(readThemeCookie('portal-theme=%3Cscript%3E')).toBeNull();
    expect(readThemeCookie('portal-theme=light%20')).toBeNull();
    expect(resolveThemeChoice('dark', 'light')).toBe('dark');
    expect(resolveThemeChoice('nope', 'light')).toBe('light');
    expect(resolveThemeCookieFallback()).toBe('system');
    expect(dataThemeFor('system')).toBeUndefined();
    expect(dataThemeFor('dark')).toBe('dark');
    expect(themeCookieAssignment('dark', false)).toBe('portal-theme=dark; Path=/; Max-Age=31536000; SameSite=Lax');
    expect(themeCookieAssignment('light', true)).toContain('; Secure');
  });

  it('keeps the head script fixed, short, and cookie-driven', () => {
    expect(THEME_HEAD_SCRIPT.length).toBeLessThan(600);
    expect(THEME_HEAD_SCRIPT).not.toContain('${');
    expect(THEME_HEAD_SCRIPT).not.toContain('purple');
    const matchMedia = window.matchMedia;
    window.matchMedia = media as unknown as typeof window.matchMedia;
    document.documentElement.setAttribute('data-theme', 'light');
    document.cookie = 'portal-theme=dark';
    window.eval(THEME_HEAD_SCRIPT);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    document.cookie = 'portal-theme=system';
    window.eval(THEME_HEAD_SCRIPT);
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
    document.cookie = 'portal-theme=; Path=/; Max-Age=0';
    document.documentElement.setAttribute('data-theme', 'light');
    window.eval(THEME_HEAD_SCRIPT);
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    window.matchMedia = matchMedia;
  });
});

function resolveThemeCookieFallback() {
  return resolveThemeChoice('purple', 'script');
}
