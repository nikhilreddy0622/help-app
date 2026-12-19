import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing, cancelAnimation, useAnimatedProps, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, useReducedMotion,
} from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { MARK_PARTS } from '@help/ui-tokens';
import { colors } from '@/lib/theme';
import { T } from './ui/Text';

const APath = Animated.createAnimatedComponent(Path);
const ACircle = Animated.createAnimatedComponent(Circle);
const m = MARK_PARTS;
/** Length of the "h" stroke (stem + shoulder + leg) in the 512 viewBox, rounded up. */
const H_LEN = 640;

export function Mark({ size = 32 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox={m.viewBox} accessibilityLabel="help">
      <Rect width={512} height={512} rx={m.bg.rx} fill={m.bg.fill} />
      <Path d={m.h.d} stroke={m.h.stroke} strokeWidth={m.h.strokeWidth} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Circle cx={m.dot.cx} cy={m.dot.cy} r={m.dot.r} fill={m.dot.fill} />
    </Svg>
  );
}

/** Mark plus the "help." wordmark (Sora, ink, marigold dot). */
export function Logo({ size = 28, mark = true, light }: { size?: number; mark?: boolean; light?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.3 }} accessible accessibilityRole="image" accessibilityLabel="help">
      {mark ? <Mark size={size} /> : null}
      <T display weight={700} color={light ? '#fff' : colors.ink} style={{ fontSize: size * 0.95, lineHeight: size * 1.2, letterSpacing: -1 }}>
        help<T display weight={700} color={colors.marigold} style={{ fontSize: size * 0.95, lineHeight: size * 1.2 }}>.</T>
      </T>
    </View>
  );
}

/**
 * The help loader: the white "h" writes itself in one stroke, the marigold dot drops in with a small bounce,
 * holds, then the stroke lifts and it repeats. Reduced motion: the dot breathes only.
 */
export function HelpMark({ size = 72 }: { size?: number }) {
  const draw = useSharedValue(0); // 0 = hidden stroke, 1 = fully drawn
  const dot = useSharedValue(0); // dot scale
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) {
      draw.value = 1;
      dot.value = withRepeat(withSequence(withTiming(0.7, { duration: 600 }), withTiming(1, { duration: 600 })), -1);
    } else {
      const ease = Easing.bezier(0.65, 0, 0.35, 1);
      draw.value = withRepeat(withSequence(
        withTiming(1, { duration: 760, easing: ease }),
        withDelay(700, withTiming(0, { duration: 380, easing: Easing.in(Easing.quad) })),
        withTiming(0, { duration: 160 }),
      ), -1);
      dot.value = withRepeat(withSequence(
        withDelay(620, withSpring(1, { damping: 7, stiffness: 260, mass: 0.7 })),
        withDelay(480, withTiming(0, { duration: 220 })),
        withTiming(0, { duration: 400 }),
      ), -1);
    }
    return () => { cancelAnimation(draw); cancelAnimation(dot); };
  }, [draw, dot, reduce]);
  const hProps = useAnimatedProps(() => ({ strokeDashoffset: H_LEN * (1 - draw.value) }));
  const dProps = useAnimatedProps(() => ({ r: m.dot.r * dot.value, cy: m.dot.cy - (1 - Math.min(dot.value, 1)) * 40 }));
  return (
    <Svg width={size} height={size} viewBox={m.viewBox}>
      <Rect width={512} height={512} rx={m.bg.rx} fill={m.bg.fill} />
      <APath d={m.h.d} stroke={m.h.stroke} strokeWidth={m.h.strokeWidth} strokeLinecap="round" strokeLinejoin="round" fill="none" strokeDasharray={`${H_LEN} ${H_LEN}`} animatedProps={hProps} />
      <ACircle cx={m.dot.cx} fill={m.dot.fill} animatedProps={dProps} />
    </Svg>
  );
}

/** Full-screen (or inline) loader with the animated help mark. */
export function BrandLoader({ full = true, label }: { full?: boolean; label?: string }) {
  return (
    <View style={[{ alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg, gap: 14 }, full ? { flex: 1 } : { padding: 40 }]} accessible accessibilityLabel={label ?? 'Loading'} accessibilityRole="progressbar">
      <HelpMark size={full ? 76 : 52} />
      {label ? <T v="caption" color={colors.textMuted}>{label}</T> : null}
    </View>
  );
}
