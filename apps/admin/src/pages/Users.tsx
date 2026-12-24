import { api } from '../lib/api';
import { get } from '../lib/format';
import { useState } from 'react';
import { useAuth } from '../lib/auth';
import { can } from '../lib/roles';
import { Button, Input, PageHeader, useActions } from '../components/ui';
import { ListView, useDebounced } from '../components/ListView';
import { col } from '../components/cols';

export function Users() {
  const { run } = useActions();
  const { admin } = useAuth();
  const [city, setCity] = useState(() => new URLSearchParams(location.search).get('city') ?? '');
  const dcity = useDebounced(city.trim());
  return (
    <>
      <PageHeader title="Users" subtitle="Everyone with an account: who they are, what they do and where they are" />
      <ListView
        id="users"
        fetcher={(q) => api.admin.users(q)}
        search="Search name, email or phone"
        initialSearch={new URLSearchParams(location.search).get('q') ?? ''}
        toolbarExtra={<div className="w-40"><Input aria-label="Filter by city" placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} /></div>}
        fixedParams={{ city: dcity || undefined }}
        initialFilters={new URLSearchParams(location.search).get('role') ? { role: new URLSearchParams(location.search).get('role')! } : undefined}
        filters={[
          { name: 'status', label: 'Status', options: [{ value: 'ACTIVE', label: 'Active' }, { value: 'SUSPENDED', label: 'Suspended' }, { value: 'DELETED', label: 'Deleted' }] },
          { name: 'role', label: 'Type', options: [{ value: 'CUSTOMER', label: 'Customers' }, { value: 'PROVIDER', label: 'Professionals' }] },
        ]}
        columns={[col.name(), col.contact(), col.text('Type', 'role'), col.text('Work', 'work'), col.text('Location', 'location'), col.text('Works in', 'workArea'), col.status(), col.day('Joined', 'createdAt')]}
        actions={(r) => {
          if (get(r, 'status') === 'DELETED') return null;
          const suspended = get(r, 'status') === 'SUSPENDED';
          const name = String(get(r, 'name', 'email') ?? 'this user');
          const erase = can(admin?.role, 'erase') && (
            <Button size="sm" variant="ghost" onClick={() => run({ title: 'Erase account', description: `Erase ${name}? Their profile, messages, photos and contact details are deleted for good. This cannot be undone. Use it only when they asked for it.`, confirmLabel: 'Erase for good', danger: true, noteLabel: 'Reason', noteRequired: true, success: 'Account erased' }, (n) => api.admin.eraseUser(r.id, n ?? ''))}>Erase</Button>
          );
          return <span className="inline-flex gap-1">{suspended ? (
            <Button size="sm" onClick={() => run({ title: 'Reactivate user', description: `Reactivate ${name}? They will be able to sign in again.`, confirmLabel: 'Reactivate', noteLabel: 'Reason', success: 'User reactivated' }, (n) => api.admin.setUserStatus(r.id, 'ACTIVE', n || undefined))}>Reactivate</Button>
          ) : (
            <Button size="sm" variant="danger" onClick={() => run({ title: 'Suspend user', description: `Suspend ${name}? They will be signed out and blocked.`, confirmLabel: 'Suspend', danger: true, noteLabel: 'Reason', noteRequired: true, success: 'User suspended' }, (n) => api.admin.setUserStatus(r.id, 'SUSPENDED', n))}>Suspend</Button>
          )}{erase}</span>;
        }}
      />
    </>
  );
}
