import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, LayoutGrid, MapPin, UserRound } from 'lucide-react';
import { tileColor } from '@help/ui-tokens';
import { useApi } from '../lib/api';
import { categoriesQuery } from '../lib/queries';
import { Seo } from '../components/ui/Seo';
import { QueryBoundary, Skeleton } from '../components/ui/States';
import { LocationPicker } from '../components/provider/LocationPicker';
import { CategoryIcon } from '../components/provider/CategoryIcon';
import { SmartSearch } from '../components/search/SmartSearch';
import { useSite } from '../state/SiteContext';

/** Home shows the owner's 20 main sectors, always in the same order (PDF order, Health first). */
const SECTORS_SHOWN = 20;

function SectionHead({ title, to, action }: { title: string; to?: string; action?: string }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-4">
      <h2 className="text-xl font-semibold tracking-tight md:text-2xl">{title}</h2>
      {to && action ? (
        <Link to={to} className="flex items-center gap-1 text-sm font-semibold hover:underline" style={{ color: '#17140F' }}>
          {action}<ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}

/** The help card (owner sketch): photo left; name, work, area right; help ID bottom-left; "help Bharat" bottom-right. */
function SampleCard() {
  return (
    <div className="relative mx-auto aspect-[1.62] w-full max-w-[360px] md:max-w-[420px] overflow-hidden rounded-[22px] bg-ink p-5 text-left text-white shadow-xl">
      <span className="absolute inset-x-0 top-0 h-1 bg-marigold" aria-hidden />
      <span className="absolute right-4 top-3 text-[11px] font-semibold text-[#BDB3A4]">Sample</span>
      <div className="flex h-full flex-col justify-between">
        <div className="flex items-center gap-4">
          <span className="flex h-[112px] w-[96px] flex-none items-center justify-center rounded-xl border-2 border-marigold bg-[#2E271E]"><UserRound className="h-10 w-10 text-[#8C8273]" aria-hidden /></span>
          <span className="min-w-0">
            <span className="block truncate text-xl font-bold leading-tight">Your name</span>
            <span className="mt-1 block truncate text-[15px] font-semibold text-[#FFC56B]">Your work</span>
            <span className="mt-1 flex items-center gap-1 text-[13px] text-[#BDB3A4]"><MapPin className="h-3.5 w-3.5" aria-hidden />Your area</span>
          </span>
        </div>
        <div className="flex items-end justify-between">
          <span><span className="block text-[10.5px] text-[#8C8273]">help ID</span><span className="block text-[15px] font-semibold tracking-[0.1em] tabular-nums">IN 0000 0000</span></span>
          <span className="text-[15px] font-bold">help <span className="text-marigold">Bharat</span></span>
        </div>
      </div>
    </div>
  );
}

/** Home: area and search on top, the 20 main categories, then the help card. */
export default function Landing() {
  const api = useApi();
  const cats = useQuery(categoriesQuery(api));
  const { origin } = useSite();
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

  return (
    <>
      <Seo title="Find people near you and the work they do" description="Every person, every profession, one digital identity. Find professionals near you across 55 industries, or get your own help card." path="/" jsonLd={[siteLd]} />

      {/* Phones: search pinned under the header, like the app. Desktop: a hero with the help card beside it. */}
      <section className="sticky top-16 z-30 border-b border-divider bg-white md:static md:border-0 md:bg-transparent">
        <div className="container-page pb-4 pt-4 md:grid md:grid-cols-[1.15fr_1fr] md:items-center md:gap-12 md:py-14 lg:py-16">
          <div>
            <h1 className="sr-only md:not-sr-only md:text-[40px] md:leading-[1.1] lg:text-[48px]">Recognition for every person and their work</h1>
            <p className="hidden md:mt-4 md:block md:max-w-lg md:text-lg md:text-subtle">Find tutors, doctors, electricians, artists and every other kind of work near you. Or get your own help card so people can find you.</p>
            <div className="md:mt-8"><SmartSearch hero /></div>
            <div className="mt-3 flex items-center justify-center gap-2 md:justify-start">
              <MapPin className="h-5 w-5 flex-none" style={{ color: '#17140F' }} aria-hidden />
              <LocationPicker className="w-64" />
            </div>
          </div>
          <div className="hidden md:block"><SampleCard /></div>
        </div>
      </section>

      <div className="container-page mt-8 space-y-12 pb-16 md:mt-0 md:space-y-16">
        <section aria-label="Explore categories">
          <SectionHead title="Explore categories" to="/services" action="More categories" />
          <QueryBoundary query={cats}
            skeleton={<div className="grid grid-cols-3 gap-4 md:grid-cols-5 lg:grid-cols-7">{Array.from({ length: 14 }, (_, i) => <Skeleton key={i} className="aspect-[1.35] rounded-2xl" />)}</div>}
            isEmpty={(d) => d.length === 0} empty={<p className="text-sm text-subtle">Categories will appear here soon.</p>}>
            {() => (
              <ul className="grid grid-cols-3 gap-x-4 gap-y-6 md:grid-cols-5 lg:grid-cols-7 lg:gap-x-5">
                {sectors.map((g) => {
                  const t = tileColor(g.name);
                  return (
                    <li key={g.id}>
                      <Link to={`/services/${g.slug}`} className="tile-press group flex flex-col items-center gap-2 text-center" style={{ color: '#17140F' }}>
                        <span className="flex aspect-[1.35] w-full items-center justify-center rounded-2xl transition-shadow duration-150 group-hover:shadow-[0_0_0_1.5px_#17140F]" style={{ background: t.bg, color: t.fg }}>
                          <CategoryIcon slug={g.slug} icon={g.icon} className="h-8 w-8" />
                        </span>
                        <span className="line-clamp-2 min-h-[2.5em] text-[13px] font-medium leading-tight md:text-sm">{g.name}</span>
                      </Link>
                    </li>
                  );
                })}
                <li>
                  <Link to="/services" className="tile-press group flex flex-col items-center gap-2 text-center" style={{ color: '#17140F' }}>
                    <span className="flex aspect-[1.35] w-full items-center justify-center rounded-2xl border-[1.5px] border-dashed border-[#CFC8BC] bg-white transition-colors group-hover:border-[#17140F]">
                      <LayoutGrid className="h-8 w-8" aria-hidden />
                    </span>
                    <span className="line-clamp-2 min-h-[2.5em] text-[13px] font-semibold leading-tight md:text-sm">More categories</span>
                  </Link>
                </li>
              </ul>
            )}
          </QueryBoundary>
        </section>

        <section aria-label="How help works" className="grid gap-4 md:grid-cols-3">
          {[
            ['Find', 'Pick a category or search any work. You see people near your area first.'],
            ['Connect', 'Like, save and chat in the app. Your number stays private until you share it.'],
            ['Get recognised', 'Make your help card in a few minutes and share it with anyone.'],
          ].map(([t, d], i) => (
            <div key={t} className="rounded-2xl border border-line bg-white p-6">
              <span className="text-sm font-semibold tabular-nums text-muted">0{i + 1}</span>
              <h3 className="mt-2 text-lg">{t}</h3>
              <p className="mt-1 text-[15px] text-subtle">{d}</p>
            </div>
          ))}
        </section>

        <section aria-label="Your help card" className="rounded-3xl border border-line bg-white p-6 md:flex md:items-center md:gap-10 md:p-10">
          <div className="mb-6 md:mb-0 md:flex-1">
            <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Get your help card</h2>
            <p className="mt-2 max-w-md text-subtle">Every person, every profession: one card so people near you can find you.</p>
            <Link to="/for-professionals" className="mt-5 inline-flex h-12 items-center rounded-xl bg-ink px-6 font-semibold text-white hover:bg-black">Get my help card</Link>
          </div>
          <div className="md:flex-1 md:hidden"><SampleCard /></div>
          <ul className="hidden space-y-3 text-[15px] text-subtle md:block md:flex-1">
            {['Free to make; a plan puts you in search', 'Your own help ID and QR code', 'Show your work, photos and where you work', 'Likes and saves show how many people value you'].map((x) => (
              <li key={x} className="flex items-center gap-3"><span className="h-1.5 w-1.5 flex-none rounded-full bg-marigold" aria-hidden />{x}</li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
