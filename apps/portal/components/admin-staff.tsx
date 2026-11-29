// SPDX-License-Identifier: Apache-2.0
'use client';
import { useMemo, useState } from 'react';
import { AlertDialog, Button, Dialog, Input, PageHeader, SelectField, Table, toast } from '@portal/ui';
import { api, networkProblem } from '../lib/client';
import type { Problem } from '../lib/types';
import { usePortal } from './providers';
import { useResource } from './use-resource';
import { ProblemAlert } from './problem-alert';
import { AdminOnly, RoleBadge, type StaffRole } from './staff-access';

type Staff = {
  userId: string;
  email: string;
  name?: string | null;
  role: Exclude<StaffRole, 'developer'>;
  products: { id: string; name: string }[];
};
type Product = { id: string; name: string };

/** The element that opened a dialog; Radix only returns focus to a Dialog.Trigger, so restore it ourselves. */
function useReturnFocus() {
  const [opener] = useState(() => (typeof document === 'undefined' ? null : document.activeElement as HTMLElement | null));
  return (event: Event) => {
    if (opener?.isConnected) { event.preventDefault(); opener.focus(); }
  };
}

const roleRank = { admin: 0, 'product-owner': 1, viewer: 2 } as const;

function errorMessage(problem: Problem | undefined) {
  if (!problem) return '';
  if (problem.type.endsWith('/account-not-found'))
    return 'No account uses this email. Ask them to sign up first.';
  if (problem.type.endsWith('/already-staff'))
    return 'This person is already staff. Use Change role instead.';
  if (problem.type.endsWith('/account-not-active'))
    return 'This account is waiting for approval or was declined. Approve it under Sign-ups first.';
  if (problem.type.endsWith('/last-portal-admin'))
    return 'One portal admin must remain. Make someone else a portal admin first.';
  return "Couldn't save. Try again.";
}

export function AdminStaff() {
  return <AdminOnly><StaffScreen /></AdminOnly>;
}

function StaffScreen() {
  const { user } = usePortal();
  const staff = useResource(() => api.GET('/v1/admin/staff'));
  const products = useResource(() => api.GET('/v1/products'));
  const [editing, setEditing] = useState<Staff | 'new'>();
  const [removing, setRemoving] = useState<Staff>();
  const items = useMemo(
    () => [...(staff.data?.staff || [])].sort((a, b) =>
      roleRank[a.role] - roleRank[b.role] || a.email.localeCompare(b.email)),
    [staff.data],
  );
  return (
    <div className="stack">
      <PageHeader
        title="Staff"
        description="People who can open the admin area. Developers are not listed."
        actions={<Button onClick={() => setEditing('new')}>Add staff member</Button>}
      />
      {staff.loading ? <div role="status" className="skeleton">Loading staff…</div> :
        staff.error ? <ProblemAlert problem={staff.error} message="Couldn't load staff. Check your connection and try again." onRetry={staff.reload} /> : (
        <>
          <Table className="governance-table">
            <caption className="sr-only">Staff members</caption>
            <thead><tr><th scope="col">Email</th><th scope="col">Role</th><th scope="col">Products</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>{items.map((item) => (
              <tr key={item.userId}>
                <td><strong>{item.email}</strong>{item.email === user?.email && ' (you)'}{item.name && <div className="muted">{item.name}</div>}</td>
                <td><RoleBadge role={item.role} /></td>
                <td>{item.role === 'admin' ? 'All products' : item.products.length ? item.products.map((p) => p.name).join(', ') : '—'}</td>
                <td><div className="actions"><Button variant="secondary" aria-label={`Change role for ${item.email}`} onClick={() => setEditing(item)}>Change role</Button><Button variant="ghost" aria-label={`Remove ${item.email} from staff`} onClick={() => setRemoving(item)}>Remove</Button></div></td>
              </tr>
            ))}</tbody>
          </Table>
          {items.length === 1 && <p className="muted">Only you manage this portal. Add a colleague so someone else can help.</p>}
        </>
      )}
      {editing && <StaffEditor staff={editing === 'new' ? undefined : editing} products={(products.data?.items || []) as Product[]} onClose={() => setEditing(undefined)} onSaved={async () => { const own = editing !== 'new' && editing.email === user?.email; setEditing(undefined); if (own) location.assign('/admin'); else await staff.reload(); }} />}
      {removing && <RemoveStaff staff={removing} own={removing.email === user?.email} onClose={() => setRemoving(undefined)} onRemoved={async () => { const own = removing.email === user?.email; setRemoving(undefined); if (own) location.assign('/'); else await staff.reload(); }} />}
    </div>
  );
}

