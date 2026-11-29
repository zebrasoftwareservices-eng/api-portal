// SPDX-License-Identifier: Apache-2.0
'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Badge, Button, EmptyState, Input, PageHeader, SelectField, Table, toast } from '@portal/ui';
import { api, networkProblem } from '../lib/client';
import type { Problem } from '../lib/types';
import { ProblemAlert } from './problem-alert';
import { AdminOnly } from './staff-access';

type Event = { id: string; occurredAt: string; actor?: string | null; actorRole: string; action: string; target: { label: string }; result: 'success' | 'failure' };
const actions = ['staff.role.set','staff.role.remove','settings.registration.update','settings.accounts.update','settings.mail.update','settings.tracing.update','registration.approve','registration.reject','gateway.create','gateway.update','gateway.delete','api.publish','api.update','api.delete','product.create','product.update','product.delete','plan.create','plan.update','plan.delete','product-access.grant','product-access.revoke','access-request.approve','access-request.reject','app.create','app.delete','key.create','key.regenerate','key.revoke','theme.publish','page.create','page.update','page.delete','navigation.update'] as const;
type AuditAction = (typeof actions)[number];
const labels: Record<string, string> = {
  'staff.role.set': 'Staff role changed', 'staff.role.remove': 'Staff removed',
  'settings.registration.update': 'Registration settings updated', 'registration.approve': 'Sign-up approved', 'registration.reject': 'Sign-up rejected',
  'key.revoke': 'Key revoked', 'api.publish': 'API published', 'plan.update': 'Plan updated',
};

export function AdminAuditLog() { return <AdminOnly><AuditLog /></AdminOnly>; }

function initial(name: string) { return typeof window === 'undefined' ? '' : new URLSearchParams(window.location.search).get(name) || ''; }

function AuditLog() {
  const [actor, setActor] = useState(() => initial('actor'));
  const [action, setAction] = useState<'' | AuditAction>(() => {
    const value = initial('action');
    return actions.includes(value as AuditAction) ? value as AuditAction : '';
  });
  const [from, setFrom] = useState(() => initial('from'));
  const [to, setTo] = useState(() => initial('to'));
  const [events, setEvents] = useState<Event[]>([]);
  const [cursor, setCursor] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<Problem>();
  const [exporting, setExporting] = useState(false);
  const request = useRef(0);
  const invalid = Boolean(from && to && from > to);
  const filtered = Boolean(actor || action || from || to);
  const query = useMemo(() => ({ ...(actor ? { actor } : {}), ...(action ? { action } : {}), ...(from ? { from } : {}), ...(to ? { to } : {}) }), [actor, action, from, to]);
  async function load(next?: string) {
    const id = ++request.current;
    if (next) setLoadingMore(true);
    else setLoading(true);
    setError(undefined);
    try {
      const result = await api.GET('/v1/admin/audit-log', { params: { query: { ...query, ...(next ? { cursor: next } : {}), limit: 50 } } });
      if (id !== request.current) return;
      if (result.error) setError(result.error);
      else { setEvents((old) => next ? [...old, ...result.data.entries] : result.data.entries); setCursor(result.data.nextCursor || undefined); }
    } catch { if (id === request.current) setError(networkProblem()); }
    finally { if (id === request.current) { setLoading(false); setLoadingMore(false); } }
  }
  useEffect(() => {
    if (invalid) return;
    const timer = setTimeout(() => {
      const params = new URLSearchParams(); Object.entries(query).forEach(([k,v]) => params.set(k, v));
      history.replaceState(null, '', `${location.pathname}${params.size ? `?${params}` : ''}`);
      void load();
    }, 300);
    return () => clearTimeout(timer);
  }, [query, invalid]);
  function clear() { setActor(''); setAction(''); setFrom(''); setTo(''); }
  async function exportCsv() {
    setExporting(true);
    try {
      const result = await api.GET('/v1/admin/audit-log.csv', { params: { query }, parseAs: 'text' });
      if (result.error) throw result.error;
      const blob = new Blob([String(result.data ?? '')], { type: 'text/csv;charset=utf-8' });
      const href = URL.createObjectURL(blob); const link = document.createElement('a');
      link.href = href; link.download = 'audit-log.csv'; document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(href), 0);
    } catch { toast.error("Couldn't export the audit log. Try again."); }
    finally { setExporting(false); }
  }
  return <div className="stack">
    <PageHeader title="Audit log" description="Every change made in this portal. Times are UTC." actions={<div><Button variant="outline" disabled={invalid || exporting} onClick={() => void exportCsv()}>{exporting ? 'Preparing…' : '↓ Export CSV'}</Button>{filtered && <div className="muted">Exports the filtered entries.</div>}</div>} />
    <div className="audit-filters">
      <label>Actor email<Input value={actor} onChange={(e) => setActor(e.target.value)} /></label>
      <label>Action<SelectField value={action} onChange={(e) => setAction(e.target.value as '' | AuditAction)}><option value="">All actions</option>{actions.map((value) => <option key={value} value={value}>{value}</option>)}</SelectField></label>
      <label>From<Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
      <label>To<Input type="date" value={to} aria-invalid={invalid} onChange={(e) => setTo(e.target.value)} />{invalid && <span className="error-text">End date must be on or after the start date.</span>}</label>
      {filtered && <Button variant="ghost" onClick={clear}>Clear</Button>}
    </div>
    <div className="sr-only" aria-live="polite">{events.length ? `${events.length} entries` : filtered ? 'No entries match these filters' : ''}</div>
    {loading ? <div className="skeleton" role="status">Loading audit log…</div> : error ? <ProblemAlert problem={error} message="Couldn't load the audit log." onRetry={() => void load()} /> : !events.length ? <EmptyState title={filtered ? 'No entries match these filters.' : 'No activity yet.'} description={filtered ? 'Try clearing one or more filters.' : 'Changes to staff, settings, APIs, products, apps and keys appear here.'} action={filtered ? <Button variant="secondary" onClick={clear}>Clear filters</Button> : undefined} /> : <>
      <Table className="governance-table"><caption className="sr-only">Audit log entries</caption><thead><tr><th scope="col">Time (UTC)</th><th scope="col">Actor</th><th scope="col">Action</th><th scope="col">Target</th><th scope="col">Result</th></tr></thead><tbody>{events.map((event) => <tr key={event.id}><td><time dateTime={event.occurredAt} className="mono">{formatUtc(event.occurredAt)}</time></td><td>{event.actor || 'Deleted user'}<div className="muted">{event.actorRole}</div></td><td><span className="mono">{event.action}</span><div className="muted">{labels[event.action] || event.action}</div></td><td>{event.target.label}</td><td><Badge className={event.result}>{event.result === 'success' ? '✓ Success' : '✕ Failure'}</Badge></td></tr>)}</tbody></Table>
      {cursor ? <Button variant="secondary" disabled={loadingMore} onClick={() => void load(cursor)}>{loadingMore ? 'Loading…' : 'Load more'}</Button> : <p className="muted">End of log</p>}
    </>}
  </div>;
}
function formatUtc(value: string) { return new Date(value).toISOString().replace('T', ' ').slice(0, 19); }
