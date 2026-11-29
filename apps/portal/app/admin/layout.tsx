// SPDX-License-Identifier: Apache-2.0
'use client';
import { usePathname } from 'next/navigation';
import { NoPermission, useStaffAccess } from '../../components/staff-access';
export default function Layout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const access = useStaffAccess();
  const adminOnly = [
    '/admin/apis', '/admin/gateways', '/admin/settings', '/admin/theme',
    '/admin/pages', '/admin/navigation', '/admin/staff', '/admin/sign-ups',
    '/admin/audit-log',
  ].some((path) => pathname === path || pathname.startsWith(`${path}/`));
  if (adminOnly && !access.canAdmin) return <NoPermission />;
  return <div className="stack">{children}</div>;
}
