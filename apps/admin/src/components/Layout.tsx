import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BadgeCheck, BarChart3, Briefcase, CreditCard, Flag, Inbox, LayoutDashboard, LifeBuoy, LogOut, MapPinned, Megaphone, Menu,
  Receipt, ScrollText, ShieldCheck, Star, Tags, UserCog, Users, Wallet, X, type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { canView, type ModuleKey } from '../lib/roles';
import { humanize } from '../lib/format';
import { Logo } from './Brand';

interface Item { key: ModuleKey; to: string; label: string; icon: LucideIcon }
const NAV: { title?: string; items: Item[] }[] = [
  { items: [
    { key: 'overview', to: '/', label: 'Overview', icon: LayoutDashboard },
    { key: 'analytics', to: '/analytics', label: 'Analytics', icon: BarChart3 },
  ] },
  { title: 'People', items: [
    { key: 'users', to: '/users', label: 'Users', icon: Users },
    { key: 'providers', to: '/providers', label: 'Professionals', icon: Briefcase },
    { key: 'verifications', to: '/verifications', label: 'Verification', icon: BadgeCheck },
    { key: 'people', to: '/people', label: 'People and places', icon: MapPinned },
  ] },
  { title: 'Care', items: [
    { key: 'support', to: '/support', label: 'Support desk', icon: LifeBuoy },
    { key: 'reports', to: '/reports', label: 'Reports', icon: Flag },
    { key: 'reviews', to: '/reviews', label: 'Reviews', icon: Star },
  ] },
  { title: 'Catalogue', items: [
    { key: 'categories', to: '/categories', label: 'Categories', icon: Tags },
    { key: 'requests', to: '/requests', label: 'Category requests', icon: Inbox },
    { key: 'promotions', to: '/promotions', label: 'Sponsored', icon: Megaphone },
  ] },
  { title: 'Money', items: [
    { key: 'subscriptions', to: '/subscriptions', label: 'Subscriptions', icon: Receipt },
    { key: 'payments', to: '/payments', label: 'Payments', icon: Wallet },
    { key: 'plans', to: '/plans', label: 'Plans', icon: CreditCard },
  ] },
  { title: 'Team', items: [
    { key: 'admins', to: '/admins', label: 'Admins', icon: UserCog },
    { key: 'audit', to: '/audit-logs', label: 'Activity log', icon: ScrollText },
  ] },
];

const row = (active: boolean) =>
  `flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors ${active ? 'bg-fill font-semibold text-ink' : 'text-subtle hover:bg-fill/60 hover:text-ink'}`;

export function Layout() {
  const { admin, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [open]);
  if (!admin) return null;
  const groups = NAV.map((g) => ({ ...g, items: g.items.filter((i) => canView(admin.role, i.key)) })).filter((g) => g.items.length);
  const icon = 'h-4 w-4 shrink-0';

  return (
    <div className="min-h-screen md:flex">
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-line bg-white px-4 md:hidden">
        <Logo size={28} />
        <button type="button" aria-expanded={open} aria-controls="sidebar" aria-label="Open menu" onClick={() => setOpen(true)} className="-mr-2 grid h-11 w-11 place-items-center rounded-lg hover:bg-fill"><Menu className="h-5 w-5" /></button>
      </header>
      {open && <div className="fixed inset-0 z-30 bg-ink/40 md:hidden" onClick={() => setOpen(false)} aria-hidden />}
      <aside
        id="sidebar"
        className={`${open ? 'flex' : 'hidden'} fixed inset-y-0 left-0 z-40 w-64 flex-col border-r border-line bg-white md:sticky md:top-0 md:z-auto md:flex md:h-screen md:w-60 md:shrink-0`}
      >
        <div className="flex h-16 shrink-0 items-center gap-2 px-5">
          <Logo size={28} />
          <span className="text-sm text-muted">Admin</span>
          <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="-mr-2 ml-auto grid h-11 w-11 place-items-center rounded-lg hover:bg-fill md:hidden"><X className="h-5 w-5" /></button>
        </div>
        <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 pb-4 [scrollbar-color:theme(colors.strong)_transparent] [scrollbar-width:thin]">
          {groups.map((g, i) => (
            <div key={g.title ?? i} className={i ? 'mt-4' : ''}>
              {g.title && <h2 className="mb-1 px-2.5 font-sans text-xs font-medium text-muted">{g.title}</h2>}
              <ul className="space-y-0.5">
                {g.items.map(({ key, to, label, icon: Icon }) => (
                  <li key={key}><NavLink to={to} end={to === '/'} className={({ isActive }) => row(isActive)}><Icon className={icon} strokeWidth={1.75} aria-hidden />{label}</NavLink></li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="flex shrink-0 items-center gap-1 border-t border-line p-3">
          <div className="min-w-0 flex-1 px-2.5">
            <div className="truncate text-sm font-semibold">{admin.name}</div>
            <div className="truncate text-xs text-muted">{humanize(admin.role)}</div>
          </div>
          <NavLink to="/account/password" aria-label="Password and security" title="Password and security" className={({ isActive }) => `grid h-9 w-9 place-items-center rounded-lg hover:bg-fill ${isActive ? 'bg-fill' : 'text-subtle'}`}><ShieldCheck className={icon} strokeWidth={1.75} /></NavLink>
          <button type="button" onClick={logout} aria-label="Sign out" title="Sign out" className="grid h-9 w-9 place-items-center rounded-lg text-subtle hover:bg-fill"><LogOut className={icon} strokeWidth={1.75} /></button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-6 md:px-8 md:py-8">
        <div className="mx-auto max-w-[1400px]"><Outlet /></div>
      </main>
    </div>
  );
}
