import React, { useMemo, useState } from 'react';
import { Keyboard, Pressable, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Clock, Search, X } from 'lucide-react-native';
import type { Category } from '@help/types';
import { directCategory, matchCategories, nameMatches, workIcon } from '@help/domain';
import { CatIcon } from '@/components/CategoryIcon';
import { Avatar, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useCategories } from '@/lib/hooks';
import { useLocation } from '@/lib/location';
import { useSession } from '@/lib/session';
import { colors, tileColor } from '@/lib/theme';

function RowItem({ icon, title, sub, onPress }: { icon: React.ReactNode; title: string; sub?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={sub ? `${title}, ${sub}` : title}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, minHeight: 64, paddingVertical: 8, backgroundColor: pressed ? colors.surfaceMuted : colors.white })}>
      {icon}
      <View style={{ flex: 1 }}>
        <T weight={600} numberOfLines={1} color={colors.text}>{title}</T>
        {sub ? <T v="caption" numberOfLines={1}>{sub}</T> : null}
      </View>
      <ChevronRight size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const Heading = ({ children }: { children: string }) => <T v="heading" style={{ paddingHorizontal: 20, paddingTop: 18, paddingBottom: 6, fontSize: 16 }}>{children}</T>;

/**
 * Full-screen search. A service name ("electrician", "physio") opens that service; a group name opens the group;
 * anything else searches professionals, and people whose names match are listed separately.
 */
export default function SearchScreen() {
  const router = useRouter();
  const loc = useLocation();
  const cats = useCategories();
  const { signedIn } = useSession();
  const [text, setText] = useState('');
  const [debounced, setDebounced] = useState('');
  React.useEffect(() => { const t = setTimeout(() => setDebounced(text.trim()), 250); return () => clearTimeout(t); }, [text]);

  const all = cats.data ?? [];
  const byId = useMemo(() => new Map(all.map((c) => [c.id, c])), [all]);
  const matches = useMemo(() => matchCategories(all, text, 6), [all, text]);
  const people = useQuery({
    queryKey: ['search-people', debounced, loc.coords.lat, loc.coords.lng],
    queryFn: () => api.discovery.search({ q: debounced, lat: loc.coords.lat, lng: loc.coords.lng, radiusKm: 50, limit: 20 }),
    enabled: debounced.length >= 2,
  });
  const named = (people.data?.items ?? []).filter((p) => nameMatches(p.displayName, debounced)).slice(0, 6);
  const recent = useQuery({ queryKey: ['recent-searches'], queryFn: () => api.users.recentSearches(), enabled: signedIn });

  const openCategory = (c: Category) => {
    if (c.parentId) router.replace({ pathname: '/results', params: { categoryId: c.id, categoryName: c.name } });
    else router.replace(`/category/${c.id}`);
  };
  const submit = (raw = text) => {
    const q = raw.trim();
    if (!q) return;
    Keyboard.dismiss();
    const c = directCategory(all, q);
    if (c) openCategory(c);
    else router.replace({ pathname: '/results', params: { q } });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.white }} edges={['top', 'left', 'right', 'bottom']}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.divider }}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityRole="button" accessibilityLabel="Back" hitSlop={6} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
          <ChevronLeft size={26} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1, height: 48, borderRadius: 24, borderWidth: 1, borderColor: colors.borderStrong, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14 }}>
          <Search size={18} color={colors.text} strokeWidth={2.5} />
          <TextInput autoFocus value={text} onChangeText={setText} onSubmitEditing={() => submit()} returnKeyType="search" placeholder="Name or work, e.g. Ravi or plumber" placeholderTextColor={colors.textMuted} accessibilityLabel="Search people or their work"
            style={{ flex: 1, height: 46, fontFamily: 'Inter_500Medium', fontSize: 15, color: colors.text }} />
          {text ? <Pressable onPress={() => setText('')} accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={8}><X size={18} color={colors.textMuted} /></Pressable> : null}
        </View>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 32 }}>
        {!text.trim() ? (
          recent.data?.length ? (
            <>
              <Heading>Recent searches</Heading>
              {recent.data.slice(0, 8).map((r) => (
                <RowItem key={r.id} title={r.query} icon={<View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}><Clock size={19} color={colors.text} /></View>} onPress={() => { setText(r.query); submit(r.query); }} />
              ))}
            </>
          ) : <T color={colors.textMuted} style={{ padding: 20 }}>Search a person’s name, or the work they do, like “electrician” or “tutor”.</T>
        ) : (
          <>
            {matches.length ? (
              <>
                <Heading>Work</Heading>
                {matches.map(({ item }) => {
                  const group = item.parentId ? byId.get(item.parentId) : item;
                  const t = tileColor(group?.slug ?? item.slug);
                  return (
                    <RowItem key={item.id} title={item.name} sub={item.parentId ? `${group?.name ?? 'Work'}${item.providerCount ? ` · ${item.providerCount} ${item.providerCount === 1 ? 'person' : 'people'} nearby` : ''}` : 'All work in this area'}
                      icon={<View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}><CatIcon name={item.icon ?? (item.parentId ? workIcon(item.name, item.keywords) : null) ?? group?.icon} size={21} color={t.fg} /></View>}
                      onPress={() => openCategory(item)} />
                  );
                })}
              </>
            ) : null}
            {named.length ? (
              <>
                <Heading>People</Heading>
                {named.map((p) => <RowItem key={p.id} title={p.displayName} sub={[p.categoryName, p.distanceKm != null ? `${p.distanceKm} km` : null].filter(Boolean).join(' · ')} icon={<Avatar name={p.displayName} url={p.avatarUrl} size={44} />} onPress={() => router.push(`/provider/${p.slug}`)} />)}
              </>
            ) : null}
            <View style={{ height: 8 }} />
            <RowItem title={`Search “${text.trim()}”`} sub="Everyone near you who matches"
              icon={<View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}><Search size={19} color={colors.text} /></View>}
              onPress={() => router.replace({ pathname: '/results', params: { q: text.trim() } })} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
