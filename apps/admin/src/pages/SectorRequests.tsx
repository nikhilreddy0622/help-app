import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errMsg, handleAuthError } from '../lib/api';
import { get, str } from '../lib/format';
import { Button, Field, Input, Modal, PageHeader, Select, useActions } from '../components/ui';
import { useAuth } from '../lib/auth';
import { can } from '../lib/roles';
import { ListView } from '../components/ListView';
import { col } from '../components/cols';
import type { AdminRow } from '@help/api-client';

/** People asking for a sector/category that is not listed (from the app, website, and "Others" at sign-up). */
function AddModal({ row, onClose }: { row: AdminRow; onClose: () => void }) {
  const { toast } = useActions();
  const qc = useQueryClient();
  const cats = useQuery({ queryKey: ['categories'], queryFn: () => api.admin.categories().catch((e) => { handleAuthError(e); throw e; }) });
  const mains = (cats.data ?? []).filter((c) => !c.parentId).sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  const [name, setName] = useState(String(get(row, 'name') ?? ''));
  const [parentId, setParentId] = useState(String(get(row, 'parentId') ?? ''));
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      const r = await api.admin.resolveSectorRequest(row.id, { decision: 'ADD', name: name.trim(), parentId: parentId || undefined });
      toast('success', r.handled > 1 ? `Added. ${r.handled} requests for it were closed.` : 'Added to categories');
      await qc.invalidateQueries();
      onClose();
    } catch (e) { handleAuthError(e); toast('error', errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <Modal open title="Add as a category" onClose={onClose}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} disabled={name.trim().length < 2} onClick={save}>Add category</Button></>}>
      <Field label="Name">{(id) => <Input id={id} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />}</Field>
      <Field label="Put it under" hint="Leave empty to make it a new main sector">{(id) => (
        <Select id={id} value={parentId} onChange={(e) => setParentId(e.target.value)}>
          <option value="">New main sector</option>
          {mains.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
      )}</Field>
    </Modal>
  );
}

export function SectorRequests() {
  const { run } = useActions();
  const { admin } = useAuth();
  const [adding, setAdding] = useState<AdminRow | null>(null);
  return (
    <>
      <PageHeader title="Category requests" subtitle="Work people asked us to add. Adding one closes every request with the same name." />
      <ListView
        id="sector-requests"
        fetcher={(q) => api.admin.sectorRequests(q)}
        search="Search requested work"
        initialFilters={{ status: 'OPEN' }}
        filters={[{ name: 'status', label: 'Status', options: [{ value: 'OPEN', label: 'Waiting' }, { value: 'ADDED', label: 'Added' }, { value: 'DECLINED', label: 'Declined' }] }]}
        columns={[col.name('Requested work'), col.text('Under', 'parentName'), col.text('Note', 'note'), col.text('From', 'userName'), col.text('Contact', 'userContact'), col.text('City', 'city'), col.status(), col.date('Asked')]}
        actions={(r) => get(r, 'status') !== 'OPEN' || !can(admin?.role, 'resolveRequests') ? null : (
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="primary" onClick={() => setAdding(r)}>Add</Button>
            <Button size="sm" variant="danger" onClick={() => run({ title: 'Decline request', description: `Decline "${str(get(r, 'name'))}"? The person keeps their profile.`, confirmLabel: 'Decline', danger: true, noteLabel: 'Reason (optional)', success: 'Request declined' },
              (note) => api.admin.resolveSectorRequest(r.id, { decision: 'DECLINE', note: note || undefined }))}>Decline</Button>
          </div>
        )}
      />
      {adding && <AddModal row={adding} onClose={() => setAdding(null)} />}
    </>
  );
}
