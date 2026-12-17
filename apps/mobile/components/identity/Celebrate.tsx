import React, { useEffect } from 'react';
import { Dimensions, Modal, Share, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@/lib/theme';
import { feel } from '@/lib/feel';
import { Button, T } from '../ui';
import { IdCard, type IdCardData } from './IdCard';

const { width: W, height: H } = Dimensions.get('window');
const PETALS = 18;

/** One falling marigold petal. Deterministic spread so it looks scattered, not random noise. */
function Petal({ i }: { i: number }) {
  const y = useSharedValue(-40);
  const r = useSharedValue(0);
  const x0 = ((i * 53) % 100) / 100 * Math.min(W, 520);
  const size = 8 + (i % 4) * 3;
  useEffect(() => {
    const d = 900 + (i % 6) * 260 + (i % 3) * 120;
    y.value = withDelay((i % 7) * 110, withTiming(H * 0.75 + (i % 5) * 30, { duration: 2200 + d, easing: Easing.out(Easing.quad) }));
    r.value = withDelay((i % 7) * 110, withTiming((i % 2 ? 1 : -1) * (180 + i * 20), { duration: 2600 + d }));
  }, [i, r, y]);
  const a = useAnimatedStyle(() => ({ opacity: y.value > H * 0.6 ? Math.max(0, 1 - (y.value - H * 0.6) / (H * 0.2)) : 1, transform: [{ translateY: y.value }, { translateX: Math.sin(y.value / 60 + i) * 14 }, { rotate: `${r.value}deg` }] }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: x0, width: size, height: size * 1.4, borderRadius: size, backgroundColor: i % 3 === 0 ? colors.marigoldDeep : i % 3 === 1 ? colors.marigold : '#FFC56B' }, a]} />;
}

/** "You're on help": the ID card arrives, petals fall, a soft chime. */
export function Celebrate({ visible, card, shareUrl, onDone }: { visible: boolean; card: IdCardData; shareUrl?: string; onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const s = useSharedValue(0.6);
  const o = useSharedValue(0);
  useEffect(() => {
    if (!visible) return;
    feel.success();
    s.value = withDelay(150, withSpring(1, { damping: 12, stiffness: 140 }));
    o.value = withDelay(150, withTiming(1, { duration: 300 }));
  }, [visible, s, o]);
  const cardA = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ scale: s.value }, { rotate: `${(1 - s.value) * -12}deg` }] }));
  const cw = Math.min(W - 48, 360);
  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onDone} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top + 40, paddingBottom: insets.bottom + 20, paddingHorizontal: 24, alignItems: 'center' }}>
        {visible ? Array.from({ length: PETALS }, (_, i) => <Petal key={i} i={i} />) : null}
        <View style={{ gap: 8, alignItems: 'center', marginBottom: 28 }}>
          <T v="display" align="center">You're on help</T>
          <T align="center" color={colors.textSubtle}>People near you can now find you by your name and your work.</T>
        </View>
        <Animated.View style={cardA}><IdCard data={card} width={cw} /></Animated.View>
        <View style={{ flex: 1 }} />
        <View style={{ width: '100%', maxWidth: 420, gap: 10 }}>
          <Button size="lg" title="Go to my page" onPress={onDone} />
          {shareUrl ? <Button size="lg" kind="secondary" title="Share my work card" onPress={() => void Share.share({ message: `${card.name}, ${card.work}. Find me on help: ${shareUrl}` }).catch(() => undefined)} /> : null}
        </View>
      </View>
    </Modal>
  );
}
