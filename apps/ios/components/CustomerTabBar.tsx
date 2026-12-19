import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Home, MessageCircle, UserPlus, UserRound, UsersRound } from 'lucide-react-native';
import { colors } from '@/lib/theme';
import { feel } from '@/lib/feel';
import { Press } from './ui/Press';
import { T } from './ui/Text';

const TABS = [
  { to: '/', title: 'Home', Icon: Home },
  { to: '/explore', title: 'Discover', Icon: UsersRound },
  { to: '/register', title: 'Get listed', Icon: UserPlus, raised: true },
  { to: '/inbox', title: 'Messages', Icon: MessageCircle },
  { to: '/profile', title: 'Profile', Icon: UserRound },
] as const;

/** The same bottom bar as the main tabs, for pages opened from them (categories), so it stays on every page. */
export function CustomerTabBar() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, 8), paddingTop: 8, flexDirection: 'row' }}>
      {TABS.map((t) => {
        const go = () => { feel.nav(); router.navigate(t.to as never); };
        if ('raised' in t) {
          return (
            <Press key={t.to} onPress={go} scaleTo={0.92} accessibilityRole="tab" accessibilityLabel={t.title} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
              <View style={{ width: 50, height: 50, borderRadius: 25, marginTop: -18, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: colors.white }}>
                <t.Icon size={22} color={colors.white} />
              </View>
              <T weight={600} color={colors.textMuted} style={{ fontSize: 11.5, lineHeight: 14 }}>{t.title}</T>
            </Press>
          );
        }
        return (
          <Press key={t.to} onPress={go} scaleTo={0.9} accessibilityRole="tab" accessibilityLabel={t.title} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
            <View style={{ height: 32, alignItems: 'center', justifyContent: 'center' }}><t.Icon size={22} color={colors.textMuted} /></View>
            <T weight={500} color={colors.textMuted} style={{ fontSize: 11.5, lineHeight: 14 }}>{t.title}</T>
          </Press>
        );
      })}
    </View>
  );
}
