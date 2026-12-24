import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api, handleAuthError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { canView, type ModuleKey } from '../lib/roles';
import { formatINR, fmtDate, get, str } from '../lib/format';
import { actionText, auditNote } from './AuditLogs';
import { Card, ErrorState, PageHeader, Skeleton } from '../components/ui';

export function Overview() {
  const { admin } = useAuth();
  const ov = useQuery({ queryKey: ['overview'], queryFn: () => api.admin.overview().catch((e) => { handleAuthError(e); throw e; }) });
  const showAudit = !!admin && canView(admin.role, 'audit');
  const act = useQuery({ queryKey: ['recent-activity'], enabled: showAudit, queryFn: () => api.admin.auditLogs({ limit: 8 }).catch((e) => { handleAuthError(e); throw e; }) });

  const o = ov.data;
  const n = (v: number | undefined) => v?.toLocaleString('en-IN');
  type Stat = { label: string; value: string | undefined; to: string; module: ModuleKey };
  const todo: (Omit<Stat, 'value'> & { count: number | undefined })[] = [
    { label: 'Verifications to check', count: o?.pendingVerifications, to: '/verifications', module: 'verifications' as const },
    { label: 'Open reports', count: o?.openReports, to: '/reports', module: 'reports' as const },
    { label: 'Failed payments in 7 days', count: o?.failedPayments7d, to: '/payments', module: 'payments' as const },
  ].filter((t) => !!admin && canView(admin.role, t.module));
  const stats: Stat[] = [
    { label: 'Users', value: n(o?.users), to: '/users', module: 'users' },
    { label: 'Professionals listed', value: n(o?.publishedProviders), to: '/providers?status=PUBLISHED', module: 'providers' },
    { label: 'Active subscriptions', value: n(o?.activeSubscriptions), to: '/subscriptions?status=ACTIVE', module: 'subscriptions' },
    { label: 'Monthly income', value: o ? formatINR(o.mrrPaise) : undefined, to: '/payments', module: 'payments' },
    { label: 'Chats in 30 days', value: n(o?.chats30d), to: '/analytics', module: 'analytics' },
  ];
  const notes = o ? [`${n(o.providers)} professionals registered in total`, `${n(o.pausedProviders)} paused their profile`] : [];

  return (
    <>
      <PageHeader title="Overview" subtitle="What needs you, and how Help Bharath is doing" />
      {ov.isError ? <Card><ErrorState error={ov.error} onRetry={() => void ov.refetch()} /></Card> : (
        <div className="space-y-6">
          {todo.length > 0 && (
            <section aria-label="Waiting for you" className="grid gap-3 sm:grid-cols-3">
              {todo.map((t) => (
                <Link key={t.label} to={t.to} className="flex items-center gap-4 rounded-xl border border-line bg-white p-4 transition-colors hover:border-strong">
                  <span className={`grid h-11 min-w-11 place-items-center rounded-lg px-2 font-display text-lg font-semibold tabular-nums ${t.count ? 'bg-marigold text-ink' : 'bg-fill text-muted'}`}>{t.count === undefined ? <Skeleton className="h-4 w-4" /> : n(t.count)}</span>
                  <span className="text-sm font-medium">{t.label}<span className="block font-normal text-muted">{t.count === undefined ? 'Loading' : t.count ? 'Open the list' : 'Nothing waiting'}</span></span>
                </Link>
              ))}
            </section>
          )}
          <Card>
            <dl className="grid grid-cols-2 lg:grid-cols-5 lg:divide-x lg:divide-line">
              {stats.map((s) => (
                <div key={s.label} className="p-5">
                  <dt className="text-sm text-muted">{s.label}</dt>
                  <dd className="mt-1 font-display text-[26px] font-semibold tabular-nums">
                    {s.value === undefined ? <Skeleton className="mt-2 h-7 w-20" /> : admin && canView(admin.role, s.module) ? <Link to={s.to} className="hover:underline">{s.value}</Link> : s.value}
                  </dd>
                </div>
              ))}
            </dl>
            {notes.length > 0 && <p className="border-t border-line px-5 py-3 text-sm text-muted">{notes.join(', ')}</p>}
          </Card>
        </div>
      )}
      {showAudit && (
        <Card className="mt-8">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="font-semibold">Recent activity</h2>
            <Link to="/audit-logs" className="text-sm font-semibold text-ink underline decoration-strong underline-offset-4 hover:decoration-ink">View all</Link>
          </div>
          {act.isPending ? <div className="space-y-3 p-4"><Skeleton className="h-4" /><Skeleton className="h-4" /><Skeleton className="h-4" /></div>
            : act.isError ? <ErrorState error={act.error} onRetry={() => void act.refetch()} />
            : act.data.items.length === 0 ? <p className="p-6 text-center text-sm text-muted">No recent activity.</p>
            : <ul className="divide-y divide-line">
                {act.data.items.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                    <span><span className="font-medium">{actionText(get(r, 'action'))}</span> <span className="text-muted">by {str(get(r, 'adminEmail'))}{auditNote(r) ? `: ${String(auditNote(r))}` : ''}</span></span>
                    <span className="text-xs text-muted">{fmtDate(get(r, 'createdAt'))}</span>
                  </li>
                ))}
              </ul>}
        </Card>
      )}
    </>
  );
}
