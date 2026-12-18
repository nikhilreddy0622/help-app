import React, { useMemo } from 'react';
import { Dimensions, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ArrowRight, ChevronDown, LayoutGrid, MapPin, Search } from 'lucide-react-native';
import { formatHelpId, shortWork, workSince } from '@help/domain';
import type { Category, ProviderCard } from '@help/types';
import { useQuery } from '@tanstack/react-query';
import { Button, ErrorState, Press, Skeleton, T } from '@/components/ui';
import { CatIcon } from '@/components/CategoryIcon';
import { PersonCard } from '@/components/home/PersonCard';
import { IdCard } from '@/components/identity/IdCard';
import { api } from '@/lib/api';
import { useCategories } from '@/lib/hooks';
import { useLocation } from '@/lib/location';
import { useSession } from '@/lib/session';
import { colors, shadowMd, tileColor } from '@/lib/theme';

const PAD = 20;
const GAP = 12;
/** Home shows the owner's 20 main sectors, always in the same order (PDF order, Health first). */
const SECTORS_SHOWN = 20;
const screenW = () => Math.min(Dimensions.get('window').width, 720);
const sectorW = () => Math.floor((screenW() - PAD * 2 - GAP * 2) / 3);

function SectionHead({ title, action, onPress }: { title: string; action?: string; onPress?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: PAD, minHeight: 32 }}>
      <T v="title" style={{ flex: 1, fontSize: 19, lineHeight: 25 }}>{title}</T>
      {action && onPress ? (
        <Press onPress={onPress} feedback="tap" hitSlop={8} accessibilityRole="button" accessibilityLabel={action} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <T weight={600} color={colors.brand} style={{ fontSize: 14 }}>{action}</T>
          <ArrowRight size={15} color={colors.brand} />
        </Press>
      ) : null}
    </View>
  );
}

