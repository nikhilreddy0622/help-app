import React from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Award, Medal, CalendarClock, Eye, IndianRupee, ImagePlus, MapPin, Camera, UserRound, Briefcase, ChevronRight, Heart, Bookmark, ShieldCheck } from 'lucide-react-native';
import { Group, QueryBoundary, Row, TabHeader } from '@/components/Screen';
import { ModeSwitch } from '@/components/ModeSwitch';
import { Avatar, Button, Card, ListSkeleton, Pill, T } from '@/components/ui';
import { api } from '@/lib/api';
import { colors } from '@/lib/theme';

const chev = <ChevronRight size={18} color={colors.textMuted} />;
const ic = (I: typeof Award) => <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}><I size={18} color={colors.text} /></View>;
const SECTIONS: [string, string, typeof Award][] = [
  ['Basic info', 'basic', UserRound], ['Your work and qualification', 'details', Briefcase], ['Photo, languages and about you', 'profile', Camera],
  ['Work location', 'place', MapPin], ['Work photos', 'portfolio', ImagePlus],
];

export default function ProviderProfileEditor() {
  const router = useRouter();
  const q = useQuery({ queryKey: ['my-provider'], queryFn: () => api.providers.mine() });
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'left', 'right']}>
      <TabHeader title="My page" subtitle="What customers see about you" right={<ModeSwitch />} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 0, gap: 16, width: '100%', maxWidth: 720, alignSelf: 'center' }}>
        <QueryBoundary q={q} skeleton={<ListSkeleton count={2} />}>
          {(p) => !p ? <Button title="Set up your profile" onPress={() => router.push('/onboarding')} /> : (
            <>
              <Card style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
                <Avatar name={p.displayName} url={p.avatarUrl} size={56} />
                <View style={{ flex: 1, gap: 4 }}>
                  <T v="heading" numberOfLines={1}>{p.displayName}</T>
                  <T v="caption" numberOfLines={1}>{p.headline}</T>
                  <Pill label={p.isDiscoverable ? 'Live' : p.status === 'DRAFT' ? 'Draft' : 'Hidden'} bg={p.isDiscoverable ? colors.successBg : colors.surfaceMuted} fg={p.isDiscoverable ? colors.successFg : '#334155'} />
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {[
                    { n: p.recommendCount, one: 'like', many: 'likes', icon: <Heart size={16} color={colors.danger} fill={colors.danger} /> },
                    { n: p.saveCount ?? 0, one: 'save', many: 'saves', icon: <Bookmark size={16} color={colors.ink} fill={colors.ink} /> },
                  ].map((x) => (
                    <View key={x.one} accessible accessibilityLabel={`${x.n} ${x.n === 1 ? x.one : x.many} on your profile`}
                      style={{ alignItems: 'center', minWidth: 56, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 16, backgroundColor: colors.surfaceMuted }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        {x.icon}
                        <T display weight={700} style={{ fontSize: 18, fontVariant: ['tabular-nums'] }}>{x.n}</T>
                      </View>
                      <T v="caption" color={colors.textSubtle} style={{ fontSize: 11.5 }}>{x.n === 1 ? x.one : x.many}</T>
                    </View>
                  ))}
                </View>
              </Card>
              <Button kind="secondary" title="See my page as customers do" icon={<Eye size={18} color={colors.text} />} onPress={() => router.push(`/provider/${p.slug}`)} />
              <Group>
                {SECTIONS.map(([l, s, I]) => <Row key={l} icon={ic(I)} label={l} right={chev} onPress={() => router.push({ pathname: '/onboarding', params: { section: s, edit: '1' } })} />)}
              </Group>
              <Group>
                <Row icon={ic(ShieldCheck)} label="ID check" value={p.verification?.identity === 'APPROVED' ? 'Verified' : p.verification?.identity === 'PENDING' ? 'Under review' : 'Not done'} right={chev} onPress={() => router.push('/id-check')} />
                <Row icon={ic(Medal)} label="Certificates and awards" value={p.credentials?.length ? `${p.credentials.length} added` : 'Optional'} right={chev} onPress={() => router.push('/credentials')} />
              </Group>
            </>
          )}
        </QueryBoundary>
      </ScrollView>
    </SafeAreaView>
  );
}
