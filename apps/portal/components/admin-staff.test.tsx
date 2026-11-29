// SPDX-License-Identifier: Apache-2.0
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '../lib/types';
import { Providers } from './providers';

const mocks = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('../lib/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/client')>()),
  api: { GET: mocks.get },
}));
import { AdminStaff } from './admin-staff';

const admin = {
  id: 'admin', email: 'admin@example.com', name: 'Admin', emailVerified: true,
  pendingEmail: null, verificationRequired: false, currentTeamId: 'team-1',
  accountStatus: 'active', ownedProductIds: [], role: 'admin',
} as User;

describe('staff dialogs keyboard', () => {
  beforeEach(() => {
    mocks.get.mockImplementation(async (path: string) =>
      path === '/v1/admin/staff'
        ? { data: { staff: [
          { userId: 'admin', email: 'admin@example.com', role: 'admin', products: [] },
          { userId: 'viewer', email: 'viewer@example.com', role: 'viewer', products: [] },
        ] } }
        : { data: { items: [] } },
    );
  });
  afterEach(() => mocks.get.mockReset());

  async function openPage() {
    render(<Providers user={admin}><AdminStaff /></Providers>);
    return screen.findByRole('button', { name: 'Change role for viewer@example.com' });
  }

  it('moves focus into Change role, keeps Tab inside, and Escape returns focus to the trigger', async () => {
    const user = userEvent.setup();
    const trigger = await openPage();
    trigger.focus();
    await user.keyboard('{Enter}');
    const dialog = await screen.findByRole('dialog', { name: 'Change role for viewer@example.com' });
    await waitFor(() => expect(dialog).toContainElement(document.activeElement as HTMLElement));
    for (let i = 0; i < 5; i += 1) {
      await user.tab();
      expect(dialog).toContainElement(document.activeElement as HTMLElement);
    }
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('opens Add staff member on Email and closes on Escape', async () => {
    const user = userEvent.setup();
    await openPage();
    const add = screen.getByRole('button', { name: 'Add staff member' });
    await user.click(add);
    const dialog = await screen.findByRole('dialog', { name: 'Add staff member' });
    await waitFor(() => expect(dialog.querySelector('input[type="email"]')).toHaveFocus());
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(add).toHaveFocus());
  });

  it('traps focus in the Remove confirmation and Escape closes it', async () => {
    const user = userEvent.setup();
    await openPage();
    const remove = screen.getByRole('button', { name: 'Remove viewer@example.com from staff' });
    await user.click(remove);
    const dialog = await screen.findByRole('alertdialog', { name: 'Remove viewer@example.com from staff?' });
    await waitFor(() => expect(dialog).toContainElement(document.activeElement as HTMLElement));
    await user.tab();
    await user.tab();
    await user.tab();
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    await waitFor(() => expect(remove).toHaveFocus());
  });
});