/** A sector: its symbol on a soft square, the name underneath. */
function SectorTile({ group, w, onPress }: { group: Category; w: number; onPress: () => void }) {
  const t = tileColor(group.name);
  return (
    <Press onPress={onPress} feedback="tap" accessibilityRole="button" accessibilityLabel={group.name} scaleTo={0.94} style={{ width: w, gap: 8 }}>
      <View style={{ width: w, height: Math.round(w * 0.74), borderRadius: 18, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
        <CatIcon name={group.icon} size={Math.round(w * 0.3)} color={t.fg} />
      </View>
      <T align="center" weight={500} numberOfLines={2} style={{ fontSize: 13, lineHeight: 17 }}>{group.name}</T>
    </Press>
  );
}

/** Last tile in the grid: opens every category (owner 2026-12-18: fills the empty space after the 20). */
function MoreTile({ w, onPress }: { w: number; onPress: () => void }) {
  return (
    <Press onPress={onPress} feedback="tap" accessibilityRole="button" accessibilityLabel="More categories" scaleTo={0.94} style={{ width: w, gap: 8 }}>
      <View style={{ width: w, height: Math.round(w * 0.74), borderRadius: 18, borderWidth: 1.5, borderColor: colors.borderStrong, borderStyle: 'dashed', backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' }}>
        <LayoutGrid size={Math.round(w * 0.26)} color={colors.text} />
      </View>
      <T align="center" weight={600} numberOfLines={2} style={{ fontSize: 13, lineHeight: 17 }}>More categories</T>
    </Press>
  );
}

/** Home: who is working around you, find people by their work, and your own work card. */
export default function Home() {
  const router = useRouter();
  const loc = useLocation();
  const { me, switchMode } = useSession();
  const cats = useCategories();
  const coords = loc.coords;
  const feedQ = useQuery({ queryKey: ['home-feed', coords.lat, coords.lng], queryFn: () => api.discovery.home(coords), staleTime: 60_000 });
  const area = loc.detecting ? 'Finding you…' : loc.label.split(',')[0];

  const people = useMemo(() => {
    const f = feedQ.data;
    if (!f) return [] as ProviderCard[];
    const seen = new Set<string>();
    return [...f.availableNow, ...f.recentlyActive, ...f.topRated].filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true))).slice(0, 12);
  }, [feedQ.data]);

  // Fixed order for every region: the catalogue's own order (sortOrder), never re-sorted by what is nearby.
  const sectors = useMemo(() => {
    const all = cats.data ?? [];
    return all.filter((c) => !c.parentId && all.some((k) => k.parentId === c.id));
  }, [cats.data]);
  const w = sectorW();
  const isPro = !!me?.hasProviderProfile;
  const mine = useQuery({ queryKey: ['my-provider'], queryFn: () => api.providers.mine(), enabled: isPro });
  const p = mine.data;
  const myCard = p ? {
    name: p.displayName, photo: p.avatarUrl, idNumber: formatHelpId(p.helpId, p.stateCode),
    work: workSince(p.skills[0] ?? shortWork(cats.data?.find((c) => c.id === p.primaryCategoryId)?.name ?? p.headline ?? 'Your work'), p.experienceYears),
    area: [p.locality, p.city].filter(Boolean).join(', ') || null, live: p.isDiscoverable,
  } : null;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40, width: '100%', maxWidth: 720, alignSelf: 'center' }} stickyHeaderIndices={[1]}>
        <View style={{ height: 10 }} />

        {/* Search, with the area centred under it (Airbnb style); both stay pinned while the page scrolls. */}
        <View style={{ paddingHorizontal: PAD, paddingTop: 4, paddingBottom: 12, backgroundColor: colors.bg, alignItems: 'stretch' }}>
          <Press onPress={() => router.push('/search')} feedback="tap" accessibilityRole="search" accessibilityLabel="Search" scaleTo={0.98}
            style={[{ height: 58, borderRadius: 29, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 20, borderWidth: 1, borderColor: colors.border }, shadowMd]}>
            <Search size={20} color={colors.ink} strokeWidth={2.5} />
            <T weight={700} color={colors.ink} style={{ fontSize: 15.5 }}>Search</T>
          </Press>
          <Press onPress={() => router.push('/location')} feedback="tap" accessibilityRole="button" accessibilityLabel={`Change location, ${loc.label}`} hitSlop={6}
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, alignSelf: 'center', minHeight: 36, marginTop: 10, paddingHorizontal: 14, borderRadius: 18, backgroundColor: colors.surfaceMuted }}>
            <MapPin size={15} color={colors.ink} strokeWidth={2.5} />
            <T weight={600} numberOfLines={1} style={{ fontSize: 14, maxWidth: 240 }}>{area}</T>
            <ChevronDown size={15} color={colors.text} />
          </Press>
        </View>

        <View style={{ gap: 32, paddingTop: 12 }}>
          {/* Explore categories: the 20 main sectors; the rest live under More categories. */}
          <View style={{ gap: 14 }}>
            <SectionHead title="Explore categories" action="More categories" onPress={() => router.push('/services')} />
            {!cats.data ? (cats.isError ? <ErrorState what="services" error={cats.error} onRetry={() => cats.refetch()} /> : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: GAP, paddingHorizontal: PAD }}>
                {Array.from({ length: 9 }, (_, i) => <Skeleton key={i} w={w} h={Math.round(w * 0.74)} r={18} />)}
              </View>
            )) : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP, rowGap: 18, paddingHorizontal: PAD }}>
                {sectors.slice(0, SECTORS_SHOWN).map((g) => <SectorTile key={g.id} group={g} w={w} onPress={() => router.push(`/category/${g.id}`)} />)}
                <MoreTile w={w} onPress={() => router.push('/services')} />
              </View>
            )}
          </View>

          {/* Your help card, with a way to view it */}
          <View style={{ marginHorizontal: PAD, borderRadius: 24, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, padding: 20, gap: 16, overflow: 'hidden' }}>
            <View style={{ gap: 6 }}>
              <T v="title" style={{ fontSize: 21, lineHeight: 27 }}>{isPro ? 'Your help card' : 'Get your help card'}</T>
              <T color={colors.textSubtle}>{isPro ? 'Your identity on help. View it, share it and keep it up to date.' : 'Every person, every profession: one card so people near you can find you.'}</T>
            </View>
            <Press onPress={() => (isPro ? void switchMode('provider') : router.push('/onboarding'))} feedback="tap" accessibilityRole="button" accessibilityLabel={isPro ? 'View my help card' : 'Get my help card'} style={{ alignItems: 'center' }}>
              <IdCard sample={!myCard} width={Math.min(screenW() - PAD * 2 - 40, 320)} data={myCard ?? { name: me?.name?.trim() || 'Your name', work: 'Your work', area, idNumber: 'IN 0000 0000', live: false }} />
            </Press>
            {isPro
              ? <Button size="lg" title="View my card" onPress={() => void switchMode('provider')} />
              : <Button size="lg" title="Get my help card" onPress={() => router.push('/onboarding')} />}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
