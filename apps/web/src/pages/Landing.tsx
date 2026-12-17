import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, MapPin } from 'lucide-react';
import type { Category } from '@help/types';
import type { WorkFaces } from '@help/api-client';
import { Avatar } from '../components/ui/Bits';
import { useApi } from '../lib/api';
import { categoriesQuery } from '../lib/queries';
import { useUserLocation } from '../state/LocationContext';
import { Seo } from '../components/ui/Seo';
import { QueryBoundary, Skeleton } from '../components/ui/States';
import { LocationPicker } from '../components/provider/LocationPicker';
import { SmartSearch, categoryHref } from '../components/search/SmartSearch';
import { useSite } from '../state/SiteContext';

const MAX_ROWS = 6;
const PER_ROW = 12;

type Faces = WorkFaces[string] | undefined;

/** A kind of work, shown through the people near you who do it. No icons: the faces are the picture. */
/** A kind of work in the same shape as a person's photo card: a square photo of someone nearby who does it, then the work. */
function WorkTile({ c, faces }: { c: Category; faces: Faces }) {
  const { location } = useUserLocation();
  const n = faces?.count ?? 0;
  const [lead, ...others] = faces?.people ?? [];
  return (
    <Link to={categoryHref(c, location)} className="group block" style={{ color: '#1F1B16' }}>
      <span className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-md bg-surface">
        {lead?.avatarUrl ? <img src={lead.avatarUrl} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
          : lead ? <Avatar name={lead.displayName} size={72} /> : <span className="px-3 text-center text-xs text-muted">No one nearby yet</span>}
        {others.length > 0 && <span className="absolute bottom-2 left-2 flex">{others.map((p, i) => <span key={p.slug} className={`rounded-full ring-2 ring-white ${i ? '-ml-2' : ''}`}><Avatar name={p.displayName} src={p.avatarUrl} size={28} /></span>)}</span>}
      </span>
      <span className="mt-2 block truncate text-[15px] font-semibold">{c.name}</span>
      <span className="block text-sm text-muted">{n ? `${n} near you` : 'Be the first'}</span>
    </Link>
  );
}

function GroupRow({ group, services, faces }: { group: Category; services: Category[]; faces: WorkFaces }) {
  return (
    <section aria-labelledby={`g-${group.id}`}>
      <div className="mb-3 flex items-center justify-between gap-4">
        <h2 id={`g-${group.id}`} className="text-xl tracking-tight md:text-2xl">{group.name}</h2>
        <Link to={`/services/${group.slug}`} aria-label={`All ${group.name}`} className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-surface hover:bg-line" style={{ color: '#1F1B16' }}><ArrowRight className="h-4 w-4" aria-hidden /></Link>
      </div>
      <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] md:gap-4">
        {services.slice(0, PER_ROW).map((s) => (
          <li key={s.id} className="w-[40%] flex-none snap-start sm:w-[28%] md:w-[188px]"><WorkTile c={s} faces={faces[s.id]} /></li>
        ))}
      </ul>
    </section>
  );
}

/** Home: a single search box, the area, then each category as a scrolling row of its services (Airbnb-style). */
export default function Landing() {
  const api = useApi();
  const cats = useQuery(categoriesQuery(api));
  const { origin } = useSite();
  const { location } = useUserLocation();
  const faces = useQuery({ queryKey: ['faces', location.lat, location.lng], queryFn: () => api.discovery.faces({ lat: location.lat, lng: location.lng }), staleTime: 60_000 }).data ?? {};
  const siteLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': `${origin}/#org`, name: 'help', url: origin, logo: `${origin}/icon-512.png` },
      { '@type': 'WebSite', '@id': `${origin}/#site`, name: 'help', url: origin, publisher: { '@id': `${origin}/#org` }, potentialAction: { '@type': 'SearchAction', target: `${origin}/search?q={query}`, 'query-input': 'required name=query' } },
    ],
  });

  const rows = useMemo(() => {
    const all = cats.data ?? [];
    const near = (c: Category) => faces[c.id]?.count ?? 0;
    // People first: work with people near you leads each row, and rows with more people nearby come first.
    const list = all.filter((c) => !c.parentId).map((g, gi) => {
      const services = all.filter((c) => c.parentId === g.id).map((c, i) => ({ c, i })).sort((a, b) => near(b.c) - near(a.c) || a.i - b.i).map((x) => x.c);
      return { group: g, services, people: services.reduce((t, c) => t + near(c), 0), gi };
    }).filter((r) => r.services.length > 0).sort((a, b) => b.people - a.people || a.gi - b.gi);
    return list;
  }, [cats.data, faces]);

  return (
    <>
      <Seo title="Find trusted local professionals near you" description="Find electricians, plumbers, tutors, beauticians and 450+ other services near you. Compare ratings, prices and availability, then chat or call. Free for customers." path="/" jsonLd={[siteLd]} />

      {/* Search and area stay pinned under the site header while the rows scroll. */}
      <section className="sticky top-16 z-30 border-b border-divider bg-white">
        <div className="container-page flex flex-col items-center pb-4 pt-5 md:pb-5 md:pt-6">
          <h1 className="sr-only">Find people near you and the work they do</h1>
          <div className="w-full max-w-2xl"><SmartSearch hero /></div>
          <div className="mt-3 flex items-center gap-2">
            <MapPin className="h-5 w-5 flex-none text-brand" aria-hidden />
            <LocationPicker className="w-64" />
          </div>
        </div>
      </section>

      <div className="container-page mt-8 space-y-10">
        <QueryBoundary query={cats}
          skeleton={<div className="space-y-10">{[0, 1, 2].map((i) => <div key={i}><Skeleton className="mb-3 h-6 w-48" /><div className="flex gap-4">{[0, 1, 2, 3, 4].map((j) => <Skeleton key={j} className="aspect-square w-[160px] rounded-md" />)}</div></div>)}</div>}
          isEmpty={(d) => d.length === 0} empty={<p className="text-sm text-subtle">Services will appear here soon.</p>}>
          {() => (
            <>
              {(rows.some((r) => r.people) ? rows.filter((r) => r.people) : rows).slice(0, MAX_ROWS).map((r) => <GroupRow key={r.group.id} group={r.group} services={r.services} faces={faces} />)}
              <Link to="/services" className="flex items-center justify-between gap-4 rounded-2xl border border-line p-5 hover:bg-surface" style={{ color: '#1F1B16' }}>
                <span><span className="block font-semibold">Browse all kinds of work</span><span className="block text-sm text-muted">{rows.length} groups, A to Z</span></span>
                <ArrowRight className="h-5 w-5" aria-hidden />
              </Link>
            </>
          )}
        </QueryBoundary>
      </div>
    </>
  );
}