function StaffEditor({ staff, products, onClose, onSaved }: { staff?: Staff; products: Product[]; onClose: () => void; onSaved: () => Promise<void> }) {
  const [email, setEmail] = useState(staff?.email || '');
  const [role, setRole] = useState<Staff['role']>(staff?.role || 'viewer');
  const [productIds, setProductIds] = useState(staff?.products.map((p) => p.id) || []);
  const [productSearch, setProductSearch] = useState('');
  const [problem, setProblem] = useState<Problem>();
  const [pending, setPending] = useState(false);
  const [validation, setValidation] = useState('');
  const returnFocus = useReturnFocus();
  async function submit() {
    if (!staff && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setValidation('Enter an email address.');
    if (role === 'product-owner' && !productIds.length) return setValidation('Pick at least one product.');
    setPending(true); setProblem(undefined); setValidation('');
    try {
      const body = { role, ...(role === 'product-owner' ? { productIds } : {}) };
      const result = staff
        ? await api.PUT('/v1/admin/staff/{userId}', { params: { path: { userId: staff.userId } }, body })
        : await api.POST('/v1/admin/staff', { body: { email: email.trim(), ...body } });
      if (result.error) setProblem(result.error);
      else { toast.success(staff ? `${staff.email} is now ${roleLabel(role)}` : `Added ${email.trim()} as ${roleLabel(role)}`); await onSaved(); }
    } catch { setProblem(networkProblem()); } finally { setPending(false); }
  }
  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open && !pending) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          className="dialog governance-dialog stack"
          aria-describedby={undefined}
          onEscapeKeyDown={(e) => { if (pending) e.preventDefault(); }}
          onCloseAutoFocus={returnFocus}
          onPointerDownOutside={(e) => { if (pending) e.preventDefault(); }}
        >
          <Dialog.Title>{staff ? `Change role for ${staff.email}` : 'Add staff member'}</Dialog.Title>
          {(problem || validation) && <div className="alert error" role="alert">{validation || errorMessage(problem)}</div>}
          {!staff && <label>Email<Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /><span className="muted">The person must already have a portal account.</span></label>}
          <label>Role<SelectField value={role} onChange={(e) => setRole(e.target.value as Staff['role'])}><option value="viewer">Viewer — view only</option><option value="product-owner">Product owner</option><option value="admin">Portal admin</option></SelectField></label>
          {role === 'product-owner' && <fieldset><legend>Products</legend><Input aria-label="Search products" placeholder="Search products…" value={productSearch} onChange={(e) => setProductSearch(e.target.value)} /><p className="muted">{productIds.length} selected</p><div className="picker-list">{products.filter((product) => product.name.toLowerCase().includes(productSearch.toLowerCase())).map((product) => <label key={product.id}><input type="checkbox" checked={productIds.includes(product.id)} onChange={(e) => setProductIds((ids) => e.target.checked ? [...ids, product.id] : ids.filter((id) => id !== product.id))} /> {product.name}</label>)}</div></fieldset>}
          <div className="actions"><Button variant="secondary" onClick={onClose} disabled={pending}>Cancel</Button><Button onClick={() => void submit()} disabled={pending}>{pending ? 'Saving…' : staff ? 'Save role' : 'Add staff member'}</Button></div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function RemoveStaff({ staff, own, onClose, onRemoved }: { staff: Staff; own: boolean; onClose: () => void; onRemoved: () => Promise<void> }) {
  const [problem, setProblem] = useState<Problem>();
  const [pending, setPending] = useState(false);
  const returnFocus = useReturnFocus();
  async function remove() {
    setPending(true);
    try {
      const result = await api.DELETE('/v1/admin/staff/{userId}', { params: { path: { userId: staff.userId } } });
      if (result.error) setProblem(result.error);
      else { toast.success(`Removed ${staff.email} from staff`); await onRemoved(); }
    } catch { setProblem(networkProblem()); } finally { setPending(false); }
  }
  return (
    <AlertDialog.Root open onOpenChange={(open) => { if (!open && !pending) onClose(); }}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="overlay" />
        <AlertDialog.Content
          className="dialog governance-dialog stack"
          onEscapeKeyDown={(e) => { if (pending) e.preventDefault(); }}
          onCloseAutoFocus={returnFocus}
        >
          <AlertDialog.Title>Remove {staff.email} from staff?</AlertDialog.Title>
          <AlertDialog.Description>They keep their portal account but lose access to the admin area. Their product assignments are removed.</AlertDialog.Description>
          {own && <p>You will lose access to this page.</p>}
          {problem && <div role="alert" className="alert error">{errorMessage(problem)}</div>}
          <div className="actions"><AlertDialog.Cancel asChild><Button variant="secondary" disabled={pending}>Cancel</Button></AlertDialog.Cancel><Button variant="destructive" disabled={pending} onClick={() => void remove()}>{pending ? 'Removing…' : 'Remove from staff'}</Button></div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

function roleLabel(role: Staff['role']) { return role === 'admin' ? 'Portal admin' : role === 'product-owner' ? 'Product owner' : 'Viewer'; }
