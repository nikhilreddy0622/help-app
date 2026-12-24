import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AdminResetSchema } from '@help/validation';
import { api, errMsg } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Logo } from '../components/Brand';
import { Button, Card, Field, Input, PageHeader, useActions } from '../components/ui';

const passwordIssue = (pw: string): string | null => {
  const r = AdminResetSchema.shape.password.safeParse(pw);
  return r.success ? null : (r.error.issues[0]?.message ?? 'Invalid password');
};
const RULES = 'At least 10 characters, with a letter and a number.';

function Shell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-bg p-4">
      <div className="w-full max-w-sm space-y-4 rounded-lg border border-line bg-white p-8 shadow-sm">
        <Logo size={36} />
        <h1 className="text-xl font-bold">{title}</h1>
        {children}
      </div>
    </div>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try { await api.admin.forgotPassword(email.trim()); } catch { /* never reveal whether the account exists */ }
    setBusy(false); setDone(true);
  };
  return (
    <Shell title="Forgot password">
      {done ? <p role="status" className="text-sm text-subtle">If an account exists, we've emailed a reset link.</p> : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="Email">{(id) => <Input id={id} type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
          <Button type="submit" variant="primary" loading={busy} className="w-full">Send reset link</Button>
        </form>
      )}
      <p className="text-center text-sm"><Link to="/login" className="text-ink underline decoration-strong underline-offset-4 hover:decoration-ink">Back to sign in</Link></p>
    </Shell>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const issue = pw ? passwordIssue(pw) : null;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (token.length < 20) { setError('This reset link is invalid. Request a new one.'); return; }
    setBusy(true);
    try { await api.admin.resetPassword(token, pw); setDone(true); } catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  };
  return (
    <Shell title="Set a new password">
      {done ? <p role="status" className="text-sm text-subtle">Your password has been updated. You can now sign in.</p> : (
        <form onSubmit={submit} className="space-y-4">
          {error && <div role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">{error}</div>}
          <Field label="New password" hint={issue ?? RULES}>{(id) => <Input id={id} type="password" autoComplete="new-password" required value={pw} onChange={(e) => setPw(e.target.value)} />}</Field>
          <Field label="Confirm password" hint={confirm && confirm !== pw ? 'Passwords do not match' : undefined}>{(id) => <Input id={id} type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />}</Field>
          <Button type="submit" variant="primary" loading={busy} disabled={!pw || !!issue || pw !== confirm} className="w-full">Update password</Button>
        </form>
      )}
      <p className="text-center text-sm"><Link to="/login" className="text-ink underline decoration-strong underline-offset-4 hover:decoration-ink">Back to sign in</Link></p>
    </Shell>
  );
}

export function ChangePassword() {
  const { toast } = useActions();
  const [cur, setCur] = useState('');
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const issue = pw ? passwordIssue(pw) : null;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.admin.changePassword(cur, pw);
      toast('success', 'Password changed');
      setCur(''); setPw(''); setConfirm('');
    } catch (err) { toast('error', errMsg(err)); } finally { setBusy(false); }
  };
  return (
    <>
      <PageHeader title="Security" subtitle="Your password and sign-in code" />
      <Card className="max-w-md p-6">
        <form onSubmit={submit} className="space-y-4">
          <Field label="Current password">{(id) => <Input id={id} type="password" autoComplete="current-password" required value={cur} onChange={(e) => setCur(e.target.value)} />}</Field>
          <Field label="New password" hint={issue ?? RULES}>{(id) => <Input id={id} type="password" autoComplete="new-password" required value={pw} onChange={(e) => setPw(e.target.value)} />}</Field>
          <Field label="Confirm new password" hint={confirm && confirm !== pw ? 'Passwords do not match' : undefined}>{(id) => <Input id={id} type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />}</Field>
          <p className="text-xs text-muted">You will be signed out everywhere and sign in again with the new password.</p>
          <Button type="submit" variant="primary" loading={busy} disabled={!cur || !pw || !!issue || pw !== confirm}>Change password</Button>
        </form>
      </Card>
      <TwoFactor />
    </>
  );
}

/** Optional second step: a code by email at every sign-in. */
function TwoFactor() {
  const { toast } = useActions();
  const { admin, refresh } = useAuth();
  const [password, setPassword] = useState('');
  const [challenge, setChallenge] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const on = !!admin?.twoFactorEnabled;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (on) { refresh(await api.admin.disableTwoFactor(password)); toast('success', 'Sign-in code turned off'); }
      else if (challenge) { refresh(await api.admin.confirmTwoFactor(challenge, code)); setChallenge(null); setCode(''); toast('success', 'Sign-in code turned on'); }
      else setChallenge((await api.admin.startTwoFactor(password)).challengeId);
      setPassword('');
    } catch (err) { toast('error', errMsg(err)); } finally { setBusy(false); }
  };
  return (
    <Card className="mt-6 max-w-md p-6">
      <form onSubmit={submit} className="space-y-4">
        <h2 className="text-lg font-semibold">Sign-in code: {on ? 'on' : 'off'}</h2>
        <p className="text-sm text-subtle">{on ? 'We email you a code each time you sign in.' : 'Also ask for a code sent to your email each time you sign in. Recommended for everyone with access to people or payments.'}</p>
        {challenge && !on ? (
          <Field label={`Code sent to ${admin?.email ?? 'your email'}`}>{(id) => <Input id={id} key="code" inputMode="numeric" autoComplete="one-time-code" autoFocus required maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />}</Field>
        ) : (
          <Field label="Your password">{(id) => <Input id={id} key="pw" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
        )}
        <Button type="submit" variant={on ? 'secondary' : 'primary'} loading={busy} disabled={challenge && !on ? code.length !== 6 : !password}>{on ? 'Turn off' : challenge ? 'Turn on' : 'Email me a code'}</Button>
      </form>
    </Card>
  );
}
