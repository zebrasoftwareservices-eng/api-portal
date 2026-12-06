// SPDX-License-Identifier: Apache-2.0
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_THEME, cloneTheme, type ThemeSettings } from '../lib/theme';
import { ThemeEditor } from './theme-editor';

const api = vi.hoisted(() => ({
  getThemeSettings: vi.fn(),
  saveTheme: vi.fn(),
  resetTheme: vi.fn(),
  exportTheme: vi.fn(),
  importTheme: vi.fn(),
}));
vi.mock('../lib/theme-api', async () => {
  const actual = await vi.importActual<typeof import('../lib/theme-api')>('../lib/theme-api');
  return {
    ...actual,
    getThemeSettings: api.getThemeSettings,
    saveTheme: api.saveTheme,
    resetTheme: api.resetTheme,
    exportTheme: api.exportTheme,
    importTheme: api.importTheme,
    fileToData: vi.fn(async () => 'aGVsbG8='),
  };
});

function settings(patch: Partial<ThemeSettings> = {}): ThemeSettings {
  return {
    isDefault: true,
    etag: 'etag-1',
    values: cloneTheme(DEFAULT_THEME),
    defaults: cloneTheme(DEFAULT_THEME),
    logo: null,
    favicon: null,
    updatedAt: null,
    ...patch,
  };
}

beforeEach(() => {
  api.getThemeSettings.mockReset();
  api.saveTheme.mockReset();
  api.resetTheme.mockReset();
  api.exportTheme.mockReset();
  api.importTheme.mockReset();
  api.getThemeSettings.mockResolvedValue({ data: settings() });
  api.saveTheme.mockResolvedValue({ data: settings({ isDefault: false, etag: 'etag-2' }) });
  api.resetTheme.mockResolvedValue({ data: settings({ etag: 'etag-3' }) });
});

