import type { AdminRow } from '@help/api-client';
import { fmtDate, fmtDay, formatINR, get, num, str } from '../lib/format';
import { StatusBadge } from './ui';
import type { Column } from './ListView';

export const text = (r: AdminRow, ...keys: string[]) => str(get(r, ...keys));

export const col = {
  name: (header = 'Name', ...keys: string[]): Column => ({
    header,
    cell: (r) => <span className="font-medium">{text(r, ...(keys.length ? keys : ['name', 'displayName', 'title']))}</span>,
  }),
  contact: (): Column => ({
    header: 'Contact',
    cell: (r) => {
      const lines = [get(r, 'email', 'user.email'), get(r, 'phone', 'user.phone')].filter(Boolean).map(String);
      return lines.length ? <div className="leading-tight">{lines.map((l, i) => <div key={l} className={i ? 'text-xs text-muted' : 'tabular-nums'}>{l}</div>)}</div> : '-';
    },
  }),
  text: (header: string, ...keys: string[]): Column => ({ header, cell: (r) => text(r, ...keys) }),
  status: (header = 'Status', ...keys: string[]): Column => ({ header, cell: (r) => <StatusBadge value={get(r, ...(keys.length ? keys : ['status'])) } /> }),
  date: (header = 'Created', ...keys: string[]): Column => ({ header, cell: (r) => <span className="whitespace-nowrap text-subtle">{fmtDate(get(r, ...(keys.length ? keys : ['createdAt'])))}</span> }),
  day: (header: string, ...keys: string[]): Column => ({ header, cell: (r) => <span className="whitespace-nowrap text-subtle">{fmtDay(get(r, ...keys))}</span> }),
  money: (header = 'Amount', ...keys: string[]): Column => ({
    header,
    className: 'text-right',
    cell: (r) => {
      const n = num(get(r, ...(keys.length ? keys : ['amountPaise', 'pricePaise', 'amount'])));
      return <span className="tabular-nums">{n === undefined ? '-' : formatINR(n)}</span>;
    },
  }),
};

