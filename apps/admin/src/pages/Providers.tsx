import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import type { AdminRow } from '@help/api-client';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { can } from '../lib/roles';
import { fmtDay, get, humanize, num, str } from '../lib/format';
import { Button, Drawer, ErrorState, Field, Input, Modal, Notice, PageHeader, Skeleton, StatusBadge, useActions } from '../components/ui';
import { ListView } from '../components/ListView';
import { col } from '../components/cols';

export const SPONSOR_NOTE = 'Sponsored professionals are shown with a visible "Sponsored" label to customers. Sponsorship never changes verification badges or ratings.';

export const isHidden = (r: AdminRow) => get(r, 'status') === 'HIDDEN' || get(r, 'hidden') === true || get(r, 'isHidden') === true;
export const sponsoredUntil = (r: AdminRow) => get(r, 'sponsoredUntil', 'sponsoredTill');

export function useProviderActions() {
  const { run } = useActions();
  const [sponsorFor, setSponsorFor] = useState<AdminRow | null>(null);
  const toggleHidden = (r: AdminRow) => {
    const name = str(get(r, 'displayName', 'name'));
    const hide = !isHidden(r);
    run(
      { title: hide ? 'Hide professional' : 'Unhide professional', description: hide ? `Hide ${name} from discovery and search.` : `Make ${name} visible again.`, confirmLabel: hide ? 'Hide' : 'Unhide', danger: hide, noteLabel: 'Reason', noteRequired: hide, success: hide ? 'Professional hidden' : 'Professional visible again' },
      (n) => api.admin.setProviderVisibility(r.id, hide, n || undefined),
    );
  };
  const removeSponsor = (r: AdminRow) =>
    run({ title: 'Remove sponsorship', description: `End sponsorship for ${str(get(r, 'displayName', 'name'))} immediately.`, confirmLabel: 'Remove', danger: true, success: 'Sponsorship removed' }, () => api.admin.setSponsored(r.id, null));
  const modal = <SponsorModal row={sponsorFor} onClose={() => setSponsorFor(null)} />;
  return { toggleHidden, removeSponsor, openSponsor: setSponsorFor, modal };
}

function SponsorModal({ row, onClose }: { row: AdminRow | null; onClose: () => void }) {
  const { run } = useActions();
  const [date, setDate] = useState('');
  if (!row) return null;
  const today = new Date().toISOString().slice(0, 10);
  const submit = () => {
    const until = new Date(`${date}T23:59:59`).toISOString();
    const r = row;
    onClose();
    run(
      { title: 'Sponsor professional', description: <div className="space-y-3"><p>Sponsor {str(get(r, 'displayName', 'name'))} until {fmtDay(until)}.</p><Notice tone="info">{SPONSOR_NOTE}</Notice></div>, confirmLabel: 'Sponsor', success: 'Sponsorship saved' },
      () => api.admin.setSponsored(r.id, until),
    );
  };
  return (
    <Modal open title="Sponsor professional" onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!date} onClick={submit}>Continue</Button></>}>
      <Notice tone="info">{SPONSOR_NOTE}</Notice>
      <Field label="Sponsor until">{(id) => <Input id={id} type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
    </Modal>
  );
}

function Detail({ id }: { id: string }) {
  const q = useQuery({ queryKey: ['provider', id], queryFn: () => api.admin.provider(id) });
  if (q.isPending) return <div className="space-y-3"><Skeleton className="h-5" /><Skeleton className="h-5" /><Skeleton className="h-5" /></div>;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  const r = q.data;
  const yes = (k: string) => get(r, k) === true;
  const rating = num(get(r, 'ratingAvg'));
  const pending = num(get(r, 'pendingVerifications')) ?? 0;
  const rows: [string, ReactNode][] = [
    ['Status', <StatusBadge key="s" value={get(r, 'status')} />],
    ['In search', yes('isDiscoverable') ? 'Yes' : yes('hiddenByAdmin') ? 'No, hidden by the team' : yes('isPaused') ? 'No, they paused it' : 'No'],
    ['Work', str(get(r, 'category'))],
    ['City', str(get(r, 'city'))],
    ['Email', str(get(r, 'email'))],
    ['Phone', str(get(r, 'phone'))],
    ['Subscription', get(r, 'subscriptionStatus') ? <StatusBadge key="b" value={get(r, 'subscriptionStatus')} /> : 'None'],
    ['Verified', [yes('identityVerified') && 'Identity', yes('qualificationVerified') && 'Qualification'].filter(Boolean).join(', ') || 'Not yet'],
    ...(pending ? [['Waiting', <Link key="w" to="/verifications" className="underline decoration-strong underline-offset-4 hover:decoration-ink">{pending} to verify</Link>] as [string, ReactNode]] : []),
    ['Rating', rating === undefined ? 'No reviews' : `${rating.toFixed(1)} from ${str(get(r, 'ratingCount'))}`],
    ['Sponsored', sponsoredUntil(r) ? `Until ${fmtDay(sponsoredUntil(r))}` : 'No'],
    ['Joined', fmtDay(get(r, 'createdAt'))],
  ];
  return (
    <div className="space-y-4 text-sm">
      {!!get(r, 'headline') && <p className="font-medium">{str(get(r, 'headline'))}</p>}
      {!!get(r, 'bio') && <p className="whitespace-pre-wrap text-subtle">{str(get(r, 'bio'))}</p>}
      <dl className="divide-y divide-line border-y border-line">
        {rows.map(([k, v]) => <div key={k} className="grid grid-cols-3 gap-4 py-2.5"><dt className="text-muted">{k}</dt><dd className="col-span-2 break-words">{v}</dd></div>)}
      </dl>
      {yes('isDiscoverable') && !!get(r, 'slug') && <a href={`https://www.helpbharath.com/professionals/${str(get(r, 'slug'))}`} target="_blank" rel="noopener noreferrer" className="inline-block font-medium underline decoration-strong underline-offset-4 hover:decoration-ink">See the public profile<span className="sr-only"> (opens in new tab)</span></a>}
    </div>
  );
}

