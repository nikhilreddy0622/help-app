import { useQuery } from '@tanstack/react-query';
import { BadgeCheck, MapPin, Users, Wallet } from 'lucide-react';
import { useApi } from '../lib/api';
import { Seo } from '../components/ui/Seo';
import { LinkButton } from '../components/ui/Button';
import { QueryBoundary, SkeletonList } from '../components/ui/States';
import { HelpCard } from '../components/brand/HelpCard';
import { PlanCard } from '../components/subscription/useSubscribe';

export default function ForProfessionals() {
  const api = useApi();
  const q = useQuery({ queryKey: ['plans'], queryFn: () => api.subscriptions.plans(), staleTime: 5 * 60_000 });
  return (
    <>
      <Seo title="For professionals: get your help card" description="Create a free profile, then subscribe to be discovered by customers near you. No commission on your jobs." path="/for-professionals" />
      <section className="relative overflow-hidden bg-ink">
        <div className="container-page grid gap-10 py-12 md:py-16 lg:grid-cols-[1.15fr_1fr] lg:items-center lg:gap-16">
          <div>
            <h1 className="text-[30px] md:text-[48px]" style={{ color: '#fff' }}>Get your help card and be recognised for your work</h1>
            <p className="mt-4 max-w-xl text-[#D8D0C3] md:text-lg">Make your profile for free. Choose a plan when you are ready to show in search. Keep every rupee you earn.</p>
            <LinkButton to="/pro/onboarding" size="lg" className="mt-8 !bg-marigold hover:brightness-105" style={{ color: '#17140F' }}>Create your profile</LinkButton>
          </div>
          <HelpCard cycle className="mx-auto max-w-[440px] ring-1 ring-white/15" />
        </div>
      </section>
      <div className="container-page space-y-16 pt-12 md:space-y-20 md:pt-16">
        <section aria-labelledby="get">
          <h2 id="get" className="text-2xl md:text-[32px]">What you get</h2>
          <dl className="mt-6 grid border-t border-line-strong md:grid-cols-2 md:gap-x-12">
            {[[Users, 'Be recognised', 'People near you find you by your name and your work.'], [BadgeCheck, 'Trust badges', 'Mobile, ID and qualification verification.'], [MapPin, 'Work anywhere', 'Around your area, across states or all of India.'], [Wallet, 'No commissions', 'People pay you directly. One flat plan.']].map(([I, t, d]) => {
              const Icon = I as typeof Users;
              return <div key={t as string} className="grid grid-cols-[24px_1fr] gap-x-4 border-b border-line py-5"><Icon className="mt-0.5 h-5 w-5 text-ink" strokeWidth={1.75} aria-hidden /><div><dt className="text-lg font-semibold leading-snug">{t as string}</dt><dd className="mt-1 text-base text-subtle">{d as string}</dd></div></div>;
            })}
          </dl>
        </section>
        <section aria-labelledby="pricing">
          <h2 id="pricing" className="text-2xl md:text-[32px]">Simple pricing</h2>
          <div className="mt-6 grid gap-8 lg:grid-cols-[2fr_1fr] lg:gap-12">
            <QueryBoundary query={q} skeleton={<SkeletonList rows={2} height="h-52" />} isEmpty={(d) => d.length === 0} empty={<p className="text-subtle">Plans will be announced soon.</p>}>
              {(plans) => <div className="grid gap-4 md:grid-cols-2">{plans.map((p) => <PlanCard key={p.id} plan={p} />)}</div>}
            </QueryBoundary>
            <div>
              <h3 className="text-lg">Good to know</h3>
              <ul className="mt-3 space-y-3 text-[15px] text-subtle">
                <li>Drafting your profile is free. A plan is needed to show in search and to be contacted.</li>
                <li>If a payment fails you get a 3-day grace period. Your profile is never deleted.</li>
                <li>Cancel renewal anytime. You keep access until the end of the paid period.</li>
              </ul>
              <LinkButton to="/pro/onboarding" size="lg" className="mt-6">Create your profile</LinkButton>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
