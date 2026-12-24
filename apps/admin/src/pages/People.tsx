import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api, handleAuthError } from '../lib/api';
import { Card, ErrorState, PageHeader, Skeleton } from '../components/ui';

type Row = { name: string; count: number };

/** A ranked list with thin bars: who is on help and where. */
function Ranked({ title, rows, link }: { title: string; rows: Row[]; link?: (name: string) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <Card className="p-5">
      <h2 className="mb-3 font-semibold">{title}</h2>
      {rows.length === 0 ? <p className="text-sm text-muted">No data yet.</p> : (
        <ol className="space-y-2.5">
          {rows.map((r) => (
            <li key={r.name} className="text-sm">
              <div className="flex justify-between gap-3">
                {link ? <Link to={link(r.name)} className="truncate hover:underline">{r.name}</Link> : <span className="truncate">{r.name}</span>}
                <span className="tabular-nums text-muted">{r.count.toLocaleString('en-IN')}</span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-fill"><div className="h-1.5 rounded-full bg-navy" style={{ width: `${(r.count / max) * 100}%` }} /></div>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

export function People() {
  const q = useQuery({ queryKey: ['people'], queryFn: () => api.admin.people().catch((e) => { handleAuthError(e); throw e; }) });
  const d = q.data;
  const stat = (label: string, v: number | undefined, to?: string) => {
    const body = <><div className="text-sm text-subtle">{label}</div>{v === undefined ? <Skeleton className="mt-2 h-8 w-20" /> : <div className="mt-2 font-display text-[26px] font-semibold leading-none tabular-nums text-navy">{v.toLocaleString('en-IN')}</div>}</>;
    return to ? <Link to={to} className="rounded-xl border border-line bg-white p-5 hover:border-brand">{body}</Link> : <div className="rounded-xl border border-line bg-white p-5">{body}</div>;
  };
  const ws = d?.workScopes ?? {};
  const cityLink = (c: string) => `/users?city=${encodeURIComponent(c)}`;
  return (
    <>
      <PageHeader title="People and places" subtitle="Who has joined and where they are from" />
      {q.isError ? <Card><ErrorState error={q.error} onRetry={() => void q.refetch()} /></Card> : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {stat('New people (30 days)', d?.newUsers30d, '/users')}
            {stat('New professionals (30 days)', d?.newProviders30d, '/users?role=PROVIDER')}
            {stat('Category requests waiting', d?.openSectorRequests, '/requests')}
            {stat('Work across states or India', d ? (ws.STATE ?? 0) + (ws.COUNTRY ?? 0) : undefined)}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Ranked title="Professionals by state" rows={d?.providerStates ?? []} />
            <Ranked title="Professionals by city" rows={d?.providerCities ?? []} link={cityLink} />
            <Ranked title="All people by city" rows={d?.userCities ?? []} link={cityLink} />
            <Ranked title="Most listed work" rows={d?.topCategories ?? []} />
          </div>
        </div>
      )}
    </>
  );
}
