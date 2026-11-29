// SPDX-License-Identifier: Apache-2.0
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '../lib/types';
import { Providers } from './providers';

const mocks = vi.hoisted(() => ({ get: vi.fn(), error: vi.fn() }));
vi.mock('../lib/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/client')>()),
  api: { GET: mocks.get },
}));
vi.mock('@portal/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@portal/ui')>();
  return { ...actual, toast: Object.assign(vi.fn(), { ...actual.toast, error: mocks.error }) };
});
import { AdminAuditLog } from './admin-audit-log';

const admin = {
  id: 'admin', email: 'admin@example.com', name: 'Admin', emailVerified: true,
  pendingEmail: null, verificationRequired: false, currentTeamId: 'team-1',
  accountStatus: 'active', ownedProductIds: [], role: 'admin',
} as User;

describe('audit log export', () => {
  const createObjectURL = vi.fn(() => 'blob:audit');
  const revokeObjectURL = vi.fn();
  let click: ReturnType<typeof vi.spyOn>;
  const clicked = () => click.mock.contexts.at(-1) as HTMLAnchorElement | undefined;
  beforeEach(() => {
    window.history.replaceState(null, '', '/admin/audit-log?action=key.revoke');
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    mocks.get.mockImplementation(async (path: string) =>
      path === '/v1/admin/audit-log.csv'
        ? { data: 'time,actor,role,action,target,result\n', response: new Response() }
        : { data: { entries: [], nextCursor: null } },
    );
  });
  afterEach(() => { vi.restoreAllMocks(); mocks.get.mockReset(); mocks.error.mockReset(); });

  it('downloads the CSV as text with the current filters', async () => {
    render(<Providers user={admin}><AdminAuditLog /></Providers>);
    await userEvent.setup().click(await screen.findByRole('button', { name: /Export CSV/ }));
    await waitFor(() => expect(clicked()?.download).toBe('audit-log.csv'));
    expect(mocks.get).toHaveBeenCalledWith('/v1/admin/audit-log.csv', {
      params: { query: { action: 'key.revoke' } },
      parseAs: 'text',
    });
    expect(clicked()?.href).toBe('blob:audit');
    expect(mocks.error).not.toHaveBeenCalled();
  });

  it('shows the export error when the server refuses', async () => {
    mocks.get.mockImplementation(async (path: string) =>
      path === '/v1/admin/audit-log.csv'
        ? { error: { status: 500, title: 'Server error' } }
        : { data: { entries: [], nextCursor: null } },
    );
    render(<Providers user={admin}><AdminAuditLog /></Providers>);
    await userEvent.setup().click(await screen.findByRole('button', { name: /Export CSV/ }));
    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith("Couldn't export the audit log. Try again."));
  });
});
