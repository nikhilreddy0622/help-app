import React from 'react';
import { Dimensions, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { BadgeIndianRupee, MapPin, MessageCircle, UserRound } from 'lucide-react-native';
import { Button, T } from '@/components/ui';
import { IdCard } from '@/components/identity/IdCard';
import { NearbyPeople } from '@/components/NearbyPeople';
import { useLocation } from '@/lib/location';
import { useSession } from '@/lib/session';
import { colors } from '@/lib/theme';

const WHAT = [
  { icon: UserRound, title: 'Your own work card', body: 'Your photo, name and work on one card people can trust.' },
  { icon: MapPin, title: 'Found by people near you', body: 'Show up when someone nearby searches your work or your name.' },
  { icon: MessageCircle, title: 'Messages, not cold calls', body: 'People write to you in the app. Your number stays private.' },
  { icon: BadgeIndianRupee, title: '₹9 a month, no commission', body: 'Whatever you earn from your work is yours.' },
] as const;

/** Get listed: the work card pitch, one card, one button. */
export default function Register() {
  const router = useRouter();
  const loc = useLocation();
  const { me, switchMode } = useSession();
  const isPro = !!me?.hasProviderProfile;
  const w = Math.min(Dimensions.get('window').width - 40, 360);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40, gap: 28, width: '100%', maxWidth: 720, alignSelf: 'center' }}>
        <View style={{ paddingHorizontal: 20, paddingTop: 16, gap: 8 }}>
          <T v="display">Every worker deserves an identity</T>
          <T color={colors.textSubtle} style={{ fontSize: 16, lineHeight: 23 }}>From a farmer to a plumber: get your work card and let people around you know the work you do.</T>
        </View>

        <View style={{ alignItems: 'center' }}>
          <IdCard sample width={w} data={{ name: me?.name?.trim() || 'Your name', work: 'Your work since 2015', area: loc.label.split(',')[0], idNumber: 'HLP 0000 0000', since: 'today' }} />
        </View>

        <View style={{ paddingHorizontal: 20, gap: 10 }}>
          {isPro
            ? <Button size="lg" title="Open my work card" onPress={() => void switchMode('provider')} />
            : <Button size="lg" title="Get my work card" onPress={() => router.push('/onboarding')} />}
          <T v="caption" align="center">One page · about 2 minutes</T>
        </View>

        <View style={{ marginHorizontal: 20, borderRadius: 20, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 16 }}>
          {WHAT.map(({ icon: Icon, title, body }, i) => (
            <View key={title} style={{ flexDirection: 'row', gap: 14, paddingVertical: 16, borderTopWidth: i ? 1 : 0, borderTopColor: colors.divider }}>
              <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}>
                <Icon size={19} color={colors.brand} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <T v="heading" style={{ fontSize: 16 }}>{title}</T>
                <T v="caption" color={colors.textSubtle} style={{ fontSize: 14, lineHeight: 20 }}>{body}</T>
              </View>
            </View>
          ))}
        </View>

        <NearbyPeople title="Already on help near you" />
      </ScrollView>
    </SafeAreaView>
  );
}
