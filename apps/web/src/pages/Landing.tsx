import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, LayoutGrid, MapPin, UserRound } from 'lucide-react';
import type { ProviderCard } from '@help/types';
import { tileColor } from '@help/ui-tokens';
import { Avatar } from '../components/ui/Bits';
import { useApi } from '../lib/api';
import { categoriesQuery } from '../lib/queries';
import { useUserLocation } from '../state/LocationContext';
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

function PersonTile({ p }: { p: ProviderCard }) {
  return (
    <Link to={`/professionals/${p.slug}`} className="group block w-[150px] flex-none snap-start md:w-[176px]" style={{ color: '#17140F' }}>
      <span className="flex aspect-[4/5] w-full items-center justify-center overflow-hidden rounded-2xl bg-surface">
        {p.avatarUrl ? <img src={p.avatarUrl} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" /> : <Avatar name={p.displayName} size={72} />}
      </span>
      <span className="mt-2 block truncate text-[15px] font-semibold">{p.displayName}</span>
      <span className="block truncate text-sm text-muted">{p.categoryName}</span>
    </Link>
  );
}

/** The help card (owner sketch): photo left; name, work, area right; help ID bottom-left; "help Bharat" bottom-right. */
function SampleCard() {
  return (
    <div className="relative mx-auto aspect-[1.62] w-full max-w-[360px] overflow-hidden rounded-[22px] bg-ink p-5 text-left text-white shadow-xl">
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
  const { location } = useUserLocation();
  const feed = useQuery({ queryKey: ['home-feed', location.lat, location.lng], queryFn: () => api.discovery.home({ lat: location.lat, lng: location.lng }), staleTime: 60_000 });
  const siteLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': `${origin}/#org`, name: 'help', url: origin, logo: `${origin}/icon-512.png` },
      { '@type': 'WebSite', '@id': `${origin}/#site`, name: 'help', url: origin, publisher: { '@id': `${origin}/#org` }, potentialAction: { '@type': 'SearchAction', target: `${origin}/search?q={query}`, 'query-input': 'required name=query' } },
    ],
  });

  const people = useMemo(() => {
    const f = feed.data;
    if (!f) return [] as ProviderCard[];
    const seen = new Set<string>();
    return [...f.availableNow, ...f.recentlyActive, ...f.topRated].filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true))).slice(0, 12);
  }, [feed.data]);

  // Fixed order for every region: the catalogue's own order, never re-sorted by what is nearby.
  const sectors = useMemo(() => {
    const all = cats.data ?? [];
    return all.filter((c) => !c.parentId && all.some((k) => k.parentId === c.id)).slice(0, SECTORS_SHOWN);
  }, [cats.data]);

  return (
    <>
      <Seo title="Find people near you and the work they do" description="Every person, every profession, one digital identity. Find professionals near you across 55 industries, or get your own help card." path="/" jsonLd={[siteLd]} />

      {/* Search, then the area centred under it, pinned under the site header. */}
      <section className="sticky top-16 z-30 border-b border-divider bg-white">
        <div className="container-page max-w-3xl pb-4 pt-4">
          <h1 className="sr-only">Find people near you and the work they do</h1>
          <SmartSearch hero />
          <div className="mt-3 flex items-center justify-center gap-2">
            <MapPin className="h-5 w-5 flex-none" style={{ color: '#17140F' }} aria-hidden />
            <LocationPicker className="w-64" />
          </div>
        </div>
      </section>

      <div className="container-page mt-8 max-w-5xl space-y-12 pb-16">
        <section aria-label="Explore categories">
          <SectionHead title="Explore categories" to="/services" action="More categories" />
          <QueryBoundary query={cats}
            skeleton={<div className="grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-5">{Array.from({ length: 10 }, (_, i) => <Skeleton key={i} className="aspect-[1.35] rounded-2xl" />)}</div>}
            isEmpty={(d) => d.length === 0} empty={<p className="text-sm text-subtle">Categories will appear here soon.</p>}>
            {() => (
              <ul className="grid grid-cols-3 gap-x-4 gap-y-6 sm:grid-cols-4 lg:grid-cols-5">
                {sectors.map((g) => {
                  const t = tileColor(g.name);
                  return (
                    <li key={g.id}>
                      <Link to={`/services/${g.slug}`} className="tile-press flex flex-col items-center gap-2 text-center" style={{ color: '#17140F' }}>
                        <span className="flex aspect-[1.35] w-full items-center justify-center rounded-2xl" style={{ background: t.bg, color: t.fg }}>
                          <CategoryIcon slug={g.slug} icon={g.icon} className="h-8 w-8" />
                        </span>
                        <span className="line-clamp-2 min-h-[2.5em] text-[13px] font-medium leading-tight md:text-sm">{g.name}</span>
                      </Link>
                    </li>
                  );
                })}
                <li>
                  <Link to="/services" className="tile-press flex flex-col items-center gap-2 text-center" style={{ color: '#17140F' }}>
                    <span className="flex aspect-[1.35] w-full items-center justify-center rounded-2xl border-[1.5px] border-dashed border-[#CFC8BC] bg-white">
                      <LayoutGrid className="h-8 w-8" aria-hidden />
                    </span>
                    <span className="line-clamp-2 min-h-[2.5em] text-[13px] font-semibold leading-tight md:text-sm">More categories</span>
                  </Link>
                </li>
              </ul>
            )}
          </QueryBoundary>
        </section>

        <section aria-label="Your help card" className="rounded-3xl border border-line bg-white p-6 md:flex md:items-center md:gap-10 md:p-10">
          <div className="mb-6 md:mb-0 md:flex-1">
            <h2 className="text-2xl font-semibold tracking-tight">Get your help card</h2>
            <p className="mt-2 text-subtle">Every person, every profession: one card so people near you can find you.</p>
            <Link to="/for-professionals" className="mt-5 inline-flex h-12 items-center rounded-xl bg-ink px-6 font-semibold text-white hover:bg-black">Get my help card</Link>
          </div>
          <div className="md:flex-1"><SampleCard /></div>
        </section>
      </div>
    </>
  );
}
