import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { get, humanize, str } from '../lib/format';
import { PageHeader } from '../components/ui';
import { ListView } from '../components/ListView';
import { col } from '../components/cols';

/** What staff see for each kind of record the log points at. */
export const AREAS: Record<string, string> = {
  User: 'User', ProviderProfile: 'Professional', Verification: 'Verification', Category: 'Category', SectorRequest: 'Category request', Review: 'Review', Report: 'Report',
  SupportTicket: 'Support ticket', Subscription: 'Subscription', SubscriptionPlan: 'Plan', AdminUser: 'Admin',
};
const ACTIONS: Record<string, string> = {
  ADMIN_SIGN_IN: 'Signed in', ADMIN_SIGN_OUT: 'Signed out', ADMIN_LOCKED: 'Locked out after wrong passwords', ADMIN_CODE_LOCKED: 'Locked out after wrong codes',
  ADMIN_2FA_ON: 'Turned on sign-in code', ADMIN_2FA_OFF: 'Turned off sign-in code', ADMIN_PASSWORD_CHANGE: 'Changed password',
  ADMIN_PASSWORD_RESET_REQUESTED: 'Asked for a password reset', ADMIN_PASSWORD_RESET: 'Reset password', ADMIN_CREATE: 'Added an admin',
  CATEGORY_CREATE: 'Added a category', CATEGORY_UPDATE: 'Changed a category', CATEGORY_HIDE: 'Hid a category', CATEGORY_DELETE: 'Removed a category',
  SECTOR_REQUEST_ADD: 'Added a requested category', SECTOR_REQUEST_DECLINE: 'Declined a category request',
  PLAN_CREATE: 'Added a plan', PLAN_UPDATE: 'Changed a plan', SUBSCRIPTION_RECONCILE: 'Checked a subscription',
  PROVIDER_HIDE: 'Hid a professional', PROVIDER_UNHIDE: 'Showed a professional again', PROVIDER_SPONSOR: 'Changed a sponsorship',
  VERIFICATION_APPROVED: 'Approved a document', VERIFICATION_REJECTED: 'Rejected a document',
  REPORT_RESOLVE: 'Closed a report', REVIEW_MODERATE: 'Changed a review', SUPPORT_REPLY: 'Replied to a ticket', SUPPORT_STATUS: 'Changed a ticket',
  USER_STATUS: 'Changed a user\u2019s access', USER_ERASE: 'Erased a user',
};
export const actionText = (a: unknown) => ACTIONS[String(a)] ?? humanize(String(a ?? '-'));
export const auditNote = (r: Record<string, unknown>) => get(r, 'after.reason', 'after.note', 'after.resolution');

export function AuditLogs() {
  return (
    <>
      <PageHeader title="Activity log" subtitle="Everything the team has done, newest first" />
      <ListView
        id="audit"
        fetcher={(q) => api.admin.auditLogs(q)}
        search="Search action or admin email"
        filters={[
          { name: 'targetType', label: 'Area', options: Object.entries(AREAS).map(([value, label]) => ({ value, label })) },
          { name: 'from', label: 'From', type: 'date' },
          { name: 'to', label: 'To', type: 'date' },
        ]}
        columns={[
          col.date('When'),
          col.text('Admin', 'adminEmail'),
          { header: 'Action', cell: (r) => <span className="font-medium">{actionText(get(r, 'action'))}</span> },
          { header: 'On', cell: (r) => {
            const type = String(get(r, 'targetType') ?? ''), id = String(get(r, 'targetId') ?? '');
            const to = type === 'User' ? `/users?q=${id}` : type === 'ProviderProfile' ? `/providers?open=${id}` : type === 'SupportTicket' ? `/support/${id}` : null;
            const label = AREAS[type] ?? str(type);
            return to && id ? <Link to={to} className="underline decoration-strong underline-offset-4 hover:decoration-ink">{label}</Link> : label;
          } },
          { header: 'Note', className: 'max-w-sm', cell: (r) => <span className="text-subtle">{str(auditNote(r))}</span> },
        ]}
      />
    </>
  );
}
