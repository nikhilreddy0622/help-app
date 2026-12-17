import React, { useState } from 'react';
import { Platform, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { feel } from '@/lib/feel';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const WEB = Platform.OS === 'web';
type Feedback = 'tap' | 'select' | 'nav' | 'success' | false;
type Props = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle> | ((s: { pressed: boolean }) => StyleProp<ViewStyle>);
  scaleTo?: number;
  /** Sound + vibration on press. Buttons/cards use 'tap', chips 'select', tabs 'nav'. */
  feedback?: Feedback;
};

/** Everything tappable goes through this: spring press-scale, gentle sound + vibration, hover on web. */
export function Press({ style, scaleTo = 0.97, feedback = false, onPress, onPressIn, onPressOut, disabled, ...rest }: Props) {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  const [pressed, setPressed] = useState(false);
  const [hover, setHover] = useState(false);
  const live = !disabled && !!(onPress || rest.onLongPress);
  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      android_disableSound
      pressRetentionOffset={{ top: 12, bottom: 12, left: 12, right: 12 }}
      onHoverIn={(e) => { if (WEB && live) setHover(true); rest.onHoverIn?.(e); }}
      onHoverOut={(e) => { setHover(false); rest.onHoverOut?.(e); }}
      onPressIn={(e) => { s.value = withTiming(scaleTo, { duration: 90 }); setPressed(true); onPressIn?.(e); }}
      onPressOut={(e) => { s.value = withSpring(1, { damping: 14, stiffness: 320, mass: 0.6 }); setPressed(false); onPressOut?.(e); }}
      onPress={(e) => { if (feedback && live) feel[feedback](); onPress?.(e); }}
      style={[
        a,
        typeof style === 'function' ? style({ pressed }) : style,
        WEB && live ? ({ cursor: 'pointer' } as unknown as ViewStyle) : null,
        WEB && hover ? { opacity: 0.9 } : null,
      ]}
    />
  );
}
