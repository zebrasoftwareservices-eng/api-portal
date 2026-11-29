// SPDX-License-Identifier: Apache-2.0
'use client';
import type { ReactNode } from 'react';
import type { PublicNavigation } from '@portal/sdk';
import { usePathname } from 'next/navigation';
import { visibleFooterItems } from '../lib/portal-nav';
import { usePortal } from './providers';
import { Header } from './header';
import { AdminSidebar } from './admin-sidebar';
import { DemoNotice } from './demo-notice';
import { ViewerBanner } from './staff-access';

export function PortalShell({ children, navigation, privatePortal = false }: { children: ReactNode; navigation: PublicNavigation; privatePortal?: boolean }) {
  const { user } = usePortal();
  const pathname = usePathname();
  const staff = user?.role === 'admin' || user?.role === 'product-owner' || user?.role === 'viewer';
  const links = privatePortal && !user ? [] : visibleFooterItems(navigation, pathname);
  return (
    <>
      <Header navigation={navigation} privatePortal={privatePortal} />
      {staff && <AdminSidebar variant="drawer" />}
      <DemoNotice />
      {staff ? (
        <div className="admin-shell">
          <AdminSidebar />
          <main id="main" className="container admin-content">
            <ViewerBanner />
            {children}
          </main>
        </div>
      ) : (
        <main id="main" className="container">{children}</main>
      )}
      <footer className={links.length ? 'container portal-footer' : 'container'}>
        {links.length > 0 && (
          <nav aria-label="Footer">
            <ul>
              {links.map((item) => (
                <li key={item.href}>
                  <a href={item.href}>{item.label}</a>
                </li>
              ))}
            </ul>
          </nav>
        )}
        Powered by Developer Portal · Apache 2.0
      </footer>
    </>
  );
}
