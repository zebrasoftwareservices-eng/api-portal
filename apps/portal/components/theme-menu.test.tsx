// SPDX-License-Identifier: Apache-2.0
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { ThemeProvider } from './theme-provider';
import { ThemeMenu } from './theme-menu';
import { DEFAULT_PUBLIC_THEME } from '../lib/theme';

describe('ThemeMenu', () => {
  afterEach(() => {
    document.cookie = 'portal-theme=; Path=/; Max-Age=0';
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.style.colorScheme = '';
  });

  it('writes the cookie and announces the choice from the keyboard', async () => {
    const actor = userEvent.setup();
    render(<ThemeMenu />);
    const button = screen.getByRole('button', { name: 'Theme' });
    button.focus();
    await actor.keyboard('{Enter}');
    const menu = await screen.findByRole('menu', { name: 'Theme' });
    expect(menu).toBeInTheDocument();
    expect(screen.getByRole('menuitemradio', { name: 'System default' })).toBeInTheDocument();
    expect(screen.getByText(/Follows your device · now /)).toBeInTheDocument();
    await actor.keyboard('{ArrowDown}{Enter}');
    expect(document.cookie).toContain('portal-theme=light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(screen.getByRole('status')).toHaveTextContent('Theme: Light');
  });

  it('checks the server choice and switches to dark', async () => {
    const actor = userEvent.setup();
    render(
      <ThemeProvider theme={DEFAULT_PUBLIC_THEME} choice="dark">
        <ThemeMenu />
      </ThemeProvider>,
    );
    await actor.click(screen.getByRole('button', { name: 'Theme' }));
    expect(screen.getByRole('menuitemradio', { name: 'Dark' })).toHaveAttribute('aria-checked', 'true');
    await actor.click(screen.getByRole('menuitemradio', { name: 'Light' }));
    expect(document.cookie).toContain('portal-theme=light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(screen.getByRole('status')).toHaveTextContent('Theme: Light');
  });
});
