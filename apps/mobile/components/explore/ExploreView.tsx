import { HelpIdHit, useOpenHelpId } from '@/components/HelpIdHit';
import { toast } from '@/components/Toast';
import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, SearchX, Search, SlidersHorizontal, X, BriefcaseBusiness } from 'lucide-react-native';
import type { DiscoverySearchInput } from '@help/validation';
import { matchCategories , parseHelpId } from '@help/domain';
import { Button, Chip, EmptyState, ErrorState, Input, ListSkeleton, ProviderCard, Sheet, T } from '@/components/ui';
import { CountDot } from '@/components/Screen';
import { formatINR } from '@/lib/format';
import { api } from '@/lib/api';
import { useLocation } from '@/lib/location';
import { useCompare } from '@/lib/compare';
import { CompareBar } from '@/components/CompareBar';
import { useSession } from '@/lib/session';
import { useCategories, useSaved } from '@/lib/hooks';
import { colors, shadowMd } from '@/lib/theme';

interface Filters {
  radiusKm: number; minRating?: number; minExperience?: number; maxPriceRupees?: number;
  availableNow: boolean; verifiedOnly: boolean; language?: string; serviceMode?: 'ONSITE' | 'REMOTE';
  sort: 'relevance' | 'distance' | 'rating' | 'price';
}
const LANGS = ['English', 'Hindi', 'Kannada', 'Tamil', 'Telugu', 'Marathi', 'Bengali'];

function count(f: Filters): number {
  return [f.radiusKm !== 10, f.minRating, f.minExperience, f.maxPriceRupees, f.availableNow, f.verifiedOnly, f.language, f.serviceMode, f.sort !== 'relevance'].filter(Boolean).length;
}
const DEFAULTS: Filters = { radiusKm: 10, availableNow: false, verifiedOnly: false, sort: 'relevance' };


