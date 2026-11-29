// SPDX-License-Identifier: Apache-2.0
import { PendingAccount } from '../../components/pending-account';
export const metadata = { title: 'Waiting for approval' };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) { return <PendingAccount next={(await searchParams).next} />; }
