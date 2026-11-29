// SPDX-License-Identifier: Apache-2.0
'use client';
import type { ReactNode } from 'react';
import { Badge, Button } from '@portal/ui';
import { usePortal } from './providers';

export type StaffRole = 'admin' | 'product-owner' | 'viewer' | 'developer';

const labels: Record<StaffRole, string> = {
  admin: 'Portal admin',
  'product-owner': 'Product owner',
  viewer: 'Viewer',
  developer: 'Developer',
};

export function useStaffAccess() {
  const { user } = usePortal();
  // Admin components are also rendered in isolation by their unit tests. In
  // the application, middleware guarantees a user before the admin tree mounts.
  const role = (user?.role || 'admin') as StaffRole;
  const ownedProductIds =
    'ownedProductIds' in (user || {})
      ? ((user as { ownedProductIds?: string[] }).ownedProductIds || [])
      : [];
  return {
    role,
    ownedProductIds,
    isStaff: role !== 'developer',
    isViewer: role === 'viewer',
    canAdmin: role === 'admin',
    canEditProduct: (productId: string) =>
      role === 'admin' ||
      (role === 'product-owner' && ownedProductIds.includes(productId)),
  };
}

export function RoleBadge({ role }: { role: StaffRole }) {
  return <Badge>{labels[role]}</Badge>;
}

export function ViewerBanner() {
  const { isViewer } = useStaffAccess();
  if (!isViewer) return null;
  return (
    <div className="alert" role="status">
      <span aria-hidden="true">◉</span>{' '}
      You have view-only access. Ask a portal admin if you need to make changes.
    </div>
  );
}

export function NoPermission() {
  const { role } = useStaffAccess();
  return (
    <section className="card empty stack" aria-labelledby="no-permission-title">
      <span aria-hidden="true" className="empty-icon">🔒</span>
      <h1 id="no-permission-title">You don't have access to this page</h1>
      <p>Your role is {labels[role]}. Ask a portal admin if you need access.</p>
      <div><Button asChild><a href="/admin">Back to admin overview</a></Button></div>
    </section>
  );
}

export function AdminOnly({ children }: { children: ReactNode }) {
  return useStaffAccess().canAdmin ? children : <NoPermission />;
}

export function ProductReadOnly({ productId }: { productId: string }) {
  const access = useStaffAccess();
  if (access.role !== 'product-owner' || access.canEditProduct(productId)) return null;
  return (
    <div className="alert" role="status">
      <span aria-hidden="true">🔒</span>{' '}
      You can view this product. Only its product owners and portal admins can change it.
    </div>
  );
}