/** Search + filters + list/map. In the Explore tab, or standalone as category results (with a back button). */
export default function Explore({ standalone }: { standalone?: boolean }) {
  const params = useLocalSearchParams<{ categoryId?: string; categoryName?: string; availableNow?: string; q?: string; sort?: string }>();
  const router = useRouter();
  const loc = useLocation();
  const saved = useSaved();
  const cmp = useCompare();
  const [text, setText] = useState(params.q ?? '');
  const [query, setQuery] = useState(params.q ?? '');
  const [filters, setFilters] = useState<Filters>({ ...DEFAULTS, availableNow: params.availableNow === '1', sort: (['distance', 'rating', 'price'] as const).find((k) => k === params.sort) ?? 'relevance' });
  const [categoryId, setCategoryId] = useState<string | undefined>(params.categoryId);
  const [categoryName, setCategoryName] = useState<string | undefined>(params.categoryName);
  const [sheet, setSheet] = useState(false);
  const { signedIn } = useSession();
  const recent = useQuery({ queryKey: ['recent-searches'], queryFn: () => api.users.recentSearches(), enabled: signedIn });
  const qc = useQueryClient();
  const { open: openHelpId } = useOpenHelpId();
  const clearRecent = async () => {
    qc.setQueryData(['recent-searches'], []);
    try { await api.users.clearRecentSearches(); toast.success('Recent searches cleared'); } catch { void recent.refetch(); }
  };
  const cats = useCategories();
  // Typed words that name a service become one-tap suggestions ("plumb" -> Plumber).
  const suggestions = useMemo(() => (categoryId ? [] : matchCategories(cats.data ?? [], text, 4).filter((m) => m.item.parentId)), [cats.data, text, categoryId]);
  const pickCategory = (id: string, name: string) => { setCategoryId(id); setCategoryName(name); setText(''); setQuery(''); };

  React.useEffect(() => { const t = setTimeout(() => setQuery(parseHelpId(text) ? '' : text.trim()), 350); return () => clearTimeout(t); }, [text]);

  const input = useMemo(() => {
    const i: Partial<DiscoverySearchInput> & { lat: number; lng: number } = {
      lat: loc.coords.lat, lng: loc.coords.lng, radiusKm: filters.radiusKm, sort: filters.sort,
      q: query || undefined, categoryId, minRating: filters.minRating, minExperience: filters.minExperience,
      maxPricePaise: filters.maxPriceRupees ? filters.maxPriceRupees * 100 : undefined,
      availableNow: filters.availableNow || undefined, verifiedOnly: filters.verifiedOnly || undefined,
      language: filters.language, serviceMode: filters.serviceMode,
    };
    return i;
  }, [loc.coords, filters, query, categoryId]);

  const q = useInfiniteQuery({
    queryKey: ['search', input],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => api.discovery.search({ ...input, cursor: pageParam }),
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
  });
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];
  const n = count(filters);


  const renderItem = useCallback(({ item }: { item: (typeof items)[number] }) => (
    <ProviderCard p={item} onPress={() => router.push(`/provider/${item.slug}`)} saved={saved.isSaved(item.id)} onToggleSave={() => saved.toggle(item.id)} compared={cmp.has(item.id)} onToggleCompare={() => cmp.toggle(item)} />
  ), [router, saved, cmp]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={standalone ? ['top', 'left', 'right', 'bottom'] : ['top', 'left', 'right']}>
      {/* Same top bar as Home: one round search box and the area. No filters: this is about people, not a service catalogue. */}
      <View style={{ backgroundColor: colors.white, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 12, gap: 10, borderBottomWidth: 1, borderBottomColor: colors.divider, zIndex: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {standalone ? <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityRole="button" accessibilityLabel="Back" hitSlop={6} style={{ width: 40, height: 40, marginLeft: -8, alignItems: 'center', justifyContent: 'center' }}><ChevronLeft size={26} color={colors.text} /></Pressable> : null}
          <View style={[{ flex: 1, height: 58, borderRadius: 29, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, borderWidth: 1, borderColor: colors.border }, shadowMd]}>
            <View style={{ flexShrink: 0 }}><Search size={20} color={colors.text} strokeWidth={2.5} /></View>
            <TextInput
              value={text} onChangeText={setText} placeholder={categoryName ? `Search in ${categoryName}` : 'Name, work or help ID'} placeholderTextColor={colors.textMuted} returnKeyType="search" accessibilityLabel="Search by name, work or help ID" onSubmitEditing={() => openHelpId(text)}
              style={{ flex: 1, minWidth: 0, height: 56, fontFamily: 'Figtree_500Medium', fontSize: 15, color: colors.text }}
            />
            {text ? <Pressable onPress={() => setText('')} hitSlop={8} accessibilityRole="button" accessibilityLabel="Clear search"><X size={18} color={colors.textMuted} /></Pressable> : null}
          </View>
          <Pressable onPress={() => setSheet(true)} accessibilityRole="button" accessibilityLabel={`Filters${n ? `, ${n} applied` : ''}`}
            style={({ pressed }) => [{ width: 58, height: 58, borderRadius: 29, borderWidth: 1, borderColor: n ? colors.ink : colors.border, backgroundColor: pressed ? colors.surfaceMuted : n ? colors.surfaceMuted : colors.white, alignItems: 'center', justifyContent: 'center' }, shadowMd]}>
            <SlidersHorizontal size={20} color={colors.text} />
            {n ? <CountDot n={n} /> : null}
          </Pressable>
        </View>
        <HelpIdHit text={text} />
        {categoryId ? (
          <View style={{ flexDirection: 'row' }}>
            <Chip selected label={categoryName ?? 'Category'} icon={<X size={14} color={colors.white} />} onPress={() => (standalone ? router.back() : (setCategoryId(undefined), setCategoryName(undefined)))} />
          </View>
        ) : null}
        {suggestions.length ? (
          <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, alignItems: 'center' }}>
            {suggestions.map(({ item }) => <Chip key={item.id} label={item.name} icon={<Search size={13} color={colors.text} />} onPress={() => pickCategory(item.id, item.name)} />)}
          </ScrollView>
        ) : !text && !categoryId ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, alignItems: 'center' }}>
            <Chip label="Jobs near you" icon={<BriefcaseBusiness size={14} color={colors.text} />} onPress={() => router.push('/jobs')} />
            {recent.data?.length ? <T v="caption" style={{ marginLeft: 6 }}>Recent</T> : null}
            {(recent.data ?? []).slice(0, 6).map((r) => <Chip key={r.id} label={r.query} onPress={() => { if (!openHelpId(r.query)) { setText(r.query); setQuery(r.query); } }} />)}
            {recent.data?.length ? <Pressable onPress={() => void clearRecent()} accessibilityRole="button" accessibilityLabel="Clear recent searches" hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 6, height: 36 }}>
              <X size={14} color={colors.textSubtle} />
              <T weight={600} color={colors.textSubtle} style={{ fontSize: 13 }}>Clear</T>
            </Pressable> : null}
          </ScrollView>
        ) : null}
      </View>

      {!q.data ? (q.isError ? <ErrorState what="results" error={q.error} onRetry={() => q.refetch()} /> : <ListSkeleton />) : (
          <FlatList
            data={items} keyExtractor={(p) => p.id} renderItem={renderItem}
            contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 4, flexGrow: 1, width: '100%', maxWidth: 720, alignSelf: 'center' }}
            refreshControl={<RefreshControl refreshing={q.isRefetching && !q.isFetchingNextPage} onRefresh={async () => { await q.refetch(); }} tintColor={colors.teal700} />}
            onEndReached={() => { if (q.hasNextPage && !q.isFetchingNextPage) q.fetchNextPage(); }} onEndReachedThreshold={0.5}
            ListFooterComponent={q.isFetchingNextPage ? <ListSkeleton count={1} /> : undefined}
            ListEmptyComponent={<EmptyState icon={<SearchX size={28} color={colors.textMuted} />} title="No professionals found" body="Try another name or kind of work, or fewer filters." actionLabel={n ? 'Clear filters' : undefined} onAction={() => setFilters(DEFAULTS)} />}
          />
        )}

      <CompareBar />
      <FilterSheet visible={sheet} onClose={() => setSheet(false)} value={filters} onApply={(f) => { setFilters(f); setSheet(false); }} />
    </SafeAreaView>
  );
}

