import React, { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { colors } from '@/lib/theme';
import { feel } from '@/lib/feel';

const W = 48;
const H = 28;
const K = 22;

/**
 * Our on/off switch, identical on Android, iOS and web: ink track when on, warm grey when off, white knob.
 * Same props as React Native's Switch (trackColor/thumbColor are accepted and ignored, so screens stay consistent).
 */
export function Toggle({ value, onValueChange, disabled, accessibilityLabel }: {
  value: boolean; onValueChange?: (v: boolean) => void; disabled?: boolean; accessibilityLabel?: string;
  trackColor?: unknown; thumbColor?: unknown;
}) {
  const t = useSharedValue(value ? 1 : 0);
  useEffect(() => { t.value = withTiming(value ? 1 : 0, { duration: 160 }); }, [value, t]);
  const track = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(t.value, [0, 1], [colors.borderStrong, colors.ink]) }));
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: withSpring(t.value * (W - K - 6), { damping: 16, stiffness: 260 }) }] }));
  return (
    <Pressable
      accessibilityRole="switch" accessibilityLabel={accessibilityLabel} accessibilityState={{ checked: value, disabled: !!disabled }}
      disabled={disabled} hitSlop={8} android_disableSound
      onPress={() => { feel.select(); onValueChange?.(!value); }}
      style={{ opacity: disabled ? 0.5 : 1 }}
    >
      <Animated.View style={[{ width: W, height: H, borderRadius: H / 2, padding: 3, justifyContent: 'center' }, track]}>
        <Animated.View style={[{ width: K, height: K, borderRadius: K / 2, backgroundColor: '#fff', shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 2 }, knob]} />
      </Animated.View>
    </Pressable>
  );
}
