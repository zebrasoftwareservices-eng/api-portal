// SPDX-License-Identifier: Apache-2.0
'use client';
import { useContext, useEffect, useId, useState } from 'react';
import { Button, DropdownMenu } from '@portal/ui';
import {
  applyThemeChoice,
  readThemeCookie,
  writeThemeCookie,
  type ThemeChoice,
} from '../lib/theme-mode';
import { ThemeChoiceContext } from './theme-provider';

const LABELS: Record<ThemeChoice, string> = {
  system: 'System default',
  light: 'Light',
  dark: 'Dark',
};

function ThemeGlyph({ name }: { name: ThemeChoice }) {
  const path =
    name === 'light'
      ? 'M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.2 3.2l1 1M11.8 11.8l1 1M3.2 12.8l1-1M11.8 4.2l1-1M8 5.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6z'
      : name === 'dark'
        ? 'M13.2 9.4A5.2 5.2 0 0 1 6.6 2.8 5.2 5.2 0 1 0 13.2 9.4z'
        : 'M2 3.2h12v7.2H2zM6 12.8h4M8 10.4v2.4';
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d={path} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ThemeMenu() {
  const hintId = useId();
  const labelId = useId();
  const ctx = useContext(ThemeChoiceContext);
  const [localChoice, setLocalChoice] = useState<ThemeChoice>(ctx?.choice ?? 'system');
  const [localOs, setLocalOs] = useState<'Light' | 'Dark'>('Light');
  const [localAnnouncement, setLocalAnnouncement] = useState('');
  const choice = ctx?.choice ?? localChoice;
  const os = ctx?.os ?? localOs;

  useEffect(() => {
    if (ctx) return;
    const stored = readThemeCookie(document.cookie);
    if (stored) setLocalChoice(stored);
    if (typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const read = () => setLocalOs(media.matches ? 'Dark' : 'Light');
    read();
    media.addEventListener('change', read);
    return () => media.removeEventListener('change', read);
  }, [ctx]);

  function select(next: string) {
    if (next !== 'light' && next !== 'dark' && next !== 'system') return;
    if (ctx) {
      ctx.select(next);
      return;
    }
    writeThemeCookie(next);
    applyThemeChoice(next);
    setLocalChoice(next);
    setLocalAnnouncement(`Theme: ${LABELS[next]}`);
  }

  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <Button variant="ghost" className="theme-menu-button" aria-label="Theme">
            <ThemeGlyph name={choice} />
          </Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content className="theme-menu" align="end" sideOffset={6} collisionPadding={16} aria-label="Theme">
            <DropdownMenu.Label className="theme-menu-heading">Theme</DropdownMenu.Label>
            <DropdownMenu.RadioGroup value={choice} onValueChange={select}>
              <DropdownMenu.RadioItem value="system" aria-labelledby={labelId} aria-describedby={hintId}>
                <ThemeGlyph name="system" />
                <span className="theme-menu-copy">
                  <span id={labelId}>System default</span>
                  <span className="theme-menu-hint" id={hintId}>
                    Follows your device · now {os}
                  </span>
                </span>
                <DropdownMenu.ItemIndicator className="theme-menu-check" aria-hidden="true">✓</DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
              <DropdownMenu.RadioItem value="light">
                <ThemeGlyph name="light" />
                <span>Light</span>
                <DropdownMenu.ItemIndicator className="theme-menu-check" aria-hidden="true">✓</DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
              <DropdownMenu.RadioItem value="dark">
                <ThemeGlyph name="dark" />
                <span>Dark</span>
                <DropdownMenu.ItemIndicator className="theme-menu-check" aria-hidden="true">✓</DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            </DropdownMenu.RadioGroup>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      {ctx ? null : (
        <span className="sr-only" role="status">
          {localAnnouncement}
        </span>
      )}
    </>
  );
}
