import React from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Button, RoundPhoto, T } from '@/components/ui';
import { NearbyPeople } from '@/components/NearbyPeople';
import { useSession } from '@/lib/session';
import { colors } from '@/lib/theme';

const FACTS = [
  ['Found by people nearby', 'You show up when someone near you searches your name or your work.'],
  ['Messages, not cold calls', 'People write to you in the app. Share your number only if you want.'],
  ['Your pace', 'Mark yourself available, busy or away, and change it anytime.'],
  ['No commission', 'Whatever you earn from the work is yours.'],
] as const;
const STEPS = ['Basic info', 'Your work', 'Photo and about you', 'Location and hours', 'Prices', 'Go live'];

/** The identity card a person gets on help, previewed with their own name. This is the screen's one rich moment. */
/** Preview of the person's own row, drawn exactly like people appear in Discover. */
function CardPreview({ name }: { name: string }) {
  return (
    <View style={{ marginHorizontal: 20, borderRadius: 16, backgroundColor: colors.surfaceMuted, padding: 16 }}>
      <View style={{ backgroundColor: colors.white, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 4, borderWidth: 1, borderColor: colors.border }} pointerEvents="none">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}>
          <RoundPhoto p={{ displayName: name, avatarUrl: null, availableNow: true }} size={58} />
          <View style={{ flex: 1, gap: 1 }}>
            <T weight={600} numberOfLines={1} style={{ fontSize: 15, lineHeight: 20 }}>{name}</T>
            <T numberOfLines={1} color={colors.textSubtle} style={{ fontSize: 14, lineHeight: 18 }}>Your work since {new Date().getFullYear() - 6}</T>
            <T v="caption" numberOfLines={1}>New · 2 km</T>
          </View>
          <View style={{ height: 34, paddingHorizontal: 14, borderRadius: 10, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' }}>
            <T weight={600} color={colors.white} style={{ fontSize: 14, lineHeight: 18 }}>Message</T>
          </View>
        </View>
      </View>
      <T v="caption" align="center" style={{ marginTop: 10 }}>How people near you will see you</T>
    </View>
  );
}

export default function Register() {
  const router = useRouter();
  const { me, switchMode } = useSession();
  const isPro = !!me?.hasProviderProfile;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.white }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40, gap: 28, width: '100%', maxWidth: 720, alignSelf: 'center' }}>
        <View style={{ paddingHorizontal: 20, paddingTop: 16, gap: 8 }}>
          <T v="display" style={{ fontSize: 28, lineHeight: 34 }}>Show people the work you do</T>
          <T color={colors.textSubtle} style={{ fontSize: 16, lineHeight: 23 }}>A free page with your name, your work and how long you have done it. People nearby find you and message you.</T>
        </View>

        <CardPreview name={me?.name?.trim() || 'Your name'} />

        <View style={{ paddingHorizontal: 20, gap: 12 }}>
          {isPro
            ? <Button size="lg" title="Go to your professional area" onPress={() => void switchMode('provider')} />
            : <Button size="lg" title="Create your page" onPress={() => router.push('/onboarding')} />}
          <T v="caption" align="center">About 5 minutes · free to list</T>
        </View>

        <View style={{ paddingHorizontal: 20 }}>
          <T v="heading" style={{ fontSize: 19, lineHeight: 24, marginBottom: 4 }}>Six short steps</T>
          {STEPS.map((s, i) => (
            <View key={s} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 48, borderBottomWidth: i < STEPS.length - 1 ? 1 : 0, borderBottomColor: colors.divider }}>
              <T weight={600} color={colors.brand} style={{ width: 20, fontVariant: ['tabular-nums'] }}>{i + 1}</T>
              <T>{s}</T>
            </View>
          ))}
        </View>

        <View style={{ paddingHorizontal: 20, gap: 20 }}>
          {FACTS.map(([title, body]) => (
            <View key={title} style={{ gap: 4 }}>
              <T v="heading">{title}</T>
              <T color={colors.textSubtle}>{body}</T>
            </View>
          ))}
        </View>

        <NearbyPeople title="Already on help near you" />
      </ScrollView>
    </SafeAreaView>
  );
}
