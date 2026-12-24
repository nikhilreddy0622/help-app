import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, MapPin, Star, Heart, Bookmark } from 'lucide-react';
import { workSince } from '@help/domain';
import type { ProviderCard as Card } from '@help/types';
import { tileColor } from '@help/ui-tokens';
import { EmptyState, ErrorState, Skeleton } from '../ui/States';
import { Button } from '../ui/Button';
import { useCompare } from '../../state/CompareContext';

const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');

/** One quiet rating style everywhere (matches the app): dark star, score, count. "New on help" without reviews. */
export function RatingBadge({ avg, count, showCount = true }: { avg: number | null; count: number; showCount?: boolean }) {
  if (avg == null || count === 0) return <span className="text-xs text-muted">New on help</span>;
  return (
    <span className="inline-flex items-center gap-1 text-xs" aria-label={`Rated ${avg.toFixed(1)} from ${count} reviews`}>
      <Star className="h-3.5 w-3.5 fill-ink text-ink" aria-hidden /><b className="font-semibold tabular-nums text-ink">{avg.toFixed(1)}</b>
      {showCount && <span className="text-muted">({count})</span>}
    </span>
  );
}

/** The one photo style for a person (matches the app): soft corners, photo or initials. */
export function ProPhoto({ p, className = '' }: { p: Pick<Card, 'displayName' | 'avatarUrl' | 'categoryName'>; className?: string }) {
  const [failed, setFailed] = useState(false);
  const t = tileColor(p.displayName);
  return (
    <span className={`relative flex flex-none items-center justify-center overflow-hidden ${className}`} style={{ background: t.bg, color: t.fg }}>
      {p.avatarUrl && !failed ? <img src={p.avatarUrl} alt="" loading="lazy" onError={() => setFailed(true)} className="h-full w-full object-cover" />
        : <span className="text-3xl font-semibold">{initials(p.displayName)}</span>}
    </span>
  );
}

/**
 * The one card for a person, used everywhere (matches the app): square photo first, then name and rating,
 * the identity line ("Electrician since 2012"), and distance.
 */
export function ProviderCardView({ p }: { p: Card }) {
  const cmp = useCompare();
  const on = cmp.has(p.slug);
  const km = p.distanceKm === null ? null : p.distanceKm < 1 ? 'Under 1 km' : `${p.distanceKm.toFixed(1)} km`;
  const where = [p.locality, km].filter(Boolean).join(' · ');
  return (
    <article className="group relative min-w-0">
      <span className="relative block">
        <ProPhoto p={p} className="aspect-square w-full rounded-lg transition-opacity duration-150 group-hover:opacity-90" />
      </span>
      <div className="pt-3">
        <div className="flex items-center gap-1.5">
          <h3 className="min-w-0 truncate text-base font-semibold">
            <Link to={`/professionals/${p.slug}`} className="after:absolute after:inset-0 after:content-['']" style={{ color: '#17140F' }}>{p.displayName}</Link>
          </h3>
          {p.badges.identity && <BadgeCheck className="h-3.5 w-3.5 flex-none text-subtle" aria-label="ID verified" />}
        </div>
        <p className="mt-0.5 line-clamp-2 text-sm leading-snug text-subtle">{workSince(p.categoryName, p.experienceYears)}</p>
        <p className="mt-0.5 truncate text-sm text-muted">{where}</p>
        <div className="mt-2 flex items-center gap-2">
          <span className="flex min-w-0 flex-1 items-center gap-3 text-[13px] font-medium tabular-nums text-ink"><span className="flex items-center gap-1" aria-label={`${p.likeCount ?? 0} likes`}><Heart className="h-3.5 w-3.5" stroke="#D2392E" aria-hidden />{p.likeCount ?? 0}</span><span className="flex items-center gap-1" aria-label={`${p.saveCount ?? 0} saves`}><Bookmark className="h-3.5 w-3.5" aria-hidden />{p.saveCount ?? 0}</span></span>
          <button type="button" aria-pressed={on} disabled={!on && cmp.full} onClick={() => cmp.toggle({ slug: p.slug, name: p.displayName })} className={`relative z-10 -my-1.5 -mr-2 rounded-md px-2 py-1.5 text-[13px] font-medium disabled:opacity-50 ${on ? 'bg-surface text-ink' : 'text-muted hover:bg-surface hover:text-ink'}`}>{on ? 'Added' : 'Compare'}</button>
        </div>
        {p.sponsored && <p className="text-xs text-muted">Sponsored</p>}
      </div>
    </article>
  );
}

export function ProviderGridSkeleton({ count = 6 }: { count?: number }) {
  return <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:gap-x-5 md:grid-cols-3 xl:grid-cols-4" role="status" aria-label="Loading results">{Array.from({ length: count }, (_, i) => <Skeleton key={i} className="aspect-square w-full rounded-md" />)}</div>;
}

export function ProviderGrid({ items }: { items: Card[]; cols?: string }) {
  return <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:gap-x-5 md:grid-cols-3 xl:grid-cols-4">{items.map((p) => <ProviderCardView key={p.id} p={p} />)}</div>;
}

interface ListQ { isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown; hasNextPage: boolean; isFetchingNextPage: boolean; fetchNextPage: () => unknown }
/** Skeleton / error-with-retry / empty / grid + load more for any paged provider list. */
export function ProviderResults({ query, items, emptyAction, cols }: { query: ListQ; items: Card[]; emptyAction?: React.ReactNode; cols?: string }) {
  if (query.isPending) return <ProviderGridSkeleton />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} title="We could not load professionals" />;
  if (items.length === 0) return <EmptyState title="No professionals found" text="Try a larger distance, fewer filters, or a different location." action={emptyAction} />;
  return (
    <div className="flex flex-col gap-6">
      <ProviderGrid items={items} cols={cols} />
      {query.hasNextPage && <div className="text-center"><Button variant="secondary" loading={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>Show more</Button></div>}
    </div>
  );
}
