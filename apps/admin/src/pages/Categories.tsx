import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, Plus } from 'lucide-react';
import { ApiError } from '@help/api-client';
import { api, errMsg, handleAuthError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { can } from '../lib/roles';
import { Button, Card, EmptyState, ErrorState, Field, Input, Modal, PageHeader, Select, StatusBadge, TableSkeleton, useActions } from '../components/ui';

interface Cat { id: string; name: string; slug: string; icon: string | null; parentId: string | null; isActive: boolean; sortOrder: number }
const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
const byOrder = (a: Cat, b: Cat) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name);

function CategoryForm({ cat, parentId: initialParent, mains, onClose }: { cat: Cat | null; parentId: string; mains: Cat[]; onClose: () => void }) {
  const { toast } = useActions();
  const qc = useQueryClient();
  const [name, setName] = useState(cat?.name ?? '');
  const [slug, setSlug] = useState(cat?.slug ?? '');
  const [icon, setIcon] = useState(cat?.icon ?? '');
  const [parentId, setParentId] = useState(cat ? cat.parentId ?? '' : initialParent);
  const [sortOrder, setSortOrder] = useState(String(cat?.sortOrder ?? 0));
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      const body = { name: name.trim(), slug: slug.trim(), icon: icon.trim() || undefined, parentId: parentId || (cat ? null : undefined), sortOrder: parseInt(sortOrder, 10) || 0 };
      if (cat) await api.admin.updateCategory(cat.id, body);
      else await api.admin.createCategory({ ...body, isActive: true });
      toast('success', cat ? 'Category updated' : 'Category added');
      await qc.invalidateQueries();
      onClose();
    } catch (e) { handleAuthError(e); toast('error', errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <Modal open title={cat ? 'Edit category' : 'Add category'} onClose={onClose}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} disabled={name.trim().length < 2 || !/^[a-z0-9-]{2,60}$/.test(slug)} onClick={save}>Save</Button></>}>
      <Field label="Name">{(id) => <Input id={id} value={name} maxLength={60} onChange={(e) => { setName(e.target.value); if (!cat) setSlug(slugify(e.target.value)); }} />}</Field>
      <Field label="Put it under" hint="Leave empty for a main sector">{(id) => (
        <Select id={id} value={parentId} onChange={(e) => setParentId(e.target.value)}>
          <option value="">Main sector</option>
          {mains.filter((m) => m.id !== cat?.id).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </Select>
      )}</Field>
      <Field label="Web address name" hint="Lowercase letters, numbers and hyphens">{(id) => <Input id={id} value={slug} onChange={(e) => setSlug(e.target.value)} />}</Field>
      <Field label="Icon name (optional)">{(id) => <Input id={id} value={icon} maxLength={40} onChange={(e) => setIcon(e.target.value)} />}</Field>
      <Field label="Order" hint="Lower numbers appear first">{(id) => <Input id={id} type="number" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />}</Field>
    </Modal>
  );
}

/** Shown when a category cannot be removed because people are registered under it. */
function InUse({ info, onHide, onClose }: { info: { cat: Cat; message: string }; onHide: () => void; onClose: () => void }) {
  return (
    <Modal open title="Cannot remove this category" onClose={onClose}
      footer={<>{info.cat.isActive ? <Button onClick={onHide}>Hide it instead</Button> : null}<Button variant="primary" onClick={onClose}>OK</Button></>}>
      <p className="text-sm">{info.message}</p>
      <p className="mt-3 text-sm text-subtle">Hiding keeps everyone's profile safe. The category stops showing to new people, and you can show it again any time.</p>
    </Modal>
  );
}

