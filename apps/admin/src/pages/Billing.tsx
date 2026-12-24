import { api } from '../lib/api';
import { formatINR, get, humanize, num } from '../lib/format';
import { Button, PageHeader, useActions } from '../components/ui';
import { useAuth } from '../lib/auth';
import { can } from '../lib/roles';
import { ListView } from '../components/ListView';
import { col } from '../components/cols';

const opts = (vals: string[]) => vals.map((v) => ({ value: v, label: humanize(v) }));

export function Subscriptions() {
  const { run } = useActions();
  const { admin } = useAuth();
  return (
    <>
      <PageHeader title="Subscriptions" subtitle="Who is paying, for which plan, and until when" />
      <ListView
        id="subscriptions"
        fetcher={(q) => api.admin.subscriptions(q)}
        search="Search professional"
        filters={[{ name: 'status', label: 'Status', options: opts(['ACTIVE', 'PENDING', 'PAST_DUE', 'HALTED', 'CANCELLED', 'EXPIRED']) }]}
        columns={[
          col.name('Professional', 'provider.displayName', 'providerName', 'provider.name', 'displayName'),
          col.text('Plan', 'planName', 'plan'),
          col.status(),
          col.money('Price', 'pricePaise'),
          col.day('Paid until', 'currentPeriodEnd'),
          col.day('Started', 'createdAt'),
        ]}
        initialFilters={new URLSearchParams(location.search).get('status') ? { status: new URLSearchParams(location.search).get('status')! } : undefined}
        actions={!can(admin?.role, 'reconcile') ? undefined : (r) => (
          <Button size="sm" onClick={() => run({ title: 'Check with Razorpay', description: 'Ask Razorpay for the latest state and update this subscription. Access changes only if Razorpay confirms it.', confirmLabel: 'Check now', success: 'Checked with Razorpay' }, () => api.admin.reconcileSubscription(r.id))}>Check payment</Button>
        )}
      />
    </>
  );
}

const PAID = /^(CAPTURED|PAID|SUCCESS|SUCCEEDED|AUTHORIZED)$/;

export function Payments() {
  return (
    <>
      <PageHeader title="Payments" subtitle="Subscription payments from Razorpay" />
      <ListView
        id="payments"
        fetcher={(q) => api.admin.payments(q)}
        search="Search payment or professional"
        filters={[{ name: 'status', label: 'Status', options: opts(['CAPTURED', 'FAILED', 'REFUNDED', 'CREATED']) }]}
        columns={[
          col.text('Payment ID', 'razorpayPaymentId', 'gatewayPaymentId', 'reference', 'id'),
          col.name('Professional', 'provider.displayName', 'providerName', 'provider.name'),
          col.money(),
          col.status(),
          col.text('Failure reason', 'failureReason', 'errorDescription'),
          col.date('Date'),
        ]}
        footer={(rows) => {
          const paid = rows.filter((r) => PAID.test(String(get(r, 'status')).toUpperCase()));
          const failed = rows.filter((r) => String(get(r, 'status')).toUpperCase() === 'FAILED');
          const sum = (xs: typeof rows) => xs.reduce((a, r) => a + (num(get(r, 'amountPaise', 'amount')) ?? 0), 0);
          return (
            <div className="flex flex-wrap gap-x-8 gap-y-1">
              <span>Collected (loaded rows): <strong className="tabular-nums">{formatINR(sum(paid))}</strong> across {paid.length}</span>
              <span>Failed: <strong className="tabular-nums">{failed.length}</strong> ({formatINR(sum(failed))})</span>
              <span className="text-muted">Totals cover rows loaded so far.</span>
            </div>
          );
        }}
      />
    </>
  );
}
