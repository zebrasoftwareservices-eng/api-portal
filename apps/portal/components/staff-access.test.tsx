// SPDX-License-Identifier: Apache-2.0
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { User } from '../lib/types';
import { Providers } from './providers';
import { RoleBadge, ViewerBanner, useStaffAccess } from './staff-access';

const baseUser = {
  id: 'user-1', email: 'staff@example.com', name: 'Staff', emailVerified: true,
  pendingEmail: null, verificationRequired: false, currentTeamId: 'team-1',
  accountStatus: 'active', ownedProductIds: [], role: 'developer',
} as User;

function Probe() {
  const access = useStaffAccess();
  return <><span>{access.role}</span><span>{String(access.canEditProduct('owned'))}</span><ViewerBanner /><RoleBadge role={access.role} /></>;
}

describe('staff access', () => {
  it('gives a product owner write access only to assigned products', () => {
    render(<Providers user={{ ...baseUser, role: 'product-owner', ownedProductIds: ['owned'] }}><Probe /></Providers>);
    expect(screen.getByText('true')).toBeInTheDocument();
    expect(screen.getByText('Product owner')).toBeInTheDocument();
    expect(screen.queryByText(/view-only access/)).not.toBeInTheDocument();
  });

  it('shows the explanatory banner to viewers', () => {
    render(<Providers user={{ ...baseUser, role: 'viewer' }}><Probe /></Providers>);
    expect(screen.getByText(/You have view-only access/)).toBeInTheDocument();
    expect(screen.getByText('false')).toBeInTheDocument();
  });
});
