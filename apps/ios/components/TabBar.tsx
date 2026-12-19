import { Directions, Gesture, GestureDetector } from 'react-native-gesture-handler';
import React, { useEffect, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { Tabs, Redirect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { colors } from '@/lib/theme';
import { useSession, type Mode } from '@/lib/session';
import { feel } from '@/lib/feel';
import { Press } from './ui/Press';
import { T } from './ui/Text';

export interface TabDef { name: string; title: string; icon: (p: { color: string; size: number }) => React.ReactNode; badge?: number; raised?: boolean }
type BarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

const PILL_W = 58;
const PILL_H = 32;

function Bar({ state, emitter, navigateToTab, tabs }: BarProps & { tabs: TabDef[] }) {
  const insets = useSafeAreaInsets();
  const [w, setW] = useState(0);
  const visible = state.routes.filter((r) => tabs.some((t) => t.name === r.name));
  const activeName = state.routes[state.index]?.name;
  const idx = Math.max(0, visible.findIndex((r) => r.name === activeName));
  const slot = w / Math.max(visible.length, 1);
  const x = useSharedValue(0);
  const activeTab = tabs.find((t) => t.name === activeName);
  useEffect(() => { if (slot) x.value = withSpring(idx * slot + (slot - PILL_W) / 2, { damping: 18, stiffness: 220, mass: 0.8 }); }, [idx, slot, x]);
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View style={{ backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, 8), paddingTop: 8 }}>
      <View onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} style={{ flexDirection: 'row' }}>
        {slot && !activeTab?.raised ? (
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, width: PILL_W, height: PILL_H, borderRadius: PILL_H / 2, backgroundColor: colors.surfaceMuted }, pill]} />
        ) : null}
        {visible.map((route) => {
          const t = tabs.find((d) => d.name === route.name)!;
          const focused = route.name === activeName;
          const go = () => {
            const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !e.defaultPrevented) { feel.nav(); navigateToTab(route.key); }
          };
          if (t.raised) {
            return (
              <Press key={route.key} onPress={go} scaleTo={0.92} accessibilityRole="tab" accessibilityLabel={t.title} accessibilityState={{ selected: focused }} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                <View style={{ width: 50, height: 50, borderRadius: 25, marginTop: -18, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: colors.white, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 6 }}>
                  {t.icon({ color: colors.white, size: 22 })}
                </View>
                <T weight={focused ? 700 : 600} color={focused ? colors.ink : colors.textMuted} style={{ fontSize: 11.5, lineHeight: 14 }}>{t.title}</T>
              </Press>
            );
          }
          return (
            <Press key={route.key} onPress={go} scaleTo={0.9} accessibilityRole="tab" accessibilityLabel={t.badge ? `${t.title}, ${t.badge} new` : t.title} accessibilityState={{ selected: focused }} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
              <View style={{ width: PILL_W, height: PILL_H, alignItems: 'center', justifyContent: 'center' }}>
                {t.icon({ color: focused ? colors.ink : colors.textMuted, size: 22 })}
                {t.badge ? (
                  <View style={{ position: 'absolute', top: -2, right: 10, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.white }}>
                    <T weight={700} color="#fff" style={{ fontSize: 10, lineHeight: 12 }}>{t.badge > 9 ? '9+' : t.badge}</T>
                  </View>
                ) : null}
              </View>
              <T weight={focused ? 700 : 500} color={focused ? colors.ink : colors.textMuted} style={{ fontSize: 11.5, lineHeight: 14 }}>{t.title}</T>
            </Press>
          );
        })}
      </View>
    </View>
  );
}

/** A quick sideways flick moves to the next or previous tab, like turning a page. Vertical scrolling is untouched. */
function SwipeTabs({ order, current, go, children }: { order: string[]; current: string; go: (name: string) => void; children: React.ReactNode }) {
  const i = order.indexOf(current);
  const move = (d: number) => { const n = order[i + d]; if (i >= 0 && n) { feel.nav(); go(n); } };
  const gesture = Gesture.Exclusive(
    Gesture.Fling().direction(Directions.LEFT).runOnJS(true).onEnd(() => move(1)),
    Gesture.Fling().direction(Directions.RIGHT).runOnJS(true).onEnd(() => move(-1)),
  );
  if (i < 0) return <>{children}</>;
  return <GestureDetector gesture={gesture}><View style={{ flex: 1 }} collapsable={false}>{children}</View></GestureDetector>;
}

/** Shared tab navigator. Redirects when the saved mode does not match the tab group.
 *  `hidden` lists routes that live in the group but should NOT show as tabs (reachable by navigation only). */
export function ModeTabs({ mode, tabs, redirect, hidden = [] }: { mode: Mode; tabs: TabDef[]; redirect: string; hidden?: string[] }) {
  const { mode: current } = useSession();
  if (current !== mode) return <Redirect href={redirect as never} />;
  // Swipe left/right between the main tabs (the raised "Get listed" button is skipped).
  const order = tabs.filter((t) => !t.raised).map((t) => t.name);
  return (
    <Tabs backBehavior="history" tabBar={(p) => <Bar {...p} tabs={tabs} />} screenOptions={{ headerShown: false, animation: 'fade' }}
      screenLayout={({ children, route, navigation }) => (
        <SwipeTabs order={order} current={route.name} go={(name) => navigation.navigate(name as never)}>{children}</SwipeTabs>
      )}>
      {tabs.map((t) => <Tabs.Screen key={t.name} name={t.name} options={{ title: t.title }} />)}
      {hidden.map((name) => <Tabs.Screen key={name} name={name} options={{ href: null }} />)}
    </Tabs>
  );
}
