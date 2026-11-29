// SPDX-License-Identifier: Apache-2.0
'use client';
import { useState } from 'react';
import { Button, Card } from '@portal/ui';
import { useRouter } from 'next/navigation';
import { api, auth } from '../lib/client';
import { usePortal } from './providers';

export function PendingAccount({ next = '/' }: { next?: string }) {
  const { user } = usePortal(); const router = useRouter(); const [message, setMessage] = useState(''); const [checking, setChecking] = useState(false);
  return <Card className="auth stack pending-account"><div aria-hidden="true" className="pending-icon">◷</div><h1>Your account is waiting for approval</h1><p>A portal admin needs to approve {user?.email || 'your account'} before you can create apps and get API keys.</p><p>Check back later — this page opens the portal once you're approved.</p><div className="actions"><Button disabled={checking} onClick={async () => { setChecking(true); const { data } = await api.GET('/v1/me'); if (data?.accountStatus === 'active') { router.replace(next); router.refresh(); } else setMessage('Still waiting.'); setChecking(false); }}>{checking ? 'Checking…' : 'Check again'}</Button><Button variant="secondary" onClick={async () => { await auth.signOut(); location.assign('/sign-in'); }}>Sign out</Button></div><p aria-live="polite" className="muted">{message}</p><p>Changed your mind? <a href="/profile#delete-account">Delete your account</a></p></Card>;
}
