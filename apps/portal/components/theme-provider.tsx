// SPDX-License-Identifier: Apache-2.0
'use client';
import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { DEFAULT_PUBLIC_THEME, type PublicTheme } from '../lib/theme';
import { applyThemeChoice, writeThemeCookie, type ThemeChoice } from '../lib/theme-mode';
const ThemeContext = createContext<PublicTheme>(DEFAULT_PUBLIC_THEME);
export type ThemeChoiceValue = {
  choice: ThemeChoice;
  os: 'Light' | 'Dark';
  select: (choice: ThemeChoice) => void;
};
export const ThemeChoiceContext = createContext<ThemeChoiceValue | null>(null);
const CHOICE_LABEL: Record<ThemeChoice, string> = {
  system: 'System default',
  light: 'Light',
  dark: 'Dark',
};
export function ThemeProvider({
  theme,
  choice = theme.defaultMode,
  children,
}: {
  theme: PublicTheme;
  choice?: ThemeChoice;
  children: ReactNode;
}) {
  const initial: ThemeChoice = choice === 'light' || choice === 'dark' || choice === 'system' ? choice : 'system';
  const [current, setCurrent] = useState<ThemeChoice>(initial);
  const [os, setOs] = useState<'Light' | 'Dark'>('Light');
  const [announcement, setAnnouncement] = useState('');
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const read = () => setOs(media.matches ? 'Dark' : 'Light');
    read();
    media.addEventListener('change', read);
    return () => media.removeEventListener('change', read);
  }, []);
  function select(next: ThemeChoice) {
    writeThemeCookie(next);
    applyThemeChoice(next);
    setCurrent(next);
    setAnnouncement(`Theme: ${CHOICE_LABEL[next]}`);
  }
  return (
    <ThemeContext.Provider value={theme}>
      <ThemeChoiceContext.Provider value={{ choice: current, os, select }}>
        {children}
        <span className="sr-only" role="status">
          {announcement}
        </span>
      </ThemeChoiceContext.Provider>
    </ThemeContext.Provider>
  );
}
export function usePublicTheme() {
  return useContext(ThemeContext);
}
let previewLogo: string | null | undefined;
const listeners = new Set<() => void>();
function emit() {
  listeners.forEach((listener) => listener());
}
export function setPreviewLogo(value: string | null | undefined) {
  previewLogo = value;
  emit();
}
export function usePreviewLogo() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => previewLogo,
    () => undefined,
  );
}
