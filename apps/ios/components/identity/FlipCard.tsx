import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withTiming, Easing } from 'react-native-reanimated';
import { RotateCw } from 'lucide-react-native';
import { colors } from '@/lib/theme';
import { feel } from '@/lib/feel';
import { T } from '../ui/Text';
import { IdCard, type IdCardData } from './IdCard';
import { CardBack, type CardBackData } from './CardBack';

/** The work card with a back side: tap to turn it over, like a real visiting card. */
export function FlipCard({ front, back, width }: { front: IdCardData; back: CardBackData; width: number }) {
  const [flipped, setFlipped] = useState(false);
  const r = useSharedValue(0);
  const turn = () => {
    feel.nav();
    const next = !flipped;
    setFlipped(next);
    r.value = withTiming(next ? 180 : 0, { duration: 520, easing: Easing.out(Easing.cubic) });
  };
  // Each face is hidden once it turns past edge-on, so it works the same on Android, iOS and web.
  const frontStyle = useAnimatedStyle(() => ({ opacity: r.value < 90 ? 1 : 0, transform: [{ perspective: 1200 }, { rotateY: `${r.value}deg` }] }));
  const backStyle = useAnimatedStyle(() => ({ opacity: r.value >= 90 ? 1 : 0, transform: [{ perspective: 1200 }, { rotateY: `${r.value - 180}deg` }] }));
  const lift = useAnimatedStyle(() => ({ transform: [{ scale: interpolate(Math.abs(90 - Math.abs(r.value - 90)), [0, 90], [1, 0.96]) }] }));
  const h = Math.round(width / 1.62);
  return (
    <View style={{ alignItems: 'center', gap: 8 }}>
      <Pressable onPress={turn} accessibilityRole="button" accessibilityLabel={flipped ? 'Show front of card' : 'Show back of card'} android_disableSound>
        <Animated.View style={[{ width, height: h }, lift]}>
          <Animated.View style={[{ position: 'absolute' }, frontStyle]} pointerEvents={flipped ? 'none' : 'auto'}>
            <IdCard data={front} width={width} />
          </Animated.View>
          <Animated.View style={[{ position: 'absolute' }, backStyle]} pointerEvents={flipped ? 'auto' : 'none'}>
            <CardBack data={back} width={width} />
          </Animated.View>
        </Animated.View>
      </Pressable>
      <Pressable onPress={turn} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <RotateCw size={13} color={colors.textSubtle} />
        <T v="caption" color={colors.textSubtle}>{flipped ? 'Tap to see the front' : 'Tap the card to see the back'}</T>
      </Pressable>
    </View>
  );
}
