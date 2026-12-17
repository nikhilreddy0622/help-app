import React, { useMemo } from 'react';
import { Dimensions, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ArrowRight, BriefcaseBusiness, ChevronDown, MapPin, Search } from 'lucide-react-native';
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
import { colors, tileColor } from '@/lib/theme';

const PAD = 20;
const GAP = 12;
const SECTORS_SHOWN = 9;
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
function SectorTile({ group, near, w, onPress }: { group: Category; near: number; w: number; onPress: () => void }) {
  const t = tileColor(group.name);
  return (
    <Press onPress={onPress} feedback="tap" accessibilityRole="button" accessibilityLabel={`${group.name}${near ? `, ${near} people near you` : ''}`} scaleTo={0.94} style={{ width: w, gap: 8 }}>
      <View style={{ width: w, height: Math.round(w * 0.74), borderRadius: 18, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
        <CatIcon name={group.icon} size={Math.round(w * 0.3)} color={t.fg} />
        {near ? (
          <View style={{ position: 'absolute', right: 8, top: 8, minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' }}>
            <T weight={700} style={{ fontSize: 11.5, lineHeight: 14, fontVariant: ['tabular-nums'] }}>{near}</T>
          </View>
        ) : null}
      </View>
      <T align="center" weight={500} numberOfLines={2} style={{ fontSize: 13, lineHeight: 17 }}>{group.name}</T>
    </Press>
  );
}

/** Home: who is working around you, find people by their work, and your own work card. */
export default function Home() {
  const router = useRouter();
  const jobsLoc = useLocation();
  const jobs = useQuery({ queryKey: ['jobs-near', jobsLoc.coords.lat, jobsLoc.coords.lng], queryFn: () => api.jobs.search({ lat: jobsLoc.coords.lat, lng: jobsLoc.coords.lng, limit: 20 }), staleTime: 5 * 60_000 });
  const jobsN = jobs.data?.items.length ?? 0;
  const jobsLabel = jobsN ? `${jobsN}${jobs.data?.meta?.nextCursor ? '+' : ''} ${jobsN === 1 ? 'job' : 'jobs'} near you. See who is hiring.` : 'See who is hiring near you.';
  const loc = useLocation();
  const { me, switchMode } = useSession();
  const cats = useCategories();
  const coords = loc.coords;
  const feedQ = useQuery({ queryKey: ['home-feed', coords.lat, coords.lng], queryFn: () => api.discovery.home(coords), staleTime: 60_000 });
  const facesQ = useQuery({ queryKey: ['faces', coords.lat, coords.lng], queryFn: () => api.discovery.faces(coords), staleTime: 60_000 });
  const faces = facesQ.data ?? {};
  const area = loc.detecting ? 'Finding you…' : loc.label.split(',')[0];

  const people = useMemo(() => {
    const f = feedQ.data;
    if (!f) return [] as ProviderCard[];
    const seen = new Set<string>();
    return [...f.availableNow, ...f.recentlyActive, ...f.topRated].filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true))).slice(0, 12);
  }, [feedQ.data]);

  const sectors = useMemo(() => {
    const all = cats.data ?? [];
    return all.filter((c) => !c.parentId).map((g) => {
      const kids = all.filter((c) => c.parentId === g.id);
      return { group: g, kinds: kids.length, near: kids.reduce((t, c) => t + (faces[c.id]?.count ?? 0), 0) };
    }).filter((r) => r.kinds > 0)
      .sort((a, b) => b.near - a.near || a.group.name.localeCompare(b.group.name));
  }, [cats.data, faces]);
  const w = sectorW();
  const isPro = !!me?.hasProviderProfile;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40, width: '100%', maxWidth: 720, alignSelf: 'center' }} stickyHeaderIndices={[1]}>
        {/* Area + title */}
        <View style={{ paddingHorizontal: PAD, paddingTop: 10, gap: 6 }}>
          <Press onPress={() => router.push('/location')} feedback="tap" accessibilityRole="button" accessibilityLabel={`Change location, ${loc.label}`} hitSlop={8}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', minHeight: 32 }}>
            <MapPin size={16} color={colors.brand} strokeWidth={2.4} />
            <T weight={700} numberOfLines={1} style={{ fontSize: 15, maxWidth: 260 }}>{area}</T>
            <ChevronDown size={16} color={colors.text} />
          </Press>
          <T v="display" style={{ fontSize: 30, lineHeight: 36 }}>Every kind of work,{'\n'}right around you</T>
        </View>

        {/* Search stays pinned while the page scrolls. */}
        <View style={{ paddingHorizontal: PAD, paddingTop: 16, paddingBottom: 12, backgroundColor: colors.bg }}>
          <Press onPress={() => router.push('/search')} feedback="tap" accessibilityRole="search" accessibilityLabel="Search a name or a kind of work" scaleTo={0.98}
            style={{ height: 54, borderRadius: 16, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, borderWidth: 1, borderColor: colors.border }}>
            <Search size={20} color={colors.text} strokeWidth={2.3} />
            <T color={colors.textMuted} style={{ fontSize: 15.5 }}>Plumber, tutor, farmer, a name…</T>
          </Press>
        </View>

        <View style={{ gap: 32, paddingTop: 12 }}>
          {/* People near you */}
          <View style={{ gap: 14 }}>
            <SectionHead title="People near you" action="See all" onPress={() => router.push('/explore')} />
            {feedQ.isError ? <ErrorState what="people near you" error={feedQ.error} onRetry={() => feedQ.refetch()} /> : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={148 + GAP} contentContainerStyle={{ gap: GAP, paddingHorizontal: PAD }}>
                {!feedQ.data
                  ? Array.from({ length: 4 }, (_, i) => <View key={i} style={{ gap: 8 }}><Skeleton w={148} h={166} r={18} /><Skeleton w={110} h={14} /><Skeleton w={80} h={12} /></View>)
                  : people.length
                    ? people.map((p) => <PersonCard key={p.id} p={p} onPress={() => router.push(`/provider/${p.slug}`)} />)
                    : <T color={colors.textMuted} style={{ paddingVertical: 20 }}>No one listed here yet. Be the first.</T>}
              </ScrollView>
            )}
          </View>

          {/* Find by work */}
          <View style={{ gap: 14 }}>
            <SectionHead title="Find by work" action="All work" onPress={() => router.push('/services')} />
            {!cats.data ? (cats.isError ? <ErrorState what="services" error={cats.error} onRetry={() => cats.refetch()} /> : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: GAP, paddingHorizontal: PAD }}>
                {Array.from({ length: 9 }, (_, i) => <Skeleton key={i} w={w} h={Math.round(w * 0.74)} r={18} />)}
              </View>
            )) : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP, rowGap: 18, paddingHorizontal: PAD }}>
                {sectors.slice(0, SECTORS_SHOWN).map((r) => <SectorTile key={r.group.id} group={r.group} near={r.near} w={w} onPress={() => router.push(`/category/${r.group.id}`)} />)}
              </View>
            )}
          </View>

          {/* Jobs: for people looking for work */}
          <Press onPress={() => router.push('/jobs')} feedback="nav" accessibilityRole="button" accessibilityLabel={`Looking for work? ${jobsLabel}`}
            style={{ marginHorizontal: PAD, borderRadius: 24, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
              <BriefcaseBusiness size={24} color="#fff" />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T display weight={700} style={{ fontSize: 17, lineHeight: 22 }}>Looking for work?</T>
              <T color={colors.textSubtle} style={{ fontSize: 14 }}>{jobsLabel}</T>
            </View>
            <ArrowRight size={20} color={colors.ink} />
          </Press>

          {/* Your own work card */}
          <View style={{ marginHorizontal: PAD, borderRadius: 24, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, padding: 20, gap: 16, overflow: 'hidden' }}>
            <View style={{ gap: 6 }}>
              <T v="title" style={{ fontSize: 21, lineHeight: 27 }}>{isPro ? 'Your work card is ready' : 'Your work deserves a name'}</T>
              <T color={colors.textSubtle}>{isPro ? 'See your card, share it, and keep your page fresh.' : 'Farmer, plumber, tailor or teacher: get your work card so people near you can find you.'}</T>
            </View>
            <View style={{ alignItems: 'center' }} pointerEvents="none">
              <IdCard sample width={Math.min(screenW() - PAD * 2 - 40, 320)} data={{ name: me?.name?.trim() || 'Your name', work: 'Your work since 2018', area: area, idNumber: 'HLP 0000 0000', since: 'today', live: false }} />
            </View>
            {isPro
              ? <Button size="lg" title="Open my work card" onPress={() => void switchMode('provider')} />
              : <Button size="lg" title="Get my work card" onPress={() => router.push('/onboarding')} />}
            {!isPro ? <T v="caption" align="center" color={colors.textSubtle}>One page · about 2 minutes · ₹9 a month</T> : null}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
