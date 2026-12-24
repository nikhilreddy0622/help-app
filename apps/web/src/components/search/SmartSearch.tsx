import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search as SearchIcon, X } from 'lucide-react';
import type { Category } from '@help/types';
import { directCategory, matchCategories, nameMatches, workIcon } from '@help/domain';
import { tileColor } from '@help/ui-tokens';
import { useApi } from '../../lib/api';
import { categoriesQuery } from '../../lib/queries';
import { useUserLocation } from '../../state/LocationContext';
import { Avatar } from '../ui/Bits';
import { CategoryIcon } from '../provider/CategoryIcon';

/** Where a catalogue entry opens: a service goes to its results, a group to its page. */
export function categoryHref(c: Category, loc: { citySlug: string; lat: number; lng: number }) {
  if (!c.parentId) return `/services/${c.slug}`;
  return `/search?${new URLSearchParams({ category: c.slug, city: loc.citySlug, lat: String(loc.lat), lng: String(loc.lng) })}`;
}

/**
 * Search box with live suggestions: matching services/categories and professionals by name.
 * Submitting a service name ("electrician") opens that service; anything else runs a normal search.
 */
export function SmartSearch({ initial = '', hero = false, onSearch }: { initial?: string; hero?: boolean; onSearch?: (q: string) => void }) {
  const api = useApi();
  const nav = useNavigate();
  const { location } = useUserLocation();
  const cats = useQuery(categoriesQuery(api));
  const [text, setText] = useState(initial);
  const [debounced, setDebounced] = useState('');
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLFormElement>(null);
  useEffect(() => setText(initial), [initial]);
  useEffect(() => { const t = setTimeout(() => setDebounced(text.trim()), 250); return () => clearTimeout(t); }, [text]);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const all = cats.data ?? [];
  const byId = useMemo(() => new Map(all.map((c) => [c.id, c])), [all]);
  const matches = useMemo(() => matchCategories(all, text, 5), [all, text]);
  const people = useQuery({
    queryKey: ['search-people', debounced, location.lat, location.lng],
    queryFn: () => api.discovery.search({ q: debounced, lat: location.lat, lng: location.lng, radiusKm: 50, limit: 20 }),
    enabled: open && debounced.length >= 2,
  });
  const named = (people.data?.items ?? []).filter((p) => nameMatches(p.displayName, debounced)).slice(0, 5);
  const showList = open && text.trim().length >= 2 && (matches.length > 0 || named.length > 0);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const q = text.trim();
    setOpen(false);
    const c = q ? directCategory(all, q) : null;
    if (c) return nav(categoryHref(c, location));
    if (onSearch) return onSearch(q);
    const p = new URLSearchParams({ city: location.citySlug, lat: String(location.lat), lng: String(location.lng) });
    if (q) p.set('q', q);
    nav(`/search?${p}`);
  };

  return (
    <form ref={box} role="search" onSubmit={submit} className="relative">
      <div className={`flex items-center gap-2 rounded-full border border-line bg-white pl-5 pr-2 ${hero ? 'h-16 shadow-md' : 'h-14 shadow-sm'}`}>
        <label htmlFor={hero ? 'home-q' : 'page-q'} className="sr-only">Search people or their work</label>
        <input id={hero ? 'home-q' : 'page-q'} value={text} autoComplete="off" onFocus={() => setOpen(true)} onChange={(e) => { setText(e.target.value); setOpen(true); }}
          onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}
          placeholder={hero ? 'Name or work, like electrician' : 'Search people or their work'} className="h-full min-w-0 flex-1 truncate border-0 bg-transparent text-base font-medium focus-visible:ring-0 focus-visible:ring-offset-0" />
        {text && <button type="button" onClick={() => setText('')} aria-label="Clear search" className="flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-surface"><X className="h-4 w-4" aria-hidden /></button>}
        <button type="submit" aria-label="Search" className={`flex flex-none items-center justify-center gap-2 rounded-full bg-brand font-bold text-white transition-transform active:scale-[0.97] ${hero ? 'h-12 px-5' : 'h-10 w-10'}`} style={{ color: '#fff' }}>
          <SearchIcon className="h-5 w-5" strokeWidth={2.5} aria-hidden />{hero && <span className="hidden sm:inline">Search</span>}
        </button>
      </div>
      {showList && (
        <div className="absolute left-0 right-0 top-full z-30 mt-2 overflow-hidden rounded-2xl border border-line bg-white py-2 text-left shadow-lift">
          {matches.length > 0 && <p className="px-5 pb-1 pt-2 text-[13px] font-semibold text-muted">Work</p>}
          {matches.map(({ item }) => {
            const group = item.parentId ? byId.get(item.parentId) : item;
            const t = tileColor(group?.name ?? item.name);
            return (
              <Link key={item.id} to={categoryHref(item, location)} onClick={() => setOpen(false)} className="flex items-center gap-3 px-5 py-2.5 hover:bg-surface" style={{ color: '#17140F' }}>
                <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl" style={{ background: t.bg, color: t.fg }}><CategoryIcon slug={group?.slug ?? item.slug} icon={item.icon ?? (item.parentId ? workIcon(item.name, item.keywords) : null) ?? group?.icon ?? null} className="h-5 w-5" /></span>
                <span className="min-w-0"><span className="block truncate font-semibold">{item.name}</span><span className="block truncate text-sm text-muted">{item.parentId ? `${group?.name ?? 'Work'}${item.providerCount ? ` · ${item.providerCount} ${item.providerCount === 1 ? 'person' : 'people'} nearby` : ''}` : 'All work in this area'}</span></span>
              </Link>
            );
          })}
          {named.length > 0 && <p className="px-5 pb-1 pt-3 text-[13px] font-semibold text-muted">People</p>}
          {named.map((p) => (
            <Link key={p.id} to={`/professionals/${p.slug}`} onClick={() => setOpen(false)} className="flex items-center gap-3 px-5 py-2.5 hover:bg-surface" style={{ color: '#17140F' }}>
              <Avatar name={p.displayName} src={p.avatarUrl} size={40} />
              <span className="min-w-0"><span className="block truncate font-semibold">{p.displayName}</span><span className="block truncate text-sm text-muted">{[p.categoryName, p.distanceKm != null ? `${p.distanceKm} km` : null].filter(Boolean).join(' · ')}</span></span>
            </Link>
          ))}
        </div>
      )}
    </form>
  );
}