function Opt<K extends string | number | undefined>({ label, options, value, onChange }: { label: string; options: { key: K; label: string }[]; value: K; onChange: (k: K) => void }) {
  return (
    <View style={{ gap: 10 }}>
      <T v="overline">{label}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map((o) => <Chip key={String(o.key)} label={o.label} selected={o.key === value} onPress={() => onChange(o.key)} />)}
      </View>
    </View>
  );
}

function FilterSheet({ visible, onClose, value, onApply }: { visible: boolean; onClose: () => void; value: Filters; onApply: (f: Filters) => void }) {
  const [f, setF] = useState(value);
  const [custom, setCustom] = useState('');
  React.useEffect(() => { if (visible) { setF(value); setCustom([1, 3, 5, 10, 25].includes(value.radiusKm) ? '' : String(value.radiusKm)); } }, [visible, value]);
  const set = (p: Partial<Filters>) => setF((x) => ({ ...x, ...p }));
  return (
    <Sheet
      visible={visible} onClose={onClose} title="Filters"
      footer={<View style={{ flexDirection: 'row', gap: 12 }}>
        <Button kind="secondary" title="Reset" style={{ flex: 1 }} onPress={() => { setF(DEFAULTS); setCustom(''); }} />
        <Button title="Show results" style={{ flex: 2 }} onPress={() => onApply(f)} />
      </View>}
    >
      <Opt label="Distance" value={[1, 3, 5, 10, 25].includes(f.radiusKm) ? f.radiusKm : -1} onChange={(k) => { if (k === -1) return; setCustom(''); set({ radiusKm: k }); }} options={[1, 3, 5, 10, 25].map((k) => ({ key: k as number, label: `${k} km` }))} />
      <Input label="Custom distance (km)" keyboardType="number-pad" value={custom} placeholder="e.g. 15" onChangeText={(t) => { const d = t.replace(/\D/g, ''); setCustom(d); const n = Number(d); if (n >= 1 && n <= 100) set({ radiusKm: n }); }} />
      <Opt label="Rating" value={f.minRating} onChange={(k) => set({ minRating: k })} options={[{ key: undefined, label: 'Any' }, { key: 3, label: '3★ & up' }, { key: 4, label: '4★ & up' }, { key: 4.5, label: '4.5★ & up' }]} />
      <Opt label="Experience" value={f.minExperience} onChange={(k) => set({ minExperience: k })} options={[{ key: undefined, label: 'Any' }, { key: 2, label: '2+ yrs' }, { key: 5, label: '5+ yrs' }, { key: 10, label: '10+ yrs' }]} />
      <Input label={'Max price (₹)'} keyboardType="number-pad" value={f.maxPriceRupees ? String(f.maxPriceRupees) : ''} placeholder="No limit" hint={f.maxPriceRupees ? `Up to ${formatINR(f.maxPriceRupees * 100)}` : undefined} onChangeText={(t) => set({ maxPriceRupees: t.replace(/\D/g, '') ? Number(t.replace(/\D/g, '')) : undefined })} />
      <View style={{ gap: 10 }}>
        <T v="overline">Availability and trust</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Chip label="Available now" selected={f.availableNow} onPress={() => set({ availableNow: !f.availableNow })} />
        </View>
      </View>
      <Opt label="Language" value={f.language} onChange={(k) => set({ language: k })} options={[{ key: undefined, label: 'Any' }, ...LANGS.map((l) => ({ key: l as string | undefined, label: l }))]} />
      <Opt label="Service mode" value={f.serviceMode} onChange={(k) => set({ serviceMode: k })} options={[{ key: undefined, label: 'Any' }, { key: 'ONSITE' as const, label: 'Offline (visits)' }, { key: 'REMOTE' as const, label: 'Online' }]} />
      <Opt label="Sort by" value={f.sort} onChange={(k) => set({ sort: k })} options={[{ key: 'relevance' as const, label: 'Best match' }, { key: 'distance' as const, label: 'Nearest' }, { key: 'rating' as const, label: 'Top rated' }, { key: 'price' as const, label: 'Lowest price' }]} />
    </Sheet>
  );
}
