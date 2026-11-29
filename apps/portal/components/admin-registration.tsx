// SPDX-License-Identifier: Apache-2.0
'use client';
import { useEffect, useState } from 'react';
import { Badge, Button, Card, Input, PageHeader, Switch, toast } from '@portal/ui';
import { api } from '../lib/client';
import { useResource } from './use-resource';
import { ProblemAlert } from './problem-alert';
import { AdminOnly } from './staff-access';

type Settings = { requireApproval: boolean; privatePortal: boolean; allowedEmailDomains: string[]; fields: { company: boolean; useCase: boolean } };
const empty: Settings = { requireApproval: false, privatePortal: false, allowedEmailDomains: [], fields: { company: false, useCase: false } };

export function AdminRegistration() { return <AdminOnly><Registration /></AdminOnly>; }

function Registration() {
  const resource = useResource(() => api.GET('/v1/admin/settings/registration'));
  const [value, setValue] = useState<Settings>(empty);
  const [original, setOriginal] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  useEffect(() => { if (resource.data) { setValue(resource.data); setOriginal(JSON.stringify(resource.data)); } }, [resource.data]);
  const dirty = Boolean(original && JSON.stringify(value) !== original);
  useEffect(() => { const warn = (event: BeforeUnloadEvent) => { if (dirty) event.preventDefault(); }; addEventListener('beforeunload', warn); return () => removeEventListener('beforeunload', warn); }, [dirty]);
  async function save() {
    setSaving(true); setSaveError('');
    try {
      const result = await api.PUT('/v1/admin/settings/registration', { body: value });
      if (result.error) setSaveError(result.error.status === 400 ? `Check the domains: ${result.error.detail}` : "Couldn't save settings. Your changes are still here — try again.");
      else { setValue(result.data); setOriginal(JSON.stringify(result.data)); toast.success('Registration settings saved'); }
    } catch { setSaveError("Couldn't save settings. Your changes are still here — try again."); }
    finally { setSaving(false); }
  }
  return <div className="stack governance-form">
    <PageHeader title="Registration" description="Decide who can join this portal and what anonymous visitors can see." />
    {resource.loading ? <div className="skeleton" role="status">Loading registration settings…</div> : resource.error ? <ProblemAlert problem={resource.error} message="Couldn't load registration settings." onRetry={resource.reload} /> : <>
      {saveError && <div role="alert" className="alert error">{saveError}</div>}
      <Card className="stack"><h2>Who can join</h2><SwitchRow id="require-approval" label="Require approval for new sign-ups" description="New accounts wait in Sign-ups until a portal admin approves them. Existing accounts are not affected." checked={value.requireApproval} onChange={(checked) => setValue((v) => ({ ...v, requireApproval: checked }))} />
        <DomainListInput value={value.allowedEmailDomains} onChange={(domains) => setValue((v) => ({ ...v, allowedEmailDomains: domains }))} />
      </Card>
      <Card className="stack"><h2>Sign-up form</h2><label><input type="checkbox" checked={value.fields.company} onChange={(e) => setValue((v) => ({ ...v, fields: { ...v.fields, company: e.target.checked } }))} /> Ask for company <span className="muted">Required when on.</span></label><label><input type="checkbox" checked={value.fields.useCase} onChange={(e) => setValue((v) => ({ ...v, fields: { ...v.fields, useCase: e.target.checked } }))} /> Ask for use case <span className="muted">Required when on.</span></label></Card>
      <Card className="stack"><h2>Visibility</h2><SwitchRow id="private-portal" label="Private portal" description="Only signed-in users can see APIs, docs, pages and search. Sign-in and sign-up stay open." checked={value.privatePortal} onChange={(checked) => setValue((v) => ({ ...v, privatePortal: checked }))} />{value.privatePortal && !value.requireApproval && !value.allowedEmailDomains.length && <div className="alert warning" role="status">⚠ Anyone can still sign up and see your private docs. Turn on approval or add allowed email domains.</div>}</Card>
      <Button disabled={saving || !dirty} onClick={() => void save()}>{saving ? 'Saving…' : 'Save registration settings'}</Button>
    </>}
  </div>;
}

function SwitchRow({ id, label, description, checked, onChange }: { id: string; label: string; description: string; checked: boolean; onChange: (value: boolean) => void }) {
  return <div className="setting-row"><div><label htmlFor={id}><strong>{label}</strong></label><p id={`${id}-description`} className="muted">{description}</p></div><Switch id={id} checked={checked} aria-describedby={`${id}-description`} onCheckedChange={onChange} /></div>;
}

export function DomainListInput({ value, onChange, max = 50 }: { value: string[]; onChange: (value: string[]) => void; max?: number }) {
  const [input, setInput] = useState(''); const [error, setError] = useState('');
  function add() {
    const domain = input.trim().toLowerCase().replace(/^@/, '');
    if (!domain.includes('.') || /[\s/]/.test(domain)) return setError('Enter a domain like example.com');
    if (value.includes(domain)) document.getElementById(`domain-${domain}`)?.focus();
    else onChange([...value, domain]);
    setInput(''); setError('');
  }
  return <div className="stack"><label htmlFor="allowed-domain">Allowed email domains</label><div className="domain-list">{value.map((domain) => <Badge key={domain}>{domain} <button id={`domain-${domain}`} type="button" aria-label={`Remove ${domain}`} onClick={() => onChange(value.filter((item) => item !== domain))}>×</button></Badge>)}</div><div className="row"><Input id="allowed-domain" disabled={value.length >= max} placeholder="add a domain…" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} /><Button type="button" variant="secondary" disabled={value.length >= max} onClick={add}>Add</Button></div>{error && <span role="alert" className="error-text">{error}</span>}<span className="muted">{value.length >= max ? "You've reached the 50-domain limit." : 'Leave empty to allow any email. Subdomains must be added separately. Up to 50 domains.'}</span></div>;
}
