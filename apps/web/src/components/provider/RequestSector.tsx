import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { PlusCircle } from 'lucide-react';
import { SectorRequestSchema } from '@help/validation';
import { useApi } from '../../lib/api';
import { useAuth } from '../../state/AuthContext';
import { Modal } from '../ui/Modal';
import { Input, Textarea } from '../ui/Field';
import { buttonClass } from '../ui/Button';

/** "Can't find your work?" (owner 2026-12-18): sends a request to the admin team to add the sector. */
export function RequestSector({ initial = '' }: { initial?: string }) {
  const api = useApi();
  const { me } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(initial);
  const [note, setNote] = useState('');
  const [err, setErr] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const start = () => {
    if (!me) { nav(`/login?next=${encodeURIComponent(loc.pathname)}`); return; }
    setName(initial); setNote(''); setErr(undefined); setSent(false); setOpen(true);
  };
  const submit = async () => {
    const r = SectorRequestSchema.safeParse({ name, note: note || undefined });
    if (!r.success) { setErr(r.error.issues[0]?.message); return; }
    setBusy(true);
    try { await api.categories.request(r.data); setSent(true); } catch (e) { setErr(e instanceof Error ? e.message : 'Could not send. Try again.'); } finally { setBusy(false); }
  };

  return (
    <>
      <button type="button" onClick={start} className="flex w-full items-center gap-3 rounded-2xl border border-line bg-white p-4 text-left hover:bg-surface-muted">
        <PlusCircle className="h-5 w-5 flex-none" aria-hidden />
        <span><span className="block font-semibold">Can't find your work?</span><span className="block text-sm text-subtle">Ask us to add it</span></span>
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={sent ? 'Request sent' : 'Ask us to add your work'}
        footer={sent
          ? <button type="button" className={buttonClass('primary')} onClick={() => setOpen(false)}>Done</button>
          : <button type="button" className={buttonClass('primary')} disabled={busy} onClick={() => void submit()}>{busy ? 'Sending…' : 'Send request'}</button>}>
        {sent ? (
          <p className="text-subtle">Thank you. Our team will look at "{name.trim()}" and add it if it fits. Till then you can pick the closest work or choose Others.</p>
        ) : (
          <div className="space-y-4">
            <Input label="Name of the work" value={name} maxLength={80} placeholder="e.g. Drone pilot" error={err} autoFocus onChange={(e) => { setName(e.target.value); setErr(undefined); }} />
            <Textarea label="Anything else? (optional)" value={note} maxLength={300} placeholder="What this work is, where it is common" onChange={(e) => setNote(e.target.value)} />
          </div>
        )}
      </Modal>
    </>
  );
}
