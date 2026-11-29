// SPDX-License-Identifier: Apache-2.0
import { Card, PageHeader } from '@portal/ui';
export const metadata = { title: 'Overview · Admin' };
export default function AdminPage() {
  return <div className="stack"><PageHeader title="Admin overview" description="Manage APIs, products and developer access." /><div className="governance-overview"><Card><h2><a href="/admin/products">Products</a></h2><p>Plans, visibility and team access.</p></Card><Card><h2><a href="/admin/requests">Access requests</a></h2><p>Review requests for products you own.</p></Card><Card><h2><a href="/admin/apps">Apps</a></h2><p>View developer apps and keys.</p></Card></div></div>;
}
