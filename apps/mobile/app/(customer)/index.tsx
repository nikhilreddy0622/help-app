import React, { useMemo } from 'react';
import { Dimensions, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ArrowRight, ChevronDown, MapPin, Search } from 'lucide-react-native';
import type { Category } from '@help/types';
import { useQuery } from '@tanstack/react-query';
import { ErrorState, Press, Skeleton, T } from '@/components/ui';
import { CatIcon } from '@/components/CategoryIcon';
import { api } from '@/lib/api';
import { useCategories } from '@/lib/hooks';
import { useLocation } from '@/lib/location';
import { colors, shadowMd, tileColor } from '@/lib/theme';

const PAD = 20;
const GAP = 12;
const TOP = 12;
/** Grid: three sectors per row. */
const sectorW = () => Math.floor((Math.min(Dimensions.get('window').width, 720) - PAD * 2 - GAP * 2) / 3);
/** Strip: three columns with a sliver of the next one showing, so it reads as swipeable (like Airbnb rows). */
const stripW = () => Math.floor((Math.min(Dimensions.get('window').width, 720) - PAD - GAP * 3) / 3.25);
const STRIP_ROWS = 2;

/** A sector: its symbol on a soft square, the name underneath (like an app grid). */
function SectorTile({ group, near, w, onPress }: { group: Category; kinds: number; near: number; w: number; onPress: () => void }) {
  const t = tileColor(group.name);
  return (
    <Press onPress={onPress} accessibilityRole="button" accessibilityLabel={`${group.name}${near ? `, ${near} people near you` : ''}`} scaleTo={0.94} style={{ width: w, alignItems: 'center', gap: 8 }}>
      <View style={{ width: w, height: Math.round(w * 0.78), borderRadius: 18, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
        <CatIcon name={group.icon} size={Math.round(w * 0.3)} color={t.fg} />
      </View>
      <T align="center" numberOfLines={2} style={{ fontSize: 13, lineHeight: 17, paddingHorizontal: 2 }}>{group.name}</T>
    </Press>
  );
}

function HomeSkeleton() {
  const w = sectorW();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: GAP, paddingHorizontal: PAD }}>
      {Array.from({ length: 12 }, (_, i) => <Skeleton key={i} w={w} h={Math.round(w * 0.78)} r={18} />)}
    </View>
  );
}

/** Home: one search box, the area, then the sectors by name. People are on Discover. */
export default function Home() {
  const router = useRouter();
  const loc = useLocation();
  const cats = useCategories();
  const facesQ = useQuery({ queryKey: ['faces', loc.coords.lat, loc.coords.lng], queryFn: () => api.discovery.faces(loc.coords), staleTime: 60_000 });
  const faces = facesQ.data ?? {};
  const area = loc.label.split(',')[0];

  const sectors = useMemo(() => {
    const all = cats.data ?? [];
    return all.filter((c) => !c.parentId).map((g) => {
      const services = all.filter((c) => c.parentId === g.id);
      return { group: g, kinds: services.length, near: services.reduce((t, c) => t + (faces[c.id]?.count ?? 0), 0) };
    }).filter((r) => r.kinds > 0)
      // Sectors with people near you first (most first), then the rest A to Z.
      .sort((a, b) => b.near - a.near || a.group.name.localeCompare(b.group.name));
  }, [cats.data, faces]);
  const w = sectorW();
  const sw = stripW();

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.white }}>
      {/* Search and area stay fixed at the top; only the rows scroll. */}
      <View style={{ backgroundColor: colors.white, paddingHorizontal: PAD, paddingTop: 10, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: colors.divider, zIndex: 2 }}>
        <Press onPress={() => router.push('/search')} accessibilityRole="search" accessibilityLabel="Search people or their work" scaleTo={0.98}
          style={[{ height: 58, borderRadius: 29, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 20, borderWidth: 1, borderColor: colors.border }, shadowMd]}>
          <Search size={20} color={colors.text} strokeWidth={2.5} />
          <T weight={700} color={colors.text} style={{ fontSize: 15 }}>Search people or their work</T>
        </Press>
        <Pressable onPress={() => router.push('/location')} accessibilityRole="button" accessibilityLabel={`Change location, ${loc.label}`} hitSlop={6}
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, alignSelf: 'center', minHeight: 36, marginTop: 10, paddingHorizontal: 14, borderRadius: 18, backgroundColor: colors.surfaceMuted }}>
          <MapPin size={15} color={colors.brand} strokeWidth={2.5} />
          <T weight={600} numberOfLines={1} style={{ fontSize: 14, maxWidth: 240 }}>{area}</T>
          <ChevronDown size={15} color={colors.text} />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
        <View style={{ gap: 32, paddingTop: 22 }}>
          {!cats.data ? (cats.isError ? <ErrorState what="services" error={cats.error} onRetry={() => cats.refetch()} /> : <HomeSkeleton />) : (
            <>
              {/* The first 12 sectors as a plain grid that scrolls with the page. */}
              <View style={{ gap: 14, paddingHorizontal: PAD }}>
                <T v="heading" style={{ fontSize: 20, lineHeight: 26 }}>All sectors</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP, rowGap: 18 }}>
                  {sectors.slice(0, TOP).map((r) => <SectorTile key={r.group.id} group={r.group} kinds={r.kinds} near={r.near} w={w} onPress={() => router.push(`/category/${r.group.id}`)} />)}
                </View>
              </View>

              {/* Everything after that in a sideways strip, two tiles high. */}
              {sectors.length > TOP ? (
                <View style={{ gap: 14 }}>
                  <Pressable onPress={() => router.push('/services')} accessibilityRole="button" accessibilityLabel={`More sectors, ${sectors.length - TOP}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: PAD, minHeight: 32 }}>
                    <T v="heading" style={{ flex: 1, fontSize: 20, lineHeight: 26 }}>More sectors</T>
                    <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}><ArrowRight size={17} color={colors.text} strokeWidth={2.25} /></View>
                  </Pressable>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={(sw + GAP) * 3} contentContainerStyle={{ gap: GAP, paddingHorizontal: PAD }}>
                    {Array.from({ length: Math.ceil((sectors.length - TOP) / STRIP_ROWS) }, (_, c) => (
                      <View key={c} style={{ gap: 18 }}>
                        {sectors.slice(TOP + c * STRIP_ROWS, TOP + c * STRIP_ROWS + STRIP_ROWS).map((r) => <SectorTile key={r.group.id} group={r.group} kinds={r.kinds} near={r.near} w={sw} onPress={() => router.push(`/category/${r.group.id}`)} />)}
                      </View>
                    ))}
                  </ScrollView>
                </View>
              ) : null}

              <Pressable onPress={() => router.push('/services')} accessibilityRole="button" accessibilityLabel="Browse all kinds of work"
                style={({ pressed }) => ({ marginHorizontal: PAD, minHeight: 64, paddingHorizontal: 16, borderRadius: 16, borderWidth: 1, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: pressed ? colors.surfaceMuted : colors.white })}>
                <View style={{ flex: 1 }}>
                  <T weight={600}>Browse all kinds of work</T>
                  <T v="caption">Every kind of work, A to Z</T>
                </View>
                <ArrowRight size={18} color={colors.text} />
              </Pressable>
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