describe('ThemeEditor', () => {
  it('loads the default theme and keeps Save disabled until a field changes', async () => {
    const actor = userEvent.setup();
    render(<ThemeEditor />);
    expect(await screen.findByText('Default theme')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save theme' })).toBeDisabled();
    expect(screen.getByTitle('Preview of the public portal with your unsaved theme')).toHaveAttribute(
      'src',
      '/?themePreview=1',
    );
    await actor.selectOptions(screen.getByLabelText('Font'), 'IBM Plex Sans');
    expect(screen.getByRole('button', { name: 'Save theme' })).toBeEnabled();
    expect(screen.getByText(/Unsaved changes/)).toBeInTheDocument();
  });

  it('shows a contrast warning and still saves', async () => {
    const actor = userEvent.setup();
    render(<ThemeEditor />);
    await screen.findByText('Default theme');
    const text = screen.getByLabelText('Text');
    await actor.clear(text);
    await actor.type(text, '#ffffff');
    expect(await screen.findByText(/Low contrast/)).toBeInTheDocument();
    await actor.click(screen.getByRole('button', { name: 'Save theme' }));
    expect(api.saveTheme).toHaveBeenCalledWith(
      expect.objectContaining({
        values: expect.objectContaining({
          colors: expect.objectContaining({
            light: expect.objectContaining({ foreground: '#ffffff' }),
          }),
        }),
      }),
    );
    expect(await screen.findByText(/Theme saved/)).toBeInTheDocument();
  });

  it('maps a 400 pointer onto the named colour field', async () => {
    api.saveTheme.mockResolvedValue({
      error: {
        status: 400,
        errors: [{ pointer: '/values/colors/light/primary', message: 'Enter a six-digit hex colour, like #1d4ed8.' }],
      },
    });
    const actor = userEvent.setup();
    render(<ThemeEditor />);
    await screen.findByText('Default theme');
    await actor.selectOptions(screen.getByLabelText('Font'), 'IBM Plex Sans');
    await actor.click(screen.getByRole('button', { name: 'Save theme' }));
    expect(await screen.findByRole('heading', { name: "The theme wasn't saved" })).toBeInTheDocument();
    expect(screen.getByLabelText('Primary')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getAllByText(/Enter a six-digit hex colour/).length).toBeGreaterThan(0);
  });

  it('asks before reset and calls delete', async () => {
    api.getThemeSettings.mockResolvedValue({ data: settings({ isDefault: false }) });
    const actor = userEvent.setup();
    render(<ThemeEditor />);
    await screen.findByText('Custom theme');
    await actor.click(screen.getByRole('button', { name: 'Reset to default' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByRole('heading', { name: 'Reset the theme to the default?' })).toBeInTheDocument();
    await actor.click(within(dialog).getByRole('button', { name: 'Reset to default' }));
    expect(api.resetTheme).toHaveBeenCalledOnce();
    expect(await screen.findByText(/Theme reset to the default/)).toBeInTheDocument();
  });

  it('rejects a file that is not a portal theme export', async () => {
    render(<ThemeEditor />);
    await screen.findByText('Default theme');
    const file = new File(['{"format":"nope"}'], 'theme.json', { type: 'application/json' });
    fireEvent.change(screen.getByLabelText('Import'), { target: { files: [file] } });
    expect(await screen.findByText(/isn't a portal theme export/)).toBeInTheDocument();
    expect(api.importTheme).not.toHaveBeenCalled();
  });

  it('rejects an oversized logo before save', async () => {
    const actor = userEvent.setup();
    render(<ThemeEditor />);
    await screen.findByText('Default theme');
    const file = new File([new Uint8Array(513 * 1024)], 'logo.png', { type: 'image/png' });
    await actor.upload(screen.getByLabelText('Logo'), file);
    expect(await screen.findByText(/the limit is 512 KB/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save theme' })).toBeDisabled();
  });

  it('shows the new colour groups and carries a method colour on save', async () => {
    const actor = userEvent.setup();
    render(<ThemeEditor />);
    await screen.findByText('Default theme');
    expect(screen.getByRole('heading', { name: 'Code panels' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'HTTP methods' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Proposal badge' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Hover shadow' })).toBeInTheDocument();
    expect(screen.getByLabelText('Code background')).toHaveValue('#0a0a0a');
    await actor.click(screen.getByRole('tab', { name: 'Dark' }));
    expect(screen.getByLabelText('Code background')).toHaveValue('#050505');
    await actor.click(screen.getByRole('tab', { name: 'Light' }));
    const getText = screen.getByLabelText('GET text');
    await actor.clear(getText);
    await actor.type(getText, '#0000ff');
    await actor.click(screen.getByRole('button', { name: 'Save theme' }));
    expect(api.saveTheme).toHaveBeenCalledWith(
      expect.objectContaining({
        values: expect.objectContaining({
          colors: expect.objectContaining({
            light: expect.objectContaining({ mGet: '#0000ff', codeBg: '#0a0a0a', hoverShadow: '#0a0a0a0f' }),
          }),
        }),
      }),
    );
  });

  it('warns when code text fails contrast and rejects a bad shadow', async () => {
    const actor = userEvent.setup();
    render(<ThemeEditor />);
    await screen.findByText('Default theme');
    const codeText = screen.getByLabelText('Code text');
    await actor.clear(codeText);
    await actor.type(codeText, '#0a0a0a');
    expect(await screen.findByText(/Code text and Code background/)).toBeInTheDocument();
    const shadow = screen.getByLabelText('Shadow colour');
    await actor.clear(shadow);
    await actor.type(shadow, 'nope');
    await actor.tab();
    expect(await screen.findByText(/#rrggbbaa/)).toBeInTheDocument();
  });

  it('fills missing palette keys on import and shows preview samples', async () => {
    const actor = userEvent.setup();
    api.importTheme.mockResolvedValue({ data: settings() });
    render(<ThemeEditor />);
    await screen.findByText('Default theme');
    const values = structuredClone(DEFAULT_THEME);
    delete (values.colors.light as { codeBg?: string }).codeBg;
    const file = new File(
      [JSON.stringify({ format: 'portal-theme', version: 1, values, logo: null, favicon: null })],
      'theme.json',
      { type: 'application/json' },
    );
    fireEvent.change(screen.getByLabelText('Import'), { target: { files: [file] } });
    const dialog = await screen.findByRole('alertdialog');
    await actor.click(within(dialog).getByRole('button', { name: 'Import and apply' }));
    expect(api.importTheme).toHaveBeenCalledWith(
      expect.objectContaining({
        values: expect.objectContaining({
          colors: expect.objectContaining({
            light: expect.objectContaining({ codeBg: '#0a0a0a' }),
            dark: expect.objectContaining({ hoverShadow: '#00000080' }),
          }),
        }),
      }),
    );
    await actor.click(screen.getByRole('tab', { name: 'Preview' }));
    expect(screen.getByText('Card on hover')).toBeInTheDocument();
    expect(screen.getByText('# Sample request')).toBeInTheDocument();
  });

  it('shows the admin-only message when the server returns 403', async () => {
    api.getThemeSettings.mockResolvedValue({ error: { status: 403 } });
    render(<ThemeEditor />);
    expect(await screen.findByText('Only portal admins can change the theme.')).toBeInTheDocument();
  });
});
