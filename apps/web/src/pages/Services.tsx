import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import { tileColor } from '@help/ui-tokens';
import { useApi } from '../lib/api';
import { categoriesQuery } from '../lib/queries';
import { Seo } from '../components/ui/Seo';
import { QueryBoundary, SkeletonList } from '../components/ui/States';
import { CategoryIcon } from '../components/provider/CategoryIcon';
import { RequestSector } from '../components/provider/RequestSector';

type Cat = { id: string; parentId: string | null };
/** Catalogue order: the 20 main sectors first (PDF order), then the rest. */
const groupsOf = <T extends Cat>(list: T[]) => list.filter((g) => !g.parentId && list.some((s) => s.parentId === g.id));
const main = <T extends Cat>(list: T[]) => groupsOf(list).slice(0, 20);
const more = <T extends Cat>(list: T[]) => groupsOf(list).slice(20);

export default function Services() {
  const api = useApi();
  const q = useQuery(categoriesQuery(api));
  return (
    <div className="container-page py-8 md:py-12">
      <Seo title="All categories" description="Browse 55 industries on help, from health and legal to farming, aviation and the arts. Find people near you." path="/services" />
      <h1 className="text-3xl md:text-5xl">All categories</h1>
      <p className="mt-2 text-lg text-subtle">Pick a category, then a profession, to see people near you.</p>
      <div className="mt-8">
        <QueryBoundary query={q} skeleton={<SkeletonList rows={4} height="h-28" />} isEmpty={(d) => d.length === 0}>
          {(list) => (
            <>
              {[['Main categories', main(list)], ['More categories', more(list)]].map(([title, groups]) => (groups as typeof list).length ? (
                <section key={title as string} className="mb-10">
                  <h2 className="mb-4 text-xl font-semibold tracking-tight">{title as string}</h2>
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {(groups as typeof list).map((g) => {
                  const t = tileColor(g.name);
                  const subs = list.filter((s) => s.parentId === g.id);
                  return (
                    <li key={g.id}>
                      <Link to={`/services/${g.slug}`} className="card tile-press flex h-full items-start gap-4 p-5 hover:shadow-md" style={{ color: '#1F1B16' }}>
                        <span className="flex h-14 w-14 flex-none items-center justify-center rounded-md" style={{ background: t.bg, color: t.fg }}><CategoryIcon slug={g.slug} icon={g.icon} className="h-7 w-7" /></span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1 text-lg font-extrabold">{g.name}<ChevronRight className="h-4 w-4 text-muted" aria-hidden /></span>
                          <span className="mt-1 line-clamp-2 block text-sm text-subtle">{subs.slice(0, 5).map((s) => s.name).join(' · ')}</span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
                </section>
              ) : null)}
            </>
          )}
        </QueryBoundary>
        <div className="mt-10 max-w-md"><RequestSector /></div>
      </div>
    </div>
  );
}
