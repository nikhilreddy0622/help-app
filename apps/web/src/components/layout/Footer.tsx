import { Link } from 'react-router-dom';
import { BRAND } from '@help/ui-tokens';
import { LEGAL_COMPANY, LEGAL_CONTACT } from '@help/domain';
import { StoreLinks } from '../brand/StoreLinks';
import { Logo } from '../brand/Brand';

const cols: { title: string; links: [string, string][] }[] = [
  { title: 'Discover', links: [['/search', 'Find professionals'], ['/services/healthcare-medical', 'Healthcare'], ['/services/home-services-repair', 'Home repair'], ['/services/education-teaching', 'Teaching'], ['/services', 'All categories']] },
  { title: 'Professionals', links: [['/for-professionals', 'Pricing and plans'], ['/pro/onboarding', 'Create your profile'], ['/pro', 'Professional area']] },
  { title: 'Help', links: [['/blog', 'Blog'], ['/help', 'Help centre'], ['/support', 'Contact support'], ['/support/new', 'Report a problem']] },
  { title: 'Legal', links: [['/legal/terms', 'Terms of use'], ['/legal/privacy', 'Privacy (DPDP)'], ['/legal/cancellation-refund', 'Cancellation and refund'], ['/legal/grievance', 'Grievance officer'], ['/delete-account', 'Delete your account']] },
];

export function Footer() {
  return (
    <footer className="mt-20 border-t md:mt-28 border-line bg-white">
      <div className="container-page grid grid-cols-2 gap-x-6 gap-y-10 py-12 lg:grid-cols-[1.7fr_1fr_1fr_1fr_1.2fr]">
        <div className="col-span-2 lg:col-span-1">
          <Logo />
          <p className="mt-3 max-w-xs text-[15px] text-subtle">{BRAND.tagline}. Free for customers.</p>
          <StoreLinks className="mt-5 lg:flex-col lg:items-start" />
        </div>
        {cols.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <h2 className="font-sans text-[15px] font-semibold tracking-normal text-ink">{c.title}</h2>
            <ul className="mt-3 space-y-2.5">{c.links.map(([to, label]) => <li key={to}><Link to={to} className="text-[15px] text-subtle hover:text-ink hover:underline">{label}</Link></li>)}</ul>
          </nav>
        ))}
      </div>
      <div className="container-page space-y-1 border-t border-divider py-5 text-center text-[13px] text-muted">
        <p>© {new Date().getFullYear()} {LEGAL_COMPANY.name}. All rights reserved.</p>
        <p>Registered office: {LEGAL_COMPANY.address}</p>
        <p className="tabular-nums">CIN {LEGAL_COMPANY.cin} · GSTIN {LEGAL_COMPANY.gstin} · {LEGAL_CONTACT.email}</p>
      </div>
    </footer>
  );
}
