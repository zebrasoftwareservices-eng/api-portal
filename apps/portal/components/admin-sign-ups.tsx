// SPDX-License-Identifier: Apache-2.0
'use client';
import { useEffect, useRef, useState } from 'react';
import { Button, Card, EmptyState, PageHeader, Table, toast } from '@portal/ui';
import { api } from '../lib/client';
import { useResource } from './use-resource';
import { ProblemAlert } from './problem-alert';
import { AdminOnly } from './staff-access';

type Registration = { userId: string; email: string; name?: string | null; company?: string | null; useCase?: string | null; createdAt: string; decidedAt?: string | null };

export function AdminSignUps() { return <AdminOnly><SignUps /></AdminOnly>; }

function SignUps() {
  const [status, setStatus] = useState<'pending' | 'rejected'>('pending');
  const [acting, setActing] = useState<string>();
  const [rejecting, setRejecting] = useState<Registration>();
  const resource = useResource(() => api.GET('/v1/admin/registrations', { params: { query: { status } } }));
  const policy = useResource(() => api.GET('/v1/registration'));
  const loadedStatus = useRef(status);
  useEffect(() => {
    if (loadedStatus.current !== status) {
      loadedStatus.current = status;
      void resource.reload();
    }
  }, [status, resource.reload]);
  async function decide(item: Registration, action: 'approve' | 'reject') {
    setActing(item.userId);
    try {
      const result = action === 'approve'
        ? await api.POST('/v1/admin/registrations/{userId}/approve', { params: { path: { userId: item.userId } } })
        : await api.POST('/v1/admin/registrations/{userId}/reject', { params: { path: { userId: item.userId } } });
      if (result.error) {
        if (result.error.type.endsWith('/registration-decided')) { toast.error('Someone already decided this sign-up.'); await resource.reload(); }
        else toast.error("Couldn't decide this sign-up. Try again.");
      } else {
        toast.success(action === 'approve' ? `Approved ${item.email}. They can use the portal now.` : `Rejected ${item.email}`);
        setRejecting(undefined); await resource.reload(); window.dispatchEvent(new Event('sign-ups-changed'));
      }
    } catch { toast.error("Couldn't decide this sign-up. Try again."); }
    finally { setActing(undefined); }
  }
  const items = (resource.data?.registrations || []) as Registration[];
  return <div className="stack">
    <PageHeader title="Sign-ups" description="People waiting to join this portal. Oldest first." />
    {policy.data && !policy.data.approvalRequired && <div className="alert">Approval is off, so new sign-ups join straight away. <a href="/admin/settings/registration">Turn it on in Registration.</a></div>}
    <div className="tabs" role="tablist"><Button role="tab" aria-selected={status === 'pending'} variant={status === 'pending' ? 'default' : 'ghost'} onClick={() => setStatus('pending')}>Pending{status === 'pending' && resource.data ? ` (${items.length})` : ''}</Button><Button role="tab" aria-selected={status === 'rejected'} variant={status === 'rejected' ? 'default' : 'ghost'} onClick={() => setStatus('rejected')}>Declined</Button></div>
    {resource.loading ? <div className="skeleton" role="status">Loading sign-ups…</div> : resource.error ? <ProblemAlert problem={resource.error} message="Couldn't load sign-ups." onRetry={resource.reload} /> : !items.length ? <EmptyState title={status === 'pending' ? 'No one is waiting.' : 'No declined sign-ups.'} description={status === 'pending' ? 'New sign-ups appear here when approval is on.' : 'Declined accounts appear here.'} /> : <Table className="governance-table"><caption className="sr-only">{status === 'pending' ? 'Pending sign-ups' : 'Declined sign-ups'}</caption><thead><tr><th scope="col">Email</th><th scope="col">Company</th><th scope="col">Use case</th><th scope="col">Signed up</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead><tbody>{items.map((item) => <tr key={item.userId}><td><strong>{item.email}</strong>{item.name && <div className="muted">{item.name}</div>}</td><td>{item.company || <span aria-label="Not provided">—</span>}</td><td className="use-case"><UseCase value={item.useCase} /></td><td><time dateTime={item.createdAt} title={new Date(item.createdAt).toISOString()}>{relative(item.createdAt)}</time></td><td>{status === 'pending' ? <div className="actions"><Button variant="outline" disabled={acting === item.userId} aria-label={`Reject ${item.email}`} onClick={() => setRejecting(item)}>Reject</Button><Button disabled={acting === item.userId} aria-label={`Approve ${item.email}`} onClick={() => void decide(item, 'approve')}>{acting === item.userId ? 'Working…' : 'Approve'}</Button></div> : item.decidedAt ? `Declined ${relative(item.decidedAt)}` : 'Declined'}</td></tr>)}</tbody></Table>}
    {rejecting && <div className="modal-backdrop"><Card role="alertdialog" aria-modal="true" className="governance-dialog stack"><h2>Reject {rejecting.email}?</h2><p>They won't be able to sign in. This can't be undone from the portal.</p><div className="actions"><Button variant="secondary" onClick={() => setRejecting(undefined)}>Cancel</Button><Button variant="destructive" disabled={acting === rejecting.userId} onClick={() => void decide(rejecting, 'reject')}>{acting === rejecting.userId ? 'Rejecting…' : 'Reject sign-up'}</Button></div></Card></div>}
  </div>;
}
function relative(value: string) { const seconds = Math.max(1, Math.round((Date.now() - new Date(value).getTime()) / 1000)); if (seconds < 60) return `${seconds} sec ago`; if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`; if (seconds < 86400) return `${Math.floor(seconds / 3600)} h ago`; return `${Math.floor(seconds / 86400)} d ago`; }
function UseCase({ value }: { value?: string | null }) { if (!value) return <span aria-label="Not provided">—</span>; if (value.length <= 120) return value; return <details><summary>Show more</summary><p>{value}</p></details>; }