export function Categories() {
  const { run, toast } = useActions();
  const { admin } = useAuth();
  const edit = can(admin?.role, 'editCategories');
  const qc = useQueryClient();
  const [form, setForm] = useState<{ cat: Cat | null; parentId: string } | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [term, setTerm] = useState('');
  const [inUse, setInUse] = useState<{ cat: Cat; message: string } | null>(null);
  const q = useQuery({ queryKey: ['categories'], queryFn: () => api.admin.categories().catch((e) => { handleAuthError(e); throw e; }) });
  const usage = useQuery({ queryKey: ['category-usage'], queryFn: () => api.admin.categoryUsage().catch(() => ({} as Record<string, number>)) });
  const all = (q.data ?? []) as Cat[];
  const mains = useMemo(() => all.filter((c) => !c.parentId).sort(byOrder), [all]);
  const t = term.trim().toLowerCase();
  const subsOf = (id: string) => all.filter((c) => c.parentId === id && (!t || c.name.toLowerCase().includes(t))).sort(byOrder);
  const shown = mains.filter((m) => !t || m.name.toLowerCase().includes(t) || subsOf(m.id).length);
  const people = (id: string) => usage.data?.[id] ?? 0;

  const toggle = (c: Cat) => run(
    { title: c.isActive ? 'Hide category' : 'Show category', description: c.isActive ? `${c.name} stops showing to new people. Profiles already in it stay.` : `${c.name} will show again.`, confirmLabel: c.isActive ? 'Hide' : 'Show', danger: c.isActive, success: c.isActive ? 'Category hidden' : 'Category shown' },
    () => api.admin.updateCategory(c.id, { isActive: !c.isActive }),
  );
  const remove = (c: Cat) => {
    const n = people(c.id);
    if (n > 0) { setInUse({ cat: c, message: `${n} ${n === 1 ? 'person is' : 'people are'} registered under ${c.name}. It cannot be removed.` }); return; }
    run({ title: 'Remove category', description: `Remove ${c.name}${c.parentId ? '' : ' and everything under it'}? Nobody is registered under it.`, confirmLabel: 'Remove', danger: true, success: 'Category removed' },
      async () => {
        try { await api.admin.deleteCategory(c.id); }
        catch (e) {
          if (e instanceof ApiError && e.code === 'CATEGORY_IN_USE') { setInUse({ cat: c, message: e.message }); void qc.invalidateQueries({ queryKey: ['category-usage'] }); return; }
          throw e;
        }
      });
  };

  const row = (c: Cat, sub: boolean) => (
    <tr key={c.id} className={sub ? 'bg-fill' : ''}>
      <td className="px-4 py-3">
        {sub ? <span className="pl-7">{c.name}</span> : (
          <button type="button" className="flex items-center gap-2 font-semibold" onClick={() => setOpen(open === c.id ? null : c.id)} aria-expanded={open === c.id || !!t}>
            {open === c.id || t ? <ChevronDown className="h-4 w-4" aria-hidden /> : <ChevronRight className="h-4 w-4" aria-hidden />}{c.name}
            <span className="font-normal text-muted">· {all.filter((x) => x.parentId === c.id).length}</span>
          </button>
        )}
      </td>
      <td className="px-4 py-3 tabular-nums">{people(c.id).toLocaleString('en-IN')}</td>
      <td className="px-4 py-3"><StatusBadge value={c.isActive ? 'ACTIVE' : 'HIDDEN'} /></td>
      <td className="px-4 py-3">
        {edit && <div className="flex justify-end gap-2">
          {!sub ? <Button size="sm" onClick={() => setForm({ cat: null, parentId: c.id })}><Plus className="h-4 w-4" aria-hidden />Add under</Button> : null}
          <Button size="sm" onClick={() => setForm({ cat: c, parentId: c.parentId ?? '' })}>Edit</Button>
          <Button size="sm" onClick={() => toggle(c)}>{c.isActive ? 'Hide' : 'Show'}</Button>
          <Button size="sm" variant="danger" onClick={() => remove(c)}>Remove</Button>
        </div>}
      </td>
    </tr>
  );

  return (
    <>
      <PageHeader title="Categories" subtitle={`${mains.length} sectors · ${all.length - mains.length} kinds of work`} actions={edit && <Button variant="primary" onClick={() => setForm({ cat: null, parentId: '' })}><Plus className="h-4 w-4" aria-hidden />Add sector</Button>} />
      <div className="mb-4"><Input aria-label="Search categories" placeholder="Search" value={term} onChange={(e) => setTerm(e.target.value)} className="max-w-xs" /></div>
      <Card>
        {q.isPending ? <TableSkeleton cols={4} /> : q.isError ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : shown.length === 0 ? <EmptyState title="No categories" hint={t ? 'Nothing matches.' : 'Add the first sector.'} /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-line">
                <tr><th scope="col" className="px-4 py-3">Name</th><th scope="col" className="px-4 py-3">People</th><th scope="col" className="px-4 py-3">Status</th><th scope="col" className="px-4 py-3 text-right">Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map((m) => [row(m, false), ...(open === m.id || t ? subsOf(m.id).map((s) => row(s, true)) : [])])}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {form && <CategoryForm key={form.cat?.id ?? `new-${form.parentId}`} cat={form.cat} parentId={form.parentId} mains={mains} onClose={() => setForm(null)} />}
      {inUse && <InUse info={inUse} onClose={() => setInUse(null)} onHide={() => { const c = inUse.cat; setInUse(null); api.admin.updateCategory(c.id, { isActive: false }).then(() => { toast('success', 'Category hidden'); void qc.invalidateQueries(); }, (e) => toast('error', errMsg(e))); }} />}
    </>
  );
}
