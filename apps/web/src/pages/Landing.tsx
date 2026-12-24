import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Check, LayoutGrid } from 'lucide-react';
import { tileColor } from '@help/ui-tokens';
import { useApi } from '../lib/api';
import { categoriesQuery } from '../lib/queries';
import { Seo } from '../components/ui/Seo';
import { QueryBoundary, Skeleton } from '../components/ui/States';
import { LocationPicker } from '../components/provider/LocationPicker';
import { CategoryIcon } from '../components/provider/CategoryIcon';
import { categoryHref, SmartSearch } from '../components/search/SmartSearch';
import { HelpCard } from '../components/brand/HelpCard';
import { StoreLinks } from '../components/brand/StoreLinks';
import { Toran } from '../components/brand/Toran';
import { useUserLocation } from '../state/LocationContext';
import { useSite } from '../state/SiteContext';

/** Home shows the owner's 20 main sectors, always in the same order (PDF order, Health first). */
const SECTORS_SHOWN = 20;

function SectionHead({ title, to, action }: { title: string; to?: string; action?: string }) {
  return (
    <div className="mb-6 flex items-center justify-between gap-4">
      <h2 className="text-xl md:text-[28px]">{title}</h2>
      {to && action ? (
        <Link to={to} className="flex items-center gap-1 text-sm font-semibold hover:underline" style={{ color: '#17140F' }}>
          {action}<ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}

/** Shortcuts under the search box. Only the ones that exist in the catalogue are shown, so none can lead to a missing page. */
const POPULAR: [string, string][] = [
  ['Doctors', 'doctors-specialists'], ['Home tutors', 'private-tutors-home-tuition-services'], ['Electricians', 'electrical-home-wiring-services'],
  ['Plumbers', 'plumbing-water-repair-services'], ['Lawyers', 'lawyers-advocates'],
];

/** Home: area and search on top, the 20 main categories, then the help card. */
export default function Landing() {
  const api = useApi();
  const cats = useQuery(categoriesQuery(api));
  const { origin } = useSite();
  const { location } = useUserLocation();
  const siteLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': `${origin}/#org`, name: 'help', url: origin, logo: `${origin}/icon-512.png` },
      { '@type': 'WebSite', '@id': `${origin}/#site`, name: 'help', url: origin, publisher: { '@id': `${origin}/#org` }, potentialAction: { '@type': 'SearchAction', target: `${origin}/search?q={query}`, 'query-input': 'required name=query' } },
    ],
  });

  // Fixed order for every region: the catalogue's own order, never re-sorted by what is nearby.
  const sectors = useMemo(() => {
    const all = cats.data ?? [];
    return all.filter((c) => !c.parentId && all.some((k) => k.parentId === c.id)).slice(0, SECTORS_SHOWN);
  }, [cats.data]);
  const popular = POPULAR.flatMap(([label, slug]) => { const c = cats.data?.find((x) => x.slug === slug); return c ? [{ label, c }] : []; });

  return (
    <>
      <Seo title="Find people near you and the work they do" description="Every person, every profession, one digital identity. Find professionals near you across 55 industries, or get your own help card." path="/" jsonLd={[siteLd]} />

      <section className="container-page grid gap-10 pb-10 pt-6 md:pb-16 md:pt-10 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-14">
        <div className="min-w-0">
          <h1 className="text-[30px] md:text-[48px] md:leading-[1.08] xl:text-[52px]">Recognition for every person and their work</h1>
          <p className="mt-3 max-w-lg text-base text-subtle md:mt-5 md:text-lg">Find tutors, doctors, electricians, artists and every other kind of work near you. Or get your own help card so people can find you.</p>
          <div className="mt-6 md:mt-8"><SmartSearch hero /></div>
          <div className="mt-4 space-y-3">
            <LocationPicker className="w-full md:w-72" />
            {popular.length > 0 && (
              <ul aria-label="Popular searches" className="flex flex-wrap gap-x-4 gap-y-1 text-[15px]">
                {popular.map(({ label, c }) => <li key={c.id}><Link to={categoryHref(c, location)} className="inline-flex min-h-8 items-center font-medium text-subtle underline decoration-line-strong underline-offset-4 hover:text-ink hover:decoration-ink">{label}</Link></li>)}
              </ul>
            )}
          </div>
        </div>
        <div className="relative hidden overflow-hidden rounded-[28px] bg-[#FFE9CC] px-10 pb-12 pt-[104px] md:block xl:px-14">
          <Toran className="absolute inset-x-0 top-0 w-full" />
          <HelpCard cycle className="mx-auto max-w-[440px]" />
        </div>
      </section>

      <div className="container-page space-y-16 md:space-y-24">
        <section aria-label="Explore categories">
          <SectionHead title="Explore categories" to="/services" action="More categories" />
          <QueryBoundary query={cats}
            skeleton={<div className="grid grid-cols-3 gap-4 md:grid-cols-5 lg:grid-cols-7">{Array.from({ length: 14 }, (_, i) => <Skeleton key={i} className="aspect-[1.35] rounded-lg" />)}</div>}
            isEmpty={(d) => d.length === 0} empty={<p className="text-sm text-subtle">Categories will appear here soon.</p>}>
            {() => (
              <ul className="grid grid-cols-3 gap-x-4 gap-y-6 md:grid-cols-5 lg:grid-cols-7 lg:gap-x-5">
                {sectors.map((g) => {
                  const t = tileColor(g.name);
                  return (
                    <li key={g.id}>
                      <Link to={`/services/${g.slug}`} className="tile-press group flex flex-col items-center gap-2 text-center" style={{ color: '#17140F' }}>
                        <span className="flex aspect-[1.35] w-full items-center justify-center rounded-lg transition-[filter] duration-150 group-hover:brightness-95" style={{ background: t.bg, color: t.fg }}>
                          <CategoryIcon slug={g.slug} icon={g.icon} className="h-8 w-8" />
                        </span>
                        <span className="line-clamp-2 min-h-[2.5em] text-[13px] font-medium leading-tight md:text-[15px]">{g.name}</span>
                      </Link>
                    </li>
                  );
                })}
                <li>
                  <Link to="/services" className="tile-press group flex flex-col items-center gap-2 text-center" style={{ color: '#17140F' }}>
                    <span className="flex aspect-[1.35] w-full items-center justify-center rounded-lg border-[1.5px] border-dashed border-[#CFC8BC] bg-white transition-colors group-hover:border-[#17140F]">
                      <LayoutGrid className="h-8 w-8" aria-hidden />
                    </span>
                    <span className="line-clamp-2 min-h-[2.5em] text-[13px] font-medium leading-tight md:text-[15px]">More categories</span>
                  </Link>
                </li>
              </ul>
            )}
          </QueryBoundary>
        </section>

        <section aria-labelledby="how">
          <h2 id="how" className="text-xl md:text-[28px]">How help works</h2>
          <dl className="mt-6 grid border-t border-line-strong md:grid-cols-3 md:gap-10">
            {[
              ['Find', 'Pick a category or search any work. You see people near your area first.'],
              ['Connect', 'Like, save and chat in the app. Your number stays private until you share it.'],
              ['Get recognised', 'Make your help card in a few minutes and share it with anyone.'],
            ].map(([t, d]) => (
              <div key={t} className="border-b border-line py-5 md:border-0 md:py-6">
                <dt className="text-lg font-semibold">{t}</dt>
                <dd className="mt-1 text-base text-subtle">{d}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="card" className="relative overflow-hidden rounded-[28px] bg-ink px-6 pb-8 pt-24 text-white md:px-12 md:pb-14 md:pt-28">
          <Toran swags={9} id="toran-band" className="absolute left-1/2 top-0 w-[1000px] max-w-none -translate-x-1/2 md:w-[1160px]" />
          <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:items-end">
            <div>
              <h2 id="card" className="text-[28px] leading-tight md:text-[40px]" style={{ color: '#fff' }}>Get your help card</h2>
              <p className="mt-3 max-w-md text-[#D8D0C3] md:text-lg">Every person, every profession: one card so people near you can find you.</p>
              <Link to="/for-professionals" className="mt-6 inline-flex h-[52px] items-center rounded-md bg-marigold px-6 font-semibold transition-[filter,transform] duration-150 hover:brightness-105 active:scale-[0.98]" style={{ color: '#17140F' }}>Get my help card</Link>
            </div>
            <div>
              <ul className="space-y-3 text-base text-[#D8D0C3]">
                {['Free to make; a plan puts you in search', 'Your own help ID and QR code', 'Show your work, photos and where you work', 'Likes and saves show how many people value you'].map((x) => (
                  <li key={x} className="flex items-start gap-3"><Check className="mt-1 h-4 w-4 flex-none text-marigold" aria-hidden />{x}</li>
                ))}
              </ul>
              <StoreLinks dark className="mt-7" />
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