export function Providers() {
  const { admin } = useAuth();
  const hide = can(admin?.role, 'hideProvider');
  const sponsor = can(admin?.role, 'sponsor');
  const [params] = useSearchParams();
  const openId = params.get('open');
  const [sel, setSel] = useState<AdminRow | null>(openId ? { id: openId } : null);
  const pa = useProviderActions();
  const sponsorCell = (r: AdminRow) => { const u = sponsoredUntil(r); return u ? <span className="whitespace-nowrap">Until {fmtDay(u)}</span> : <span className="text-muted">-</span>; };
  return (
    <>
      <PageHeader title="Professionals" subtitle="Everyone who listed their work" />
      <ListView
        id="providers"
        fetcher={(q) => api.admin.providers(q)}
        search="Search name, city or phone"
        initialFilters={params.get('status') ? { status: params.get('status')! } : undefined}
        filters={[
          { name: 'status', label: 'Status', options: ['DRAFT', 'PUBLISHED', 'HIDDEN', 'SUSPENDED'].map((v) => ({ value: v, label: humanize(v) })) },
          { name: 'discoverable', label: 'In search', options: [{ value: 'true', label: 'In search' }, { value: 'false', label: 'Not in search' }] },
          { name: 'subscription', label: 'Subscription', options: ['ACTIVE', 'PAST_DUE', 'HALTED', 'CANCELLED', 'EXPIRED', 'NONE'].map((v) => ({ value: v, label: humanize(v) })) },
        ]}
        columns={[
          col.name('Name', 'displayName', 'name'), col.text('Work', 'category'), col.text('City', 'city'), col.contact(), col.status(),
          { header: 'In search', cell: (r) => (get(r, 'isDiscoverable') === true ? 'Yes' : <span className="text-muted">No</span>) },
          col.status('Subscription', 'subscriptionStatus', 'subscription.status'),
          { header: 'Sponsored', cell: sponsorCell },
        ]}
        onRowClick={setSel}
        actions={hide || sponsor ? (r) => (
          <>
            {hide && <Button size="sm" onClick={() => pa.toggleHidden(r)}>{isHidden(r) ? 'Unhide' : 'Hide'}</Button>}
            {sponsor && <Button size="sm" onClick={() => pa.openSponsor(r)}>Sponsor</Button>}
          </>
        ) : undefined}
      />
      <Drawer open={!!sel} title={sel ? str(get(sel, 'displayName', 'name') ?? 'Professional') : ''} onClose={() => setSel(null)}>
        {sel && (
          <>
            {(hide || sponsor) && (
              <div className="flex flex-wrap gap-2">
                {hide && get(sel, 'status') !== undefined && <Button size="sm" onClick={() => pa.toggleHidden(sel)}>{isHidden(sel) ? 'Unhide' : 'Hide'}</Button>}
                {sponsor && <Button size="sm" onClick={() => pa.openSponsor(sel)}>Sponsor</Button>}
                {sponsor && !!sponsoredUntil(sel) && <Button size="sm" variant="danger" onClick={() => pa.removeSponsor(sel)}>Remove sponsorship</Button>}
              </div>
            )}
            <Detail id={sel.id} />
          </>
        )}
      </Drawer>
      {pa.modal}
    </>
  );
}
