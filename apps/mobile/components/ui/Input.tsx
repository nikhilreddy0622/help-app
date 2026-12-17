import React, { useImperativeHandle, useRef, useState } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';
import { colors, radius } from '@/lib/theme';
import { T } from './Text';

interface Props extends TextInputProps {
  label?: string;
  error?: string | null;
  hint?: string;
  left?: React.ReactNode;
  /** Numbers only: letters and symbols are dropped as you type, and the phone shows its number keypad. */
  digits?: boolean;
  /** Fixed text in front that can't be edited, e.g. "+91" or "₹". */
  prefix?: string;
}
export const Input = React.forwardRef<React.ComponentRef<typeof TextInput>, Props>(function Input({ label, error, hint, left, multiline, style, digits, prefix, ...rest }, ref) {
  const [focus, setFocus] = useState(false);
  const inner = useRef<React.ComponentRef<typeof TextInput>>(null);
  useImperativeHandle(ref, () => inner.current!, []);
  // Numbers only: drop anything else and put the cleaned text straight back in the field,
  // so a typed letter never shows, not even for a moment.
  const onDigits = (t: string) => {
    const clean = t.replace(/\D/g, '');
    if (clean !== t) {
      const el = inner.current as unknown as { setNativeProps?: (p: object) => void; value?: string } | null;
      el?.setNativeProps?.({ text: clean });
      if (el && typeof el.value === 'string') el.value = clean;
    }
    rest.onChangeText?.(clean);
  };
  return (
    <View style={{ gap: 6 }}>
      {label ? <T v="label" color={colors.textSubtle}>{label}</T> : null}
      <View
        style={{
          flexDirection: 'row', alignItems: multiline ? 'flex-start' : 'center', borderWidth: 1.5,
          borderColor: error ? colors.danger : focus ? colors.ink : colors.border, borderRadius: radius.md,
          backgroundColor: colors.white, paddingHorizontal: 14, gap: 8,
        }}
      >
        {left}
        {prefix ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'stretch' }}>
            <T weight={600} color={rest.editable === false ? colors.textMuted : colors.text} style={{ fontSize: 16 }}>{prefix}</T>
            <View style={{ width: 1, height: 22, backgroundColor: colors.border }} />
          </View>
        ) : null}
        <TextInput
          ref={inner}
          {...rest}
          {...(digits ? { keyboardType: 'number-pad' as const, inputMode: 'numeric' as const, onChangeText: onDigits } : null)}
          multiline={multiline}
          accessibilityLabel={rest.accessibilityLabel ?? label}
          placeholderTextColor={colors.textMuted}
          onFocus={(e) => { setFocus(true); rest.onFocus?.(e); }}
          onBlur={(e) => { setFocus(false); rest.onBlur?.(e); }}
          style={[{ flex: 1, minHeight: multiline ? 104 : 52, paddingVertical: multiline ? 14 : 0, fontFamily: 'Figtree_500Medium', fontSize: 16, color: rest.editable === false ? colors.textSubtle : colors.text, textAlignVertical: multiline ? 'top' : 'center' }, style]}
        />
      </View>
      {error ? <T v="caption" color={colors.danger}>{error}</T> : hint ? <T v="caption">{hint}</T> : null}
    </View>
  );
});
